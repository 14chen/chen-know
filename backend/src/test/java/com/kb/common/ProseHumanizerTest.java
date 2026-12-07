package com.kb.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 去 AI 味规则样例库：只改说法；事实锚点丢失时回退原文。 */
class ProseHumanizerTest {

    @Test
    @DisplayName("去掉意义夸大")
    void cutsSignificanceInflation() {
        assertFalse(ProseHumanizer.humanize("这一发布标志着一个重要里程碑").contains("标志着"));
    }

    @Test
    @DisplayName("去掉假分析尾巴")
    void cutsFakeAnalysisTail() {
        assertFalse(ProseHumanizer.humanize("该项目开源了，彰显了社区的活跃度").contains("彰显了"));
    }

    @Test
    @DisplayName("去掉二元对比句式")
    void cutsBinaryContrast() {
        String out = ProseHumanizer.humanize("这不仅是一个工具，而是一个平台");
        assertFalse(out.contains("不仅"));
        assertFalse(out.contains("而是"));
    }

    @Test
    @DisplayName("三段式改成自然数量")
    void cutsRuleOfThree() {
        assertFalse(ProseHumanizer.humanize("高效、稳定、可靠的方案").contains("高效、稳定、可靠"));
    }

    @Test
    @DisplayName("AI 词表换成大白话")
    void replacesAiVocabulary() {
        String out = ProseHumanizer.humanize("赋能开发者，打造无缝体验");
        assertFalse(out.contains("赋能"));
        assertFalse(out.contains("无缝"));
        assertFalse(out.contains("打造"));
    }

    @Test
    @DisplayName("去掉 chatbot 套话")
    void cutsChatbotArtifacts() {
        String out = ProseHumanizer.humanize("总之，值得注意的是，这很有意义");
        assertFalse(out.contains("总之"));
        assertFalse(out.contains("值得注意的是"));
    }

    @Test
    @DisplayName("事实丢失时回退原文，不编造")
    void fallsBackWhenFactsDropped() {
        String original = "用 Maven 构建，1,234 stars，标志着里程碑";
        String sloppy = "用工具构建，1,235 stars，标志着里程碑";
        assertEquals(original, ProseHumanizer.humanize(sloppy, original));
    }

    @Test
    @DisplayName("已经是人话的文本保持不变")
    void leavesPlainTextAlone() {
        assertEquals("用 Maven 构建，照 README 一步步来。",
                ProseHumanizer.humanize("用 Maven 构建，照 README 一步步来。"));
    }
}
