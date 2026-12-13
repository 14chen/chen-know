package com.kb.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 系统编辑按语：用已有字段整理，不编造；拿不准留空。 */
class EditorialVoiceTest {

    @Test
    @DisplayName("优先用 why，再退回摘要与要点，并去掉 AI 套话")
    void composesFromFields() {
        EditorialVoice.EditorialNote note = EditorialVoice.compose(
                "赋能开发者，打造无缝体验，用 Maven 构建，1,234 stars",
                List.of("第一步：安装", "第二步：运行"),
                "总之，值得关注的是这一发布，用 Maven 构建，1,234 stars",
                List.of("https://openai.com/index/x"));

        assertTrue(note.fromSource());
        assertFalse(note.essence().contains("总之"), note.essence());
        assertTrue(note.essence().contains("Maven"), note.essence());
        assertTrue(note.essence().contains("1,234"), note.essence());
        assertEquals(List.of("https://openai.com/index/x"), note.sourceLinks());
    }

    @Test
    @DisplayName("圈点只引用原文出现的事实")
    void citesOnlySourceFacts() {
        EditorialVoice.EditorialNote note = EditorialVoice.compose(
                "OpenAI 发布新模型，1,234 stars，详见 https://openai.com/index/x",
                List.of(), "", List.of("javascript:alert(1)", "https://openai.com/index/x"));

        assertTrue(note.citedFacts().contains("1,234"), note.citedFacts().toString());
        assertTrue(note.sourceLinks().contains("https://openai.com/index/x"), note.sourceLinks().toString());
        assertFalse(note.sourceLinks().contains("javascript:alert(1)"), note.sourceLinks().toString());
    }

    @Test
    @DisplayName("没有任何字段时返回空按语，不编一句")
    void emptyWhenNoSource() {
        EditorialVoice.EditorialNote note = EditorialVoice.compose("", List.of(), " ", List.of());
        assertFalse(note.fromSource());
        assertEquals("", note.essence());
        assertTrue(note.citedFacts().isEmpty());
    }
}
