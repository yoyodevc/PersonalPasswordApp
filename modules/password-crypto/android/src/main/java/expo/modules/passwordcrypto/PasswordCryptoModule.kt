package expo.modules.passwordcrypto

import expo.modules.kotlin.Promise
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PersistableBundle
import android.provider.Settings
import android.view.autofill.AutofillManager
import android.util.AtomicFile
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileNotFoundException
import java.nio.charset.StandardCharsets
import javax.crypto.SecretKeyFactory
import javax.crypto.spec.PBEKeySpec
import com.lambdapioneer.argon2kt.Argon2Kt
import com.lambdapioneer.argon2kt.Argon2Mode
import com.lambdapioneer.argon2kt.Argon2Version

class PasswordCryptoModule : Module() {
  private val lock = Any()
  private val clipboardMarkerKey = "com.yoyodev.personalpasswordapp.CLIP_MARKER"
  private val maxFileBytes = 16 * 1024 * 1024L + 152L
  private var openDocumentLauncher: AppContextActivityResultLauncher<String, Uri?>? = null
  private var createDocumentLauncher: AppContextActivityResultLauncher<String, Uri?>? = null

  override fun definition() = ModuleDefinition {
    Name("PasswordCrypto")

    RegisterActivityContracts {
      openDocumentLauncher = registerForActivityResult(OpenBackupContract())
      createDocumentLauncher = registerForActivityResult(CreateBackupContract())
    }

    AsyncFunction("derivePbkdf2HmacSha256") { passwordBytes: ByteArray, salt: ByteArray, iterations: Int, keyLengthBytes: Int ->
      require(salt.size == 16) { "invalid salt" }
      require(iterations in 600_000..5_000_000) { "invalid iterations" }
      require(keyLengthBytes == 32) { "invalid key length" }

      val password = String(passwordBytes, StandardCharsets.UTF_8)
      require(password.toByteArray(StandardCharsets.UTF_8).contentEquals(passwordBytes)) { "invalid UTF-8" }
      val specification = PBEKeySpec(password.toCharArray(), salt, iterations, keyLengthBytes * 8)
      try {
        SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(specification).encoded
      } finally {
        specification.clearPassword()
      }
    }

    AsyncFunction("deriveArgon2id") { passwordBytes: ByteArray, salt: ByteArray, iterations: Int, memoryKiB: Int, parallelism: Int ->
      deriveArgon2id(passwordBytes, salt, iterations, memoryKiB, parallelism)
    }

    AsyncFunction("readCommittedAsync") {
      synchronized(lock) { readFile(activeFile()) }
    }

    AsyncFunction("readPreviousAsync") {
      synchronized(lock) { readFile(previousFile()) }
    }

    AsyncFunction("commitAsync") { bytes: ByteArray, allowReplace: Boolean ->
      synchronized(lock) {
        require(bytes.size.toLong() <= maxFileBytes) { "vault too large" }
        commitAtomic(activeFile(), previousFile(), bytes, allowReplace)
      }
    }

    AsyncFunction("recoverPreviousAsync") {
      synchronized(lock) {
        val previous = readFile(previousFile()) ?: throw IllegalStateException("no previous vault")
        writeAtomic(activeFile(), previous)
      }
    }

    AsyncFunction("copySensitiveAsync") { text: String ->
      val clipboard = clipboard()
      val clip = ClipData.newPlainText("Password", text)
      val marker = java.util.UUID.randomUUID().toString()
      clip.description.extras = PersistableBundle().apply {
        putString(clipboardMarkerKey, marker)
        if (Build.VERSION.SDK_INT >= 33) putBoolean("android.content.extra.IS_SENSITIVE", true)
      }
      clipboard.setPrimaryClip(clip)
      marker
    }

    AsyncFunction("clearClipboardIfMatchesAsync") { text: String, marker: String ->
      val clipboard = clipboard()
      val currentClip = clipboard.primaryClip ?: return@AsyncFunction false
      val current = currentClip.getItemAt(0).coerceToText(requireContext()).toString()
      if (current == text && currentClip.description.extras?.getString(clipboardMarkerKey) == marker && Build.VERSION.SDK_INT >= 28) clipboard.clearPrimaryClip()
      true
    }

    AsyncFunction("readBackupDocumentAsync") { promise: Promise ->
      val launcher = openDocumentLauncher
      if (launcher == null) {
        promise.reject("E_ACTIVITY", "Document picker unavailable", null)
        return@AsyncFunction
      }
      launcher.launch("backup") { uri: Uri? ->
        if (uri == null) {
          promise.resolve(null)
        } else {
          try {
            promise.resolve(readBounded(uri))
          } catch (error: Throwable) {
            promise.reject("E_BACKUP_READ", error.message, error)
          }
        }
      }
    }

    AsyncFunction("writeBackupDocumentAsync") { bytes: ByteArray, promise: Promise ->
      require(bytes.size.toLong() <= maxFileBytes) { "backup too large" }
      val launcher = createDocumentLauncher
      if (launcher == null) {
        promise.reject("E_ACTIVITY", "Document picker unavailable", null)
        return@AsyncFunction
      }
      launcher.launch("personal-password-backup.ppvault") { uri: Uri? ->
        if (uri == null) {
          promise.resolve(null)
        } else {
          try {
            requireNotNull(appContext.reactContext).contentResolver.openOutputStream(uri).use { output ->
              requireNotNull(output).write(bytes)
            }
            promise.resolve(null)
          } catch (error: Throwable) {
            promise.reject("E_BACKUP_WRITE", error.message, error)
          }
        }
      }
    }

    Function("setAutofillEntries") { entriesJson: String ->
      AutofillState.setEntries(entriesJson)
    }

    Function("clearAutofillEntries") {
      AutofillState.clearEntries()
    }

    Function("hasPendingAutofillAuthentication") {
      AutofillState.hasPendingAuthentication()
    }

    Function("cancelAutofillAuthentication") {
      AutofillState.clearPendingAuthentication()
    }

    AsyncFunction("isAutofillEnabledAsync") {
      if (Build.VERSION.SDK_INT < 26) {
        false
      } else {
        val manager = requireContext().getSystemService(AutofillManager::class.java)
        manager?.isAutofillSupported == true && manager.autofillServiceComponentName?.packageName == requireContext().packageName
      }
    }

    AsyncFunction("openAutofillSettingsAsync") {
      if (Build.VERSION.SDK_INT >= 26) {
        val activity = requireNotNull(appContext.currentActivity)
        activity.startActivity(Intent(Settings.ACTION_REQUEST_SET_AUTOFILL_SERVICE).setData(Uri.parse("package:${activity.packageName}")))
      }
    }

    AsyncFunction("completeAutofillAuthenticationAsync") {
      val activity = appContext.currentActivity ?: return@AsyncFunction false
      val fields = AutofillState.takePendingAuthentication() ?: return@AsyncFunction false
      val entries = AutofillState.entries()
      if (entries.isEmpty()) return@AsyncFunction false
      val response = PersonalPasswordAutofillService.buildAutofillResponse(activity, fields, entries)
      activity.setResult(Activity.RESULT_OK, Intent().putExtra(AutofillManager.EXTRA_AUTHENTICATION_RESULT, response))
      activity.finish()
      true
    }
  }

