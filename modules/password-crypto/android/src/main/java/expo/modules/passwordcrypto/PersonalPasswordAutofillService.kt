package expo.modules.passwordcrypto

import android.app.PendingIntent
import android.app.assist.AssistStructure
import android.content.Context
import android.content.Intent
import android.os.Build
import android.service.autofill.AutofillService
import android.service.autofill.Dataset
import android.service.autofill.FillCallback
import android.service.autofill.FillRequest
import android.service.autofill.FillResponse
import android.service.autofill.SaveCallback
import android.service.autofill.SaveRequest
import android.view.autofill.AutofillId
import android.view.autofill.AutofillValue
import android.widget.RemoteViews
import android.text.InputType
import android.service.autofill.Presentations
import android.os.CancellationSignal

class PersonalPasswordAutofillService : AutofillService() {
  override fun onSaveRequest(request: SaveRequest, callback: SaveCallback) {
    callback.onSuccess()
  }

  override fun onFillRequest(request: FillRequest, cancellationSignal: CancellationSignal, callback: FillCallback) {
    cancellationSignal.setOnCancelListener { AutofillState.clearPendingAuthentication() }
    if (cancellationSignal.isCanceled) {
      callback.onSuccess(null)
      return
    }

    val structure = request.fillContexts.lastOrNull()?.structure
    val fields = structure?.let { findFields(it) }
    if (fields == null || fields.all().isEmpty()) {
      callback.onSuccess(null)
      return
    }

    val entries = AutofillState.entries()
    if (entries.isNotEmpty()) {
      callback.onSuccess(buildAutofillResponse(this, fields, entries))
    } else {
      callback.onSuccess(buildAuthenticationResponse(this, fields))
    }
  }

  private fun buildAuthenticationResponse(context: Context, fields: AutofillFieldIds): FillResponse {
    val ids = fields.all()
    AutofillState.beginAuthentication(fields)
    val intent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?.setAction(AutofillState.AUTHENTICATION_ACTION)
      ?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
      ?: return FillResponse.Builder().build()
    val pendingIntent = PendingIntent.getActivity(
      context,
      7341,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
    val builder = FillResponse.Builder()
    if (Build.VERSION.SDK_INT >= 33) {
      builder.setAuthentication(ids, pendingIntent.intentSender, Presentations.Builder().setMenuPresentation(presentation(context, "Unlock Personal Password")).build())
    } else {
      @Suppress("DEPRECATION")
      builder.setAuthentication(ids, pendingIntent.intentSender, presentation(context, "Unlock Personal Password"))
    }
    return builder.build()
  }

  companion object {
    fun buildAutofillResponse(context: Context, fields: AutofillFieldIds, entries: List<AutofillCredential>): FillResponse {
      val response = FillResponse.Builder()
      entries.take(1000).forEach { entry ->
        val dataset = Dataset.Builder(presentation(context, entry.title))
        var hasValue = false
        fields.username?.let { id ->
          if (entry.username.isNotEmpty()) {
            dataset.setValue(id, AutofillValue.forText(entry.username), presentation(context, entry.title))
            hasValue = true
          }
        }
        fields.password?.let { id ->
          dataset.setValue(id, AutofillValue.forText(entry.password), presentation(context, entry.title))
          hasValue = true
        }
        if (hasValue) response.addDataset(dataset.build())
      }
      return response.build()
    }

    private fun presentation(context: Context, label: String): RemoteViews =
      RemoteViews(context.packageName, android.R.layout.simple_list_item_1).apply {
        setTextViewText(android.R.id.text1, label.ifEmpty { "Personal Password" })
      }
  }

  private fun findFields(structure: AssistStructure): AutofillFieldIds {
    var username: AutofillId? = null
    var password: AutofillId? = null
    fun visit(node: AssistStructure.ViewNode) {
      if (password == null && isPassword(node)) password = node.autofillId
      if (username == null && password != node.autofillId && isUsername(node)) username = node.autofillId
      for (index in 0 until node.childCount) visit(node.getChildAt(index))
    }
    for (window in 0 until structure.windowNodeCount) visit(structure.getWindowNodeAt(window).rootViewNode)
    return AutofillFieldIds(username, password)
  }

  private fun isPassword(node: AssistStructure.ViewNode): Boolean {
    val hints = node.autofillHints.orEmpty()
    val variation = node.inputType and InputType.TYPE_MASK_VARIATION
    return hints.any { it.contains("password", ignoreCase = true) } || variation in setOf(
      InputType.TYPE_TEXT_VARIATION_PASSWORD,
      InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD,
      InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD,
    )
  }

  private fun isUsername(node: AssistStructure.ViewNode): Boolean {
    val hints = node.autofillHints.orEmpty()
    return hints.any { hint ->
      hint.contains("username", ignoreCase = true) ||
        hint.contains("email", ignoreCase = true) ||
        hint.contains("phone", ignoreCase = true)
    } || node.autofillId != null && node.inputType and InputType.TYPE_MASK_CLASS == InputType.TYPE_CLASS_TEXT
  }
}
