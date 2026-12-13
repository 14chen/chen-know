package com.kb.common;

import java.util.ArrayList;
import java.util.List;

/**
 * 系统编辑按语：把已经存在的结构化字段整理成「一句话 + 原文圈点 + 来源」。
 * 只用输入字段，不发明数字、引语或来源；生成后的按语仍走 {@link FidelityGuard}。
 */
public final class EditorialVoice {

    public record EditorialNote(String essence, List<String> citedFacts,
            List<String> sourceLinks, boolean fromSource) {
    }

    private static final int MAX_FACTS = 4;

    private EditorialVoice() {
    }

    public static EditorialNote compose(String summary, List<String> keyPoints, String why,
            List<String> sourceLinks) {
        StringBuilder source = new StringBuilder();
        append(source, why);
        append(source, summary);
        if (keyPoints != null) keyPoints.forEach((point) -> append(source, point));
        if (source.length() == 0) return new EditorialNote("", List.of(), List.of(), false);

        String essence = ProseHumanizer.humanize(firstNonBlank(why, summary, firstNonBlank(keyPoints)));
        List<String> facts = SourceHighlights.extract(source.toString()).stream()
                .map(SourceHighlights.Mark::text).distinct().limit(MAX_FACTS).toList();
        List<String> links = new ArrayList<>();
        if (sourceLinks != null) {
            for (String link : sourceLinks) {
                if (isHttp(link) && !links.contains(link) && links.size() < 4) links.add(link);
            }
        }
        return new EditorialNote(essence == null ? "" : essence, facts, List.copyOf(links), true);
    }

    private static void append(StringBuilder out, String text) {
        if (text != null && !text.isBlank()) out.append(text).append('\n');
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) if (value != null && !value.isBlank()) return value.trim();
        return "";
    }

    private static String firstNonBlank(List<String> values) {
        if (values == null) return "";
        for (String value : values) if (value != null && !value.isBlank()) return value.trim();
        return "";
    }

    private static boolean isHttp(String url) {
        return url != null && (url.startsWith("http://") || url.startsWith("https://"));
    }
}
