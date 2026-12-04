package com.kb.briefing;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.net.httpserver.HttpServer;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.time.Duration;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-10 复核：原始响应必须流式限读，不能在 ofByteArray() 读完之后再判大小。 */
class JdkHttpTransportBodyStreamTest {

    @Test
    @DisplayName("流读超过上限时中止，不再继续消费")
    void rejectsOversizedStream() {
        BriefingFetchException error = assertThrows(BriefingFetchException.class, () ->
                JdkHttpTransport.readBody(new ByteArrayInputStream(new byte[200]), "https://example.com/a", 64));
        assertTrue(error.getMessage().contains("响应体过大"), error.getMessage());
    }

    @Test
    @DisplayName("限额内流读字节一致")
    void readsWithinLimit() {
        byte[] source = "hello".getBytes(java.nio.charset.StandardCharsets.UTF_8);
        assertArrayEquals(source, JdkHttpTransport.readBody(new ByteArrayInputStream(source), "https://example.com/a", 64));
    }

    @Test
    @DisplayName("真实 get 路径拒绝超限响应体")
    void endToEndGetRejectsOversizedBody() throws Exception {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/big", (exchange) -> {
            try {
                byte[] body = new byte[6 * 1024 * 1024];
                exchange.sendResponseHeaders(200, body.length);
                exchange.getResponseBody().write(body);
            } catch (IOException ignored) {
                // 客户端超限中止读取时服务端写失败是预期结果
            } finally {
                exchange.close();
            }
        });
        server.start();
        try {
            String url = "http://127.0.0.1:" + server.getAddress().getPort() + "/big";
            BriefingFetchException error = assertThrows(BriefingFetchException.class,
                    () -> new JdkHttpTransport().get(url, null, Duration.ofSeconds(10)));
            assertTrue(error.getMessage().contains("响应体过大"), error.getMessage());
        } finally {
            server.stop(0);
        }
    }
}
