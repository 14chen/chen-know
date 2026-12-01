package com.kb.briefing;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPOutputStream;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-10：公网响应体与解压结果都必须有硬上限，防止 gzip bomb 打爆堆内存。 */
class HttpBodyLimitTest {

    @Test
    @DisplayName("解压后超过上限直接拒绝，不再把整段读进内存")
    void rejectsOversizedDecompressedBody() throws Exception {
        ByteArrayOutputStream gz = new ByteArrayOutputStream();
        try (GZIPOutputStream out = new GZIPOutputStream(gz)) {
            out.write("x".repeat(200).getBytes(StandardCharsets.UTF_8));
        }
        assertThrows(BriefingFetchException.class, () ->
                JdkHttpTransport.decompressBody(gz.toByteArray(), "gzip", "https://example.com/a", 1024, 64));
    }

    @Test
    @DisplayName("原始响应体超过上限直接拒绝")
    void rejectsOversizedRawBody() {
        assertThrows(BriefingFetchException.class, () ->
                JdkHttpTransport.decompressBody(new byte[200], "identity", "https://example.com/a", 64, 1024));
    }

    @Test
    @DisplayName("限额内 gzip 正常解压，字节一致")
    void acceptsWithinLimits() throws Exception {
        byte[] source = "hello".getBytes(StandardCharsets.UTF_8);
        ByteArrayOutputStream gz = new ByteArrayOutputStream();
        try (GZIPOutputStream out = new GZIPOutputStream(gz)) {
            out.write(source);
        }
        assertArrayEquals(source,
                JdkHttpTransport.decompressBody(gz.toByteArray(), "gzip", "https://example.com/a", 1024, 64));
    }
}
