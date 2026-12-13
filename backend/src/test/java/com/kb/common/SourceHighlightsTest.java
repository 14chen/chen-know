package com.kb.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.stream.Collectors;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 原文圈点：只从给定文本抽取事实，不发明数字、来源或引语。 */
class SourceHighlightsTest {

    @Test
    @DisplayName("抽取数字、URL、技术专名与引号原句")
    void extractsFacts() {
        String text = "OpenAI 发布新模型，1,234 stars，用户增长 12%。"
                + "详见 https://openai.com/index/x，原话是「这改变了工作流」。";
        List<String> marks = SourceHighlights.extract(text).stream()
                .map(SourceHighlights.Mark::text).collect(Collectors.toList());

        assertTrue(marks.contains("1,234"), marks.toString());
        assertTrue(marks.contains("12%"), marks.toString());
        assertTrue(marks.contains("https://openai.com/index/x"), marks.toString());
        assertTrue(marks.contains("OpenAI"), marks.toString());
        assertTrue(marks.contains("这改变了工作流"), marks.toString());
    }

    @Test
    @DisplayName("去重且限量，空文本返回空")
    void deduplicatesAndHandlesBlank() {
        List<String> marks = SourceHighlights.extract("Maven Maven Maven 42 42").stream()
                .map(SourceHighlights.Mark::text).collect(Collectors.toList());
        assertEquals(2, marks.size(), marks.toString());
        assertTrue(SourceHighlights.extract("").isEmpty());
        assertTrue(SourceHighlights.extract(null).isEmpty());
    }

    @Test
    @DisplayName("圈点只带来源事实，不生成解释性文字")
    void neverInvents() {
        List<SourceHighlights.Mark> marks = SourceHighlights.extract("只有 7 个提交");
        assertFalse(marks.isEmpty());
        assertTrue(marks.stream().allMatch(mark -> "只有 7 个提交".contains(mark.text())
                || mark.text().equals("7")), marks.toString());
    }
}