  private fun activeFile() = File(noBackupDir(), "vault.ppvault")

  private fun previousFile() = File(noBackupDir(), "vault.previous.ppvault")

  private fun noBackupDir(): File = requireNotNull(appContext.reactContext).noBackupFilesDir

  private fun clipboard(): ClipboardManager = requireNotNull(appContext.reactContext).getSystemService(ClipboardManager::class.java)

  private fun requireContext() = requireNotNull(appContext.reactContext)

  private fun readBounded(uri: Uri): ByteArray {
    val resolver = requireContext().contentResolver
    val output = ByteArrayOutputStream()
    resolver.openInputStream(uri).use { input ->
      requireNotNull(input).use { stream ->
        val buffer = ByteArray(8192)
        var total = 0L
        while (true) {
          val count = stream.read(buffer)
          if (count < 0) break
          total += count
          require(total <= maxFileBytes) { "backup too large" }
          output.write(buffer, 0, count)
        }
      }
    }
    return output.toByteArray()
  }

  private class OpenBackupContract : AppContextActivityResultContract<String, Uri?> {
    override fun createIntent(context: Context, input: String): Intent = Intent(Intent.ACTION_OPEN_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType("application/octet-stream")

    override fun parseResult(input: String, resultCode: Int, intent: Intent?): Uri? =
      if (resultCode == Activity.RESULT_OK) intent?.data else null
  }

