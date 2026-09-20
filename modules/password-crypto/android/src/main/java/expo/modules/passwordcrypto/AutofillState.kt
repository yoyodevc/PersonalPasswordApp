package expo.modules.passwordcrypto

import android.view.autofill.AutofillId
import org.json.JSONArray

data class AutofillCredential(
  val title: String,
  val username: String,
  val password: String,
)

data class AutofillFieldIds(
  val username: AutofillId?,
  val password: AutofillId?,
) {
  fun all(): Array<AutofillId> = listOfNotNull(username, password).toTypedArray()
}

object AutofillState {
  const val AUTHENTICATION_ACTION = "com.yoyodev.personalpasswordapp.AUTOFILL_AUTHENTICATION"

  private const val MAX_JSON_BYTES = 4 * 1024 * 1024
  private const val MAX_ENTRIES = 1000
  private const val MAX_TITLE_CHARS = 256
  private const val MAX_USERNAME_CHARS = 1024
  private const val MAX_PASSWORD_CHARS = 4096
  private val lock = Any()
  private var entries = emptyList<AutofillCredential>()
  private var pendingFields: AutofillFieldIds? = null

  fun setEntries(json: String) {
    require(json.toByteArray(Charsets.UTF_8).size <= MAX_JSON_BYTES) { "autofill data too large" }
    val array = JSONArray(json)
    require(array.length() <= MAX_ENTRIES) { "too many autofill entries" }
    val parsed = (0 until array.length()).map { index ->
      val item = array.getJSONObject(index)
      AutofillCredential(
        title = item.getString("title").also { require(it.length <= MAX_TITLE_CHARS) },
        username = item.getString("username").also { require(it.length <= MAX_USERNAME_CHARS) },
        password = item.getString("password").also { require(it.length <= MAX_PASSWORD_CHARS) },
      )
    }
    synchronized(lock) { entries = parsed }
  }

  fun clearEntries() {
    synchronized(lock) { entries = emptyList() }
  }

  fun entries(): List<AutofillCredential> = synchronized(lock) { entries.toList() }

  fun beginAuthentication(fields: AutofillFieldIds) {
    synchronized(lock) { pendingFields = fields }
  }

  fun hasPendingAuthentication(): Boolean = synchronized(lock) { pendingFields != null }

  fun takePendingAuthentication(): AutofillFieldIds? = synchronized(lock) {
    val fields = pendingFields
    pendingFields = null
    fields
  }

  fun clearPendingAuthentication() {
    synchronized(lock) { pendingFields = null }
  }
}
