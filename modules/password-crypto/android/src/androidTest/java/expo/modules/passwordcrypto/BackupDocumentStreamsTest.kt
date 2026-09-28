package expo.modules.passwordcrypto

import android.test.InstrumentationTestCase
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.io.OutputStream

class BackupDocumentStreamsTest : InstrumentationTestCase() {
  fun testOversizedReadClosesTheProviderStream() {
    var closed = false
    val input = object : ByteArrayInputStream(ByteArray(9)) {
      override fun close() { closed = true; super.close() }
    }
    try {
      BackupDocumentStreams.read(input, 8)
      fail("oversized backup accepted")
    } catch (_: IllegalArgumentException) {
      assertTrue(closed)
    }
    assertEquals(8, BackupDocumentStreams.read(ByteArrayInputStream(ByteArray(8)), 8).size)
  }

  fun testPartialWriteFailsAndClosesWithoutChangingTheSource() {
    val partial = ByteArrayOutputStream()
    var closed = false
    val output = object : OutputStream() {
      override fun write(value: Int) { throw IOException("provider failure") }
      override fun write(bytes: ByteArray, offset: Int, length: Int) {
        partial.write(bytes, offset, 2)
        throw IOException("provider failure")
      }
      override fun close() { closed = true }
    }
    val backup = byteArrayOf(1, 2, 3, 4)
    try {
      BackupDocumentStreams.write(output, backup)
      fail("partial export reported success")
    } catch (_: IOException) {
      assertTrue(closed)
      assertEquals(2, partial.size())
      assertTrue(backup.contentEquals(byteArrayOf(1, 2, 3, 4)))
    }
  }
}
