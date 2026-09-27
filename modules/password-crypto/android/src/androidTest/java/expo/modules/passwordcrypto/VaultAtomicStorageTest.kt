package expo.modules.passwordcrypto

import android.test.InstrumentationTestCase
import android.util.AtomicFile
import java.io.File

class VaultAtomicStorageTest : InstrumentationTestCase() {
  fun testReadKeepsCommittedBytesAfterInterruptedWrite() {
    val file = File(instrumentation.context.cacheDir, "vault-atomic-${System.nanoTime()}")
    val module = PasswordCryptoModule()
    val original = "synthetic encrypted original".toByteArray(Charsets.UTF_8)
    try {
      module.writeAtomic(file, original)
      val interrupted = AtomicFile(file).startWrite()
      interrupted.write("partial replacement".toByteArray(Charsets.UTF_8))
      interrupted.close()
      assertTrue(original.contentEquals(PasswordCryptoModule().readFile(file)))
    } finally {
      file.delete()
      File(file.path + ".new").delete()
      File(file.path + ".bak").delete()
    }
  }

  fun testFailedPreservationLeavesCommittedActiveBytesAfterReopen() {
    val cacheDir = instrumentation.context.cacheDir
    val active = File(cacheDir, "vault-active-${System.nanoTime()}")
    val blockedParent = File(cacheDir, "vault-blocked-${System.nanoTime()}")
    val previous = File(blockedParent, "vault.previous.ppvault")
    val module = PasswordCryptoModule()
    val original = "synthetic encrypted original".toByteArray(Charsets.UTF_8)
    try {
      module.writeAtomic(active, original)
      blockedParent.writeText("not a directory")

      try {
        module.commitAtomic(active, previous, "replacement".toByteArray(Charsets.UTF_8), true)
        fail("preservation should fail")
      } catch (_: java.io.IOException) {
      }

      assertTrue(original.contentEquals(PasswordCryptoModule().readFile(active)))
    } finally {
      active.delete()
      File(active.path + ".new").delete()
      File(active.path + ".bak").delete()
      blockedParent.delete()
    }
  }
}