  private class CreateBackupContract : AppContextActivityResultContract<String, Uri?> {
    override fun createIntent(context: Context, input: String): Intent = Intent(Intent.ACTION_CREATE_DOCUMENT)
      .addCategory(Intent.CATEGORY_OPENABLE)
      .setType("application/octet-stream")
      .putExtra(Intent.EXTRA_TITLE, input)

    override fun parseResult(input: String, resultCode: Int, intent: Intent?): Uri? =
      if (resultCode == Activity.RESULT_OK) intent?.data else null
  }

  internal fun readFile(file: File): ByteArray? {
    val source = AtomicFile(file)
    val stream = try { source.openRead() } catch (error: FileNotFoundException) { return null }
    return stream.use {
      val output = ByteArrayOutputStream()
      val buffer = ByteArray(8192)
      var total = 0L
      while (true) {
        val count = it.read(buffer)
        if (count < 0) break
        total += count
        require(total <= maxFileBytes) { "vault too large" }
        output.write(buffer, 0, count)
      }
      output.toByteArray()
    }
  }

  internal fun commitAtomic(active: File, previous: File, bytes: ByteArray, allowReplace: Boolean) {
    val existing = readFile(active)
    if (existing != null && !allowReplace) throw IllegalStateException("vault already exists")
    if (existing != null) writeAtomic(previous, existing)
    writeAtomic(active, bytes)
  }

  internal fun writeAtomic(file: File, bytes: ByteArray) {
    val target = AtomicFile(file)
    val output = target.startWrite()
    try {
      output.write(bytes)
      target.finishWrite(output)
    } catch (error: Throwable) {
      target.failWrite(output)
      throw error
    }
  }
}

private val argon2Lock = Any()

internal fun deriveArgon2id(passwordBytes: ByteArray, salt: ByteArray, iterations: Int, memoryKiB: Int, parallelism: Int): ByteArray {
  try {
    require(salt.size == 16) { "invalid salt" }
    require(iterations in 2..10) { "invalid Argon2 iterations" }
    require(memoryKiB in 19_456..262_144) { "invalid Argon2 memory" }
    require(parallelism in 1..4) { "invalid Argon2 parallelism" }
    synchronized(argon2Lock) {
      val result = Argon2Kt().hash(
        mode = Argon2Mode.ARGON2_ID,
        password = passwordBytes,
        salt = salt,
        tCostInIterations = iterations,
        mCostInKibibyte = memoryKiB,
        parallelism = parallelism,
        hashLengthInBytes = 32,
        version = Argon2Version.V13,
      )
      try {
        return result.rawHashAsByteArray()
      } finally {
        result.rawHash.clear()
        while (result.rawHash.hasRemaining()) result.rawHash.put(0.toByte())
        result.encodedOutput.clear()
        while (result.encodedOutput.hasRemaining()) result.encodedOutput.put(0.toByte())
      }
    }
  } finally {
    passwordBytes.fill(0)
  }
}
