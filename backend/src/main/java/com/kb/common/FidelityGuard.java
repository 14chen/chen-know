package com.kb.common;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 内容改写的事实保真闸门（无状态纯函数）。
 *
 * <p>改写文案前从原文抽出必须存活的锚点：URL、数字、技术专名、否定/限定词。
 * 改写结果若丢掉其中任何一个，就判为不保真，调用方应回退原文。
 * 这是「改说法不改事实」的最后一道防线，不改变任何段落结构。
 */
public final class FidelityGuard {

    private static final Pattern URL = Pattern.compile(
            "https?://[^\\s，。；、\\)\\]\\}\"'>]+", Pattern.CASE_INSENSITIVE);
    private static final Pattern NUMBER = Pattern.compile("\\d[\\d,.]*%?[kKmMwW]?");
    private static final Pattern TECH = Pattern.compile("[A-Za-z][A-Za-z0-9.+#_-]{1,}");
    /** 只收有明确范围/风险含义的词；泛化的「不」不算，避免误伤正常表达。 */
    private static final List<String> QUALIFIERS = List.of(
            "可能", "大约", "左右", "尚未", "不一定", "不等于", "不兼容", "没有", "无法", "不能", "不会", "仅为", "约");

    private FidelityGuard() {
    }

    /** 抽出原文中必须在改写后存活的事实锚点（去重且保持出现顺序）。 */
    public static Set<String> anchors(String original) {
        Set<String> out = new LinkedHashSet<>();
        if (original == null || original.isBlank()) return out;
        collect(URL, original, out);
        collect(NUMBER, original, out);
        collect(TECH, original, out);
        for (String word : QUALIFIERS) {
            if (original.contains(word)) out.add(word);
        }
        return out;
    }

    private static void collect(Pattern pattern, String text, Set<String> out) {
        Matcher matcher = pattern.matcher(text);
        while (matcher.find()) out.add(matcher.group());
    }

    /** 改写是否保住了原文的全部事实锚点。 */
    public static boolean preserves(String rewritten, String original) {
        if (original == null || original.isBlank()) return true;
        if (rewritten == null || rewritten.isBlank()) return false;
        String normalized = rewritten.replace('\u00A0', ' ');
        for (String anchor : anchors(original)) {
            if (!normalized.contains(anchor)) return false;
        }
        return true;
    }
}
