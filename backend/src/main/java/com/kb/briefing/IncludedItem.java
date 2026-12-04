package com.kb.briefing;

import java.util.ArrayList;
import java.util.List;

/**
 * 一条入选简报条目（还没富化）。{@code ordinal} 是它在源内的序号，用于附件原始名。
 * N-12 从 BriefingService 的内部 record 提升为包级类型，供抓取/富化/落库服务共用。
 */
record IncludedItem(BriefingSource source, String title, String url, String summary, Integer score,
        int ordinal, String publishedAt, Integer comments, int corroboration, List<String> sourceLinks,
        String topComment) {

    IncludedItem(BriefingSource source, String title, String url, String summary, Integer score,
            int ordinal, String publishedAt, Integer comments, String topComment) {
        this(source, title, url, summary, score, ordinal, publishedAt, comments, 1, List.of(), topComment);
    }

    /** 近重复合并：印证数 +1，并记下新发现的来源链接。 */
    IncludedItem corroborated(String sourceName, String url) {
        List<String> links = new ArrayList<>(sourceLinks);
        links.add(sourceName + "|" + url);
        return new IncludedItem(source, title, url, summary, score, ordinal, publishedAt, comments,
                corroboration + 1, links, topComment);
    }
}
