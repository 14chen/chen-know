package com.kb.briefing;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-12 Slice A：抓取错误的文案归到 BriefingFetchService，便于单测。 */
class BriefingFetchServiceTest {

    @Test
    @DisplayName("BriefingFetchException 消息原样展示")
    void keepsFetchExceptionMessage() {
        assertEquals("源站挂了", BriefingFetchService.describe(new BriefingFetchException("源站挂了")));
    }

    @Test
    @DisplayName("普通异常带类名前缀，空异常归为未知错误")
    void prefixesOrdinaryException() {
        assertEquals("IllegalStateException boom", BriefingFetchService.describe(new IllegalStateException("boom")));
        assertEquals("IllegalStateException", BriefingFetchService.describe(new IllegalStateException()));
        assertEquals("未知错误", BriefingFetchService.describe(null));
    }
}
