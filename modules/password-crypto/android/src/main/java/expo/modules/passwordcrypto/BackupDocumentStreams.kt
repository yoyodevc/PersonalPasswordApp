package expo.modules.passwordcrypto

import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.io.OutputStream

internal object BackupDocumentStreams {
  fun read(input: InputStream?, maxBytes: Long): ByteArray = requireNotNull(input).use { stream ->
    val output = ByteArrayOutputStream()
    val buffer = ByteArray(8192)
    var total = 0L
    while (true) {
      val count = stream.read(buffer)
      if (count < 0) break
      total += count
      require(total <= maxBytes) { "backup too large" }
      output.write(buffer, 0, count)
    }
    output.toByteArray()
  }

  fun write(output: OutputStream?, bytes: ByteArray) = requireNotNull(output).use { stream ->
    stream.write(bytes)
    stream.flush()
  }
}
