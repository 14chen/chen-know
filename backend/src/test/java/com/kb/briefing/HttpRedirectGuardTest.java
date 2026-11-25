package com.kb.briefing;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 文本抓取与二进制下载必须共用同一套重定向校验，公网 URL 不得跳转到内网。 */
class HttpRedirectGuardTest {

    @Test
    @DisplayName("公网 URL 重定向到回环地址被拒绝")
    void rejectsLoopbackRedirect() {
        assertThrows(BriefingFetchException.class, () ->
                JdkHttpTransport.resolveAndValidateRedirect("https://example.com/a",
                        "http://127.0.0.1:8080/admin"));
    }

    @Test
    @DisplayName("公网 URL 重定向到云元数据地址被拒绝")
    void rejectsMetadataRedirect() {
        assertThrows(BriefingFetchException.class, () ->
                JdkHttpTransport.resolveAndValidateRedirect("https://example.com/a",
                        "http://169.254.169.254/latest/meta-data/"));
    }

    @Test
    @DisplayName("相对路径重定向正确解析且仍为公网")
    void resolvesRelativePublicRedirect() {
        assertEquals("https://example.com/next",
                JdkHttpTransport.resolveAndValidateRedirect("https://example.com/a", "/next"));
    }

    @Test
    @DisplayName("公网到公网的绝对重定向允许")
    void allowsPublicRedirect() {
        assertEquals("https://cdn.example.net/img.png",
                JdkHttpTransport.resolveAndValidateRedirect("https://example.com/a",
                        "https://cdn.example.net/img.png"));
    }
}
