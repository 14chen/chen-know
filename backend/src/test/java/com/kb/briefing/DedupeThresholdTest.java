package com.kb.briefing;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.kb.quality.DuplicateRule;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-09：简报近重复与质量闸门必须使用同一阈值，不再一边 0.85 一边 0.8。 */
class DedupeThresholdTest {

    @Test
    @DisplayName("Jaccard 0.82 的改写被两套去重逻辑同时认定为重复")
    void thresholdIsSharedWithQualityRule() {
        assertEquals(0.8, DuplicateRule.THRESHOLD);
        Set<String> a = shingles(41, "a", 4);
        Set<String> b = shingles(41, "b", 5);
        // 交集 41 / 并集 50 = 0.82，介于旧的两套阈值之间
        assertTrue(new SemanticDeduper().isNearDuplicate(b, List.of(a)),
                "简报去重应复用质量闸门的 0.8 阈值");
    }

    private static Set<String> shingles(int shared, String prefix, int extra) {
        Set<String> result = new HashSet<>();
        for (int i = 0; i < shared; i++) result.add("s" + i);
        for (int i = 0; i < extra; i++) result.add(prefix + i);
        return result;
    }
}
