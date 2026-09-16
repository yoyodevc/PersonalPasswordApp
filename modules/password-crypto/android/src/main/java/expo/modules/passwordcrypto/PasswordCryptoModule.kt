package expo.modules.passwordcrypto

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.charset.StandardCharsets
import java.security.spec.PBEKeySpec
import javax.crypto.SecretKeyFactory

class PasswordCryptoModule : Module() {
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
  }
}
