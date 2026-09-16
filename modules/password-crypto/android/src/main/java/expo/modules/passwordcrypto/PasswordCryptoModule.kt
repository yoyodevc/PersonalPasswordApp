package expo.modules.passwordcrypto

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import android.content.ClipData
import android.content.ClipboardManager
import android.os.Build
import android.os.Bundle
import android.util.AtomicFile
import java.io.File
import java.nio.charset.StandardCharsets
import java.security.spec.PBEKeySpec
import javax.crypto.SecretKeyFactory

class PasswordCryptoModule : Module() {
  private val lock = Any()
  private val maxFileBytes = 16 * 1024 * 1024L + 64L

  override fun definition() = ModuleDefinition {
    Name("PasswordCrypto")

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

    AsyncFunction("readCommittedAsync") {
      synchronized(lock) { readFile(activeFile()) }
    }

    AsyncFunction("readPreviousAsync") {
      synchronized(lock) { readFile(previousFile()) }
    }

    AsyncFunction("commitAsync") { bytes: ByteArray, allowReplace: Boolean ->
      synchronized(lock) {
        require(bytes.size.toLong() <= maxFileBytes) { "vault too large" }
        val active = activeFile()
        if (active.exists() && !allowReplace) throw IllegalStateException("vault already exists")
        if (active.exists()) preserveActive(active)
        writeAtomic(active, bytes)
      }
    }

    AsyncFunction("copySensitiveAsync") { text: String ->
      val clipboard = clipboard()
      val clip = ClipData.newPlainText("Password", text)
      if (Build.VERSION.SDK_INT >= 33) {
        clip.description.extras = Bundle().apply { putBoolean("android.content.extra.IS_SENSITIVE", true) }
      }
      clipboard.setPrimaryClip(clip)
    }

    AsyncFunction("clearClipboardIfMatchesAsync") { text: String ->
      val clipboard = clipboard()
      val current = clipboard.primaryClip?.getItemAt(0)?.coerceToText(requireContext()).toString()
      if (current == text && Build.VERSION.SDK_INT >= 28) clipboard.clearPrimaryClip()
    }
  }

  private fun activeFile() = File(noBackupDir(), "vault.ppvault")

  private fun previousFile() = File(noBackupDir(), "vault.previous.ppvault")

  private fun noBackupDir(): File = requireNotNull(appContext.reactContext).noBackupFilesDir

  private fun clipboard(): ClipboardManager = requireNotNull(appContext.reactContext).getSystemService(ClipboardManager::class.java)

  private fun requireContext() = requireNotNull(appContext.reactContext)

  private fun readFile(file: File): ByteArray? {
    if (!file.exists()) return null
    require(file.length() <= maxFileBytes) { "vault too large" }
    return file.inputStream().use { it.readBytes() }
  }

  private fun preserveActive(active: File) {
    val target = AtomicFile(previousFile())
    val output = target.startWrite()
    try {
      active.inputStream().use { it.copyTo(output) }
      target.finishWrite(output)
    } catch (error: Throwable) {
      target.failWrite(output)
      throw error
    }
  }

  private fun writeAtomic(file: File, bytes: ByteArray) {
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
