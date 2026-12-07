package com.kb.common;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 中文文案去 AI 味（无状态纯函数）。规则来自 GitHub 上 no-ai-writing-slop /
 * humanize-writing 的方法，本地化为中文，并统一走 {@link FidelityGuard}：
 * 只要事实锚点丢失就回退原文，宁可不改，也不编造或改错。
 */
public final class ProseHumanizer {

    private static final Pattern INFLATION = Pattern.compile(
            "，?(?:标志着|彰显(?:了)?|体现(?:了)?|反映(?:了)?|奠定了)[^，。；\n]*");
    private static final Pattern CHATBOT = Pattern.compile(
            "(?:总之|综上所述|值得注意的是|需要指出的是|可以看出|总的来说)[，,、]\\s*");

    private static final Map<String, String> TRIPLES = Map.of(
            "高效、稳定、可靠", "稳定",
            "快速、简单、易用", "简单",
            "安全、可靠、高效", "可靠");

    private static final Map<String, String> WORDS = new LinkedHashMap<>();
    static {
        WORDS.put("赋能", "帮助");
        WORDS.put("助力", "帮助");
        WORDS.put("无缝", "顺畅");
        WORDS.put("打造", "做");
        WORDS.put("沉淀", "积累");
        WORDS.put("抓手", "方法");
        WORDS.put("闭环", "完整流程");
        WORDS.put("底层逻辑", "核心原因");
        WORDS.put("颗粒度", "细节");
        WORDS.put("深度融合", "结合");
        WORDS.put("全方位", "全面");
        WORDS.put("颠覆性", "变化很大的");
        WORDS.put("革命性", "很大的");
        WORDS.put("可能可能", "可能");
    }

    private ProseHumanizer() {
    }

    /** 以自身为原文做保真校验，适合内容已经确认无需对照的场景。 */
    public static String humanize(String text) {
        return humanize(text, text);
    }

    /** 改写文案，但不允许丢掉 {@code original} 中的 URL、数字、专名、否定与限定词。 */
    public static String humanize(String text, String original) {
        if (text == null || text.isBlank()) return text;
        String out = text;
        out = INFLATION.matcher(out).replaceAll("");
        out = out.replaceAll("不仅(?:仅)?(?:是)?([^，。]+)，而是([^。]+)", "$2");
        out = out.replaceAll("不是([^，。]+)，而是([^。]+)", "$2");
        for (Map.Entry<String, String> entry : TRIPLES.entrySet()) {
            out = out.replace(entry.getKey(), entry.getValue());
        }
        for (Map.Entry<String, String> entry : WORDS.entrySet()) {
            out = out.replace(entry.getKey(), entry.getValue());
        }
        out = CHATBOT.matcher(out).replaceAll("");
        out = out.replaceAll("作为([^，。]{1,12})存在", "是$1");
        return FidelityGuard.preserves(out, original) ? out : original;
    }
}
