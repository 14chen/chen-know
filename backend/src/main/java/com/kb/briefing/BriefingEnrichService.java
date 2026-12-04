package com.kb.briefing;

import com.kb.common.Times;
import com.kb.quality.QualityGate;
import com.kb.quality.QualityInput;
import com.kb.quality.QualityProperties;
import com.kb.quality.QualityReportRepository;
import com.kb.quality.QualityResult;
import com.kb.user.KbPrincipal;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * 简报条目的富化与评分（N-12 从 BriefingService 拆出）：翻译/文章页/配图、质量闸门、
 * 按源顺序装渲染块。只产出数据与渲染结构，不写笔记、不写条目表。
 */
@Service
public class BriefingEnrichService {

    private static final Logger log = LoggerFactory.getLogger(BriefingEnrichService.class);

    private final BriefingProperties properties;
    private final BriefingEnricher enricher;
    private final QualityGate qualityGate;
    private final QualityReportRepository qualityRepository;
    private final QualityProperties qualityProperties;
    private final Clock clock;

    public BriefingEnrichService(BriefingProperties properties, BriefingEnricher enricher,
            QualityGate qualityGate, QualityReportRepository qualityRepository,
            QualityProperties qualityProperties, Clock clock) {
        this.properties = properties;
        this.enricher = enricher;
        this.qualityGate = qualityGate;
        this.qualityRepository = qualityRepository;
        this.qualityProperties = qualityProperties;
        this.clock = clock;
    }

    /** 翻译 + 文章页 + 配图；关掉两个开关时直接空转。富化失败只记 WARN，不挡简报。 */
    Map<String, BriefingEnricher.Enrichment> enrich(long spaceId, long userId, List<IncludedItem> items) {
        if (items.isEmpty() || (!properties.isTranslate() && !properties.isFetchArticle())) {
            return Map.of();
        }
        List<BriefingEnricher.Target> targets = items.stream()
                .map(item -> new BriefingEnricher.Target(item.url(), item.title(), item.summary(),
                        item.source().id(), item.ordinal()))
                .toList();
        try {
            return enricher.enrichAll(new KbPrincipal(userId, "", "", "member", spaceId), targets);
        } catch (RuntimeException e) {
            log.warn("简报富化整体失败，按原文输出: {}", e.toString());
            return Map.of();
        }
    }

    /**
     * 对「富化后的最终文本」评分：坏译文、模板摘要都能被抓到。
     * 结果落 content_quality；低分条目仍留在正文，只在「今日必读」里排除。
     */
    Map<String, QualityResult> scoreIncludedItems(long spaceId, List<IncludedItem> items,
            Map<String, BriefingEnricher.Enrichment> enrichments) {
        Map<String, QualityResult> results = new LinkedHashMap<>();
        if (!qualityProperties.isEnabled() || items.isEmpty()) {
            return results;
        }
        List<String> priors = new ArrayList<>();
        String now = Times.format(Instant.now(clock));
        int downgraded = 0;
        for (IncludedItem item : items) {
            BriefingEnricher.Enrichment enrichment = enrichments.getOrDefault(item.url(),
                    BriefingEnricher.Enrichment.EMPTY);
            String title = enrichment.displayTitle() == null || enrichment.displayTitle().isBlank()
                    ? item.title() : enrichment.displayTitle();
            String summary = enrichment.displaySummary() == null || enrichment.displaySummary().isBlank()
                    ? item.summary() : enrichment.displaySummary();
            QualityResult result = qualityGate.evaluate(new QualityInput(title, summary, List.copyOf(priors)));
            results.put(item.url(), result);
            priors.add(summary == null ? "" : summary);
            qualityRepository.save(spaceId, "briefing", item.url(), result, now);
            if (!result.accepted()) {
                downgraded++;
                log.debug("简报条目降级保留: {} score={} reasons={}", item.url(), result.score(),
                        result.reasons());
            }
        }
        log.info("简报质量闸门: 检查 {} 条，降级保留 {} 条，必读候选 {} 条",
                items.size(), downgraded, items.size() - downgraded);
        return results;
    }

    /** 按源顺序装块；有译文就用译文，并保留原题做对照，配图插在条目下面。 */
    static List<BriefingRenderer.Block> buildBlocks(List<IncludedItem> items,
            Map<String, BriefingEnricher.Enrichment> enrichments) {
        List<BriefingRenderer.Block> blocks = new ArrayList<>();
        for (BriefingSource source : BriefingSources.ALL) {
            List<BriefingRenderer.Item> rendered = new ArrayList<>();
            for (IncludedItem item : items) {
                if (!item.source().id().equals(source.id())) {
                    continue;
                }
                BriefingEnricher.Enrichment enrichment = enrichments.getOrDefault(item.url(),
                        BriefingEnricher.Enrichment.EMPTY);
                String title = enrichment.displayTitle() == null || enrichment.displayTitle().isBlank()
                        ? item.title() : enrichment.displayTitle();
                String summary = enrichment.displaySummary() == null || enrichment.displaySummary().isBlank()
                        ? item.summary() : enrichment.displaySummary();
                String originalTitle = title.equals(item.title()) ? null : item.title();
                rendered.add(new BriefingRenderer.Item(title, item.url(), summary, item.score(),
                        originalTitle, enrichment.imageRef(), item.publishedAt()));
            }
            blocks.add(new BriefingRenderer.Block(source.name(), source.category(), rendered, source.id()));
        }
        return blocks;
    }
}
