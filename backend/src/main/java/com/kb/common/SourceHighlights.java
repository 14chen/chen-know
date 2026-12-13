package com.kb.common;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 原文圈点：从给定文本里抽出可核对的事实（数字、URL、技术专名、引号原句）。
 * 纯抽取，不生成解释；拿不到就是空。视图层可据此渲染 &lt;mark&gt;，不改文档字节。
 */
public final class SourceHighlights {

    public record Mark(String text, String kind) {
    }

    private static final Pattern URL = Pattern.compile(
            "https?://[^\\s，。；、\\)\\]\\}\"'>]+", Pattern.CASE_INSENSITIVE);
    private static final Pattern NUMBER = Pattern.compile("\\d[\\d,.]*%?");
    private static final Pattern TECH = Pattern.compile("[A-Za-z][A-Za-z0-9.+#_-]{1,}");
    private static final Pattern QUOTE = Pattern.compile("[「“]([^」”]{1,60})[」”]");
    private static final int MAX = 6;

    private SourceHighlights() {
    }

    public static List<Mark> extract(String text) {
        if (text == null || text.isBlank()) return List.of();
        Map<String, Mark> seen = new LinkedHashMap<>();
        collect(URL, text, "url", seen);
        // URL 里的 https / openai 会被专名规则重复抽出，先摘掉 URL 再抽其他事实
        String withoutUrls = URL.matcher(text).replaceAll(" ");
        collect(NUMBER, withoutUrls, "number", seen);
        collect(TECH, withoutUrls, "term", seen);
        Matcher quote = QUOTE.matcher(withoutUrls);
        while (quote.find()) add(quote.group(1).trim(), "quote", seen);
        return seen.values().stream().limit(MAX).toList();
    }

    private static void collect(Pattern pattern, String text, String kind, Map<String, Mark> seen) {
        Matcher matcher = pattern.matcher(text);
        while (matcher.find()) add(matcher.group(), kind, seen);
    }

    private static void add(String value, String kind, Map<String, Mark> seen) {
        if (value != null && !value.isBlank()) seen.putIfAbsent(value, new Mark(value, kind));
    }
}
