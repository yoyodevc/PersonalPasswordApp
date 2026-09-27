package expo.modules.passwordcrypto

import android.test.InstrumentationTestCase
import android.os.SystemClock
import android.util.Log
import java.util.Locale

class Argon2KnownAnswerTest : InstrumentationTestCase() {
  fun testRejectsOutOfBoundsParametersBeforeDerivation() {
    val salt = "saltsaltsaltsalt".toByteArray(Charsets.UTF_8)
    for ((iterations, memoryKiB, parallelism) in listOf(
      Triple(1, 65_536, 1),
      Triple(2, 262_145, 1),
      Triple(2, 65_536, 5),
    )) {
      val password = "bounds-password".toByteArray(Charsets.UTF_8)
      try {
        deriveArgon2id(password, salt, iterations, memoryKiB, parallelism)
        fail("Expected invalid Argon2 parameters to be rejected")
      } catch (_: IllegalArgumentException) {
        assertTrue(password.all { it == 0.toByte() })
      }
    }
  }

  fun testPublishedArgon2idVector() {
    val password = "password".toByteArray(Charsets.UTF_8)
    val salt = "saltsaltsaltsalt".toByteArray(Charsets.UTF_8)
    val derived = deriveArgon2id(password, salt, 3, 65_536, 4)

    assertEquals(
      "ac15942c3e63386a50cb7dab2ef19c9af40c56a2153409ab0ad7a45af500f1bc",
      derived.joinToString("") { "%02x".format(it.toInt() and 0xff) },
    )
    assertTrue(password.all { it == 0.toByte() })
  }

  fun testUtf8PasswordBytesAndNormalizationForms() {
    val precomposed = " café🔐 ".toByteArray(Charsets.UTF_8)
    val decomposed = " cafe\u0301🔐 ".toByteArray(Charsets.UTF_8)
    val salt = "saltsaltsaltsalt".toByteArray(Charsets.UTF_8)
    fun hex(bytes: ByteArray) = bytes.joinToString("") { "%02x".format(it.toInt() and 0xff) }

    assertEquals("20636166c3a9f09f949020", hex(precomposed))
    assertEquals("2063616665cc81f09f949020", hex(decomposed))
    val precomposedHash = deriveArgon2id(precomposed, salt, 2, 19_456, 1)
    val decomposedHash = deriveArgon2id(decomposed, salt, 2, 19_456, 1)
    assertEquals("1f65e3ea7532a82812b18bf91b8a915c095dd7407655639069bb073db31f4eed", hex(precomposedHash))
    assertEquals("aaa47e4c75024c31d991806289a3932e387d93b091557d26c486c67835ab12f6", hex(decomposedHash))
    assertFalse(precomposedHash.contentEquals(decomposedHash))
  }

  fun testArgon2idParameterTimings() {
    val salt = "saltsaltsaltsalt".toByteArray(Charsets.UTF_8)
    for (memoryKiB in listOf(32_768, 65_536, 98_304)) {
      for (iterations in listOf(2, 3)) {
        deriveArgon2id("benchmark-password".toByteArray(Charsets.UTF_8), salt, iterations, memoryKiB, 1).fill(0)
        val samples = LongArray(5) {
          val start = SystemClock.elapsedRealtimeNanos()
          val key = deriveArgon2id("benchmark-password".toByteArray(Charsets.UTF_8), salt, iterations, memoryKiB, 1)
          val elapsed = SystemClock.elapsedRealtimeNanos() - start
          assertEquals(32, key.size)
          key.fill(0)
          elapsed
        }.sorted()
        Log.i("Argon2Benchmark", String.format(Locale.ROOT, "m=%dKiB t=%d p=1 n=5 median=%.1fms slowest=%.1fms", memoryKiB, iterations, samples[2] / 1_000_000.0, samples[4] / 1_000_000.0))
      }
    }
  }
}
