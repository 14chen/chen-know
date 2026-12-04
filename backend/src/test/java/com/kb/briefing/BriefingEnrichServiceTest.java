package com.kb.briefing;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-12 Slice B：渲染块组装归到 BriefingEnrichService，行为与拆分前一致。 */
class BriefingEnrichServiceTest {

    @Test
    @DisplayName("有译文时展示译文并保留原题对照")
    void buildBlocksUsesTranslationAndKeepsOriginalTitle() {
        BriefingSource source = BriefingSources.ALL.get(0);
        IncludedItem item = new IncludedItem(source, "原题", "https://example.com/a", "摘要", null, 1,
                null, null, "高赞原话");
        BriefingEnricher.Enrichment enrichment =
                new BriefingEnricher.Enrichment("译标题", "译摘要", null, null, null, false);

        List<BriefingRenderer.Block> blocks =
                BriefingEnrichService.buildBlocks(List.of(item), Map.of(item.url(), enrichment));
        BriefingRenderer.Block block = blocks.stream()
                .filter(candidate -> candidate.sourceId().equals(source.id()))
                .findFirst().orElseThrow();

        assertEquals(1, block.items().size());
        assertEquals("译标题", block.items().get(0).title());
        assertEquals("原题", block.items().get(0).originalTitle());
    }

    @Test
    @DisplayName("没有译文时沿用原标题且不留原题对照")
    void buildBlocksFallsBackToOriginal() {
        BriefingSource source = BriefingSources.ALL.get(0);
        IncludedItem item = new IncludedItem(source, "原标题", "https://example.com/b", "摘要", null, 1,
                null, null, null);

        List<BriefingRenderer.Block> blocks = BriefingEnrichService.buildBlocks(List.of(item), Map.of());
        BriefingRenderer.Block block = blocks.stream()
                .filter(candidate -> candidate.sourceId().equals(source.id()))
                .findFirst().orElseThrow();

        assertEquals("原标题", block.items().get(0).title());
        assertEquals(null, block.items().get(0).originalTitle());
    }
}
