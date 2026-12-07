package com.kb.common;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 内容改写必须锁住事实：URL、数字、专名、否定与限定词。 */
class FidelityGuardTest {

    @Test
    @DisplayName("URL 与数字被保留时通过")
    void keepsUrlAndNumbers() {
        String original = "看 https://github.com/a/b 的 1,234 stars，本周 +12%";
        assertTrue(FidelityGuard.preserves(original, original));
    }

    @Test
    @DisplayName("丢掉 URL 或改了数字就判不保真")
    void rejectsDroppedUrlOrChangedNumber() {
        String original = "看 https://github.com/a/b 的 1,234 stars";
        assertFalse(FidelityGuard.preserves("看原文的 stars", original));
        assertFalse(FidelityGuard.preserves("看 https://github.com/a/b 的 1,235 stars", original));
    }

    @Test
    @DisplayName("技术专名不能被同义替换掉")
    void keepsTechnicalNames() {
        assertFalse(FidelityGuard.preserves("用它管理依赖", "用 Maven 管理依赖"));
        assertTrue(FidelityGuard.preserves("用 Maven 管理依赖", "用 Maven 管理依赖"));
    }

    @Test
    @DisplayName("否定与限定词不能丢")
    void keepsNegationAndQualifiers() {
        assertFalse(FidelityGuard.preserves("它会兼容旧版本", "它可能不兼容旧版本"));
        assertFalse(FidelityGuard.preserves("耗时 20 分钟", "耗时约 20 分钟"));
    }

    @Test
    @DisplayName("空原文视为保真；空改写视为不保真")
    void handlesBlank() {
        assertTrue(FidelityGuard.preserves("任何改写", ""));
        assertFalse(FidelityGuard.preserves("", "原文有内容"));
    }
}
