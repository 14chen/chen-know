package com.kb.briefing;

import com.fasterxml.jackson.annotation.JsonProperty;
import java.util.List;

/** 简报条目明细：给网页视图的 Top5 / 主题 / 详情抽屉使用，note 正文格式不受影响。 */
public record BriefingItem(long runId, String url, String title, String summary, String source, String theme,
        int qualityScore, boolean accepted, int rank, List<String> keyPoints, String whyItMatters,
        List<String> relatedTitles, int engagement, int engagementLevel, int corroboration,
        List<String> sourceLinks, String topQuote) {

    /** 网页视图只读的「编辑按语 + 原文圈点」，不落库、不改 note 正文。 */
    @JsonProperty("editorial")
    public com.kb.common.EditorialVoice.EditorialNote editorial() {
        java.util.List<String> links = new java.util.ArrayList<>(
                sourceLinks == null ? java.util.List.of() : sourceLinks);
        if (url != null && !url.isBlank() && !links.contains(url)) links.add(url);
        return com.kb.common.EditorialVoice.compose(summary, keyPoints, whyItMatters, links);
    }

    /** 兼容还没有互动量/聚簇的老调用。 */
    public BriefingItem(long runId, String url, String title, String summary, String source, String theme,
            int qualityScore, boolean accepted, int rank, List<String> keyPoints, String whyItMatters,
            List<String> relatedTitles) {
        this(runId, url, title, summary, source, theme, qualityScore, accepted, rank, keyPoints, whyItMatters,
                relatedTitles, 0, 1, 1, List.of(), null);
    }
}
