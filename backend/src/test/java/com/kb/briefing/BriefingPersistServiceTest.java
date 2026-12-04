package com.kb.briefing;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.kb.quality.QualityResult;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-12 Slice C：条目落库的排序规则归到 BriefingPersistService，行为不变。 */
class BriefingPersistServiceTest {

    @Test
    @DisplayName("按质量分降序排序，未评分条目排最后")
    void sortsByQualityScoreDescending() {
        IncludedItem a = item("https://e.com/a");
        IncludedItem b = item("https://e.com/b");
        IncludedItem c = item("https://e.com/c");
        Map<String, QualityResult> quality = Map.of(
                a.url(), new QualityResult(50, true, List.of(), ""),
                b.url(), new QualityResult(90, true, List.of(), ""));
        List<IncludedItem> sorted =
                BriefingPersistService.sortByQuality(List.of(a, b, c), quality);
        assertEquals(List.of(b.url(), a.url(), c.url()), sorted.stream().map(IncludedItem::url).toList());
    }

    private static IncludedItem item(String url) {
        return new IncludedItem(BriefingSources.ALL.get(0), "标题", url, "摘要", null, 1, null, null, null);
    }
}
