package com.kb.briefing;

import com.kb.analysis.AnalysisRequest;
import com.kb.analysis.AnalysisResult;
import com.kb.analysis.StructuredAnalysisService;
import com.kb.quality.QualityResult;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * 简报条目明细落库（N-12 从 BriefingService 拆出）：只写 briefing_items 新表，
 * AI 失败或个性化失败都只留空字段，note 正文格式完全不变。
 */
@Service
public class BriefingPersistService {

    private final BriefingItemRepository itemRepository;
    private final StructuredAnalysisService analysis;
    private final BriefingPersonalizer personalizer;

    public BriefingPersistService(BriefingItemRepository itemRepository,
            StructuredAnalysisService analysis, BriefingPersonalizer personalizer) {
        this.itemRepository = itemRepository;
        this.analysis = analysis;
        this.personalizer = personalizer;
    }

    void persistItems(long runId, long spaceId, List<IncludedItem> items,
            Map<String, BriefingEnricher.Enrichment> enrichments, Map<String, QualityResult> quality) {
        List<IncludedItem> sorted = sortByQuality(items, quality);
        List<BriefingItem> records = new ArrayList<>();
        for (int index = 0; index < sorted.size(); index++) {
            IncludedItem item = sorted.get(index);
            BriefingEnricher.Enrichment enrichment = enrichments.getOrDefault(item.url(),
                    BriefingEnricher.Enrichment.EMPTY);
            String title = enrichment.displayTitle() == null || enrichment.displayTitle().isBlank()
                    ? item.title() : enrichment.displayTitle();
            String summary = enrichment.displaySummary() == null || enrichment.displaySummary().isBlank()
                    ? item.summary() : enrichment.displaySummary();
            QualityResult qr = quality.getOrDefault(item.url(), QualityResult.EMPTY);
            AnalysisResult analyzed = analysis.analyze(spaceId, "briefing", item.url(),
                    new AnalysisRequest(title, summary, item.source().id())).orElse(null);
            String theme = BriefingTheme.classify(analyzed == null ? List.of() : analyzed.tags(), title, summary);
            Engagement engagement = new Engagement(
                    item.score() == null ? 0 : item.score(),
                    item.comments() == null ? 0 : item.comments(), item.corroboration());
            records.add(new BriefingItem(runId, item.url(), title, summary, item.source().id(), theme,
                    qr.score(), qr.accepted(), index + 1,
                    analyzed == null ? List.of() : analyzed.keyPoints(),
                    analyzed == null ? null : analyzed.whyItMatters(),
                    personalizer.relatedTitles(spaceId, title),
                    engagement.weight(), engagement.level(), item.corroboration(), item.sourceLinks(),
                    item.topComment()));
        }
        itemRepository.saveAll(spaceId, records);
    }

    /** 质量分降序；未评分条目按 EMPTY(0 分) 排最后。 */
    static List<IncludedItem> sortByQuality(List<IncludedItem> items, Map<String, QualityResult> quality) {
        List<IncludedItem> sorted = new ArrayList<>(items);
        sorted.sort((a, b) -> Integer.compare(
                quality.getOrDefault(b.url(), QualityResult.EMPTY).score(),
                quality.getOrDefault(a.url(), QualityResult.EMPTY).score()));
        return sorted;
    }
}
