import com.android.apksig.apk.ApkUtils;
import com.android.apksig.util.DataSource;
import com.android.apksig.util.DataSources;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;

public class ApkSigningMetadata {
  public static void main(String[] args) throws Exception {
    if (args.length != 2) throw new IllegalArgumentException("Two APK paths required");
    Map<String, String> first = metadata(args[0]);
    Map<String, String> second = metadata(args[1]);
    for (String key : first.keySet()) {
      System.out.println(key + "=" + (first.get(key).equals(second.get(key)) ? "MATCH" : "DIFFERENT"));
    }
    for (String key : second.keySet()) {
      if (!first.containsKey(key)) System.out.println(key + "=ADDED");
    }
  }

  private static Map<String, String> metadata(String path) throws Exception {
    try (RandomAccessFile file = new RandomAccessFile(path, "r")) {
      DataSource source = DataSources.asDataSource(file);
      ApkUtils.ApkSigningBlock block = ApkUtils.findApkSigningBlock(source);
      DataSource contents = block.getContents();
      if (contents.size() > 16 * 1024 * 1024) throw new IllegalArgumentException("Signing block too large");
      ByteBuffer buffer = contents.getByteBuffer(0, (int) contents.size()).order(ByteOrder.LITTLE_ENDIAN);
      long length = buffer.getLong();
      int end = buffer.capacity() - 24;
      if (length != buffer.capacity() - 8 || buffer.getLong(end) != length) throw new IllegalArgumentException("Invalid signing block");
      Map<String, String> values = new LinkedHashMap<>();
      values.put("prefix", hash(source, 0, block.getStartOffset()));
      long suffix = block.getStartOffset() + contents.size();
      values.put("suffix", hash(source, suffix, source.size() - suffix));
      while (buffer.position() < end) {
        long size = buffer.getLong();
        if (size < 4 || size > end - buffer.position()) throw new IllegalArgumentException("Invalid signing metadata length");
        int id = buffer.getInt();
        byte[] value = new byte[(int) size - 4];
        buffer.get(value);
        String key = String.format("block_%08x", id);
        if (values.put(key, HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value))) != null) throw new IllegalArgumentException("Duplicate signing block ID");
      }
      if (buffer.position() != end) throw new IllegalArgumentException("Invalid signing metadata boundary");
      return values;
    }
  }

  private static String hash(DataSource source, long offset, long size) throws Exception {
    MessageDigest digest = MessageDigest.getInstance("SHA-256");
    while (size > 0) {
      int count = (int) Math.min(size, 1024 * 1024);
      digest.update(source.getByteBuffer(offset, count));
      offset += count;
      size -= count;
    }
    return HexFormat.of().formatHex(digest.digest());
  }
}
