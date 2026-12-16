package com.kb.weekly;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * 周报 V2 模板的字段抽取（无状态纯函数）。所有字段只来自输入；
 * 拿不到就写明确兜底句，不编造演示、价格、场景或替代方案。
 */
public final class WeeklyTemplateFields {

    public record WeeklyTemplate(String scene, String demo, String saved, String setup,
            String notFor, List<String> alternatives, String handsOn, String tech) {
    }

    private static final Pattern DEMO_URL = Pattern.compile(
            "(?:在线\\s*demo|演示|preview|live\\s*demo|homepage?|官网|项目主页)[^\\n]{0,20}?(https?://[^\\s，。）\\]]+)",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern IMAGE = Pattern.compile("!\\[[^\\]]*\\]\\((https?://[^)\\s]+)\\)");
    private static final Pattern TIME = Pattern.compile("(\\d+)\\s*[–\\-~]\\s*(\\d+)\\s*(分钟|分|分钟起)");
    private static final Pattern SCENE_HEADING = Pattern.compile(
            "(?i)(使用场景|适用场景|use cases?|when to use|痛点|它能解决)");
    private static final Pattern SAVED_HEADING = Pattern.compile(
            "(?i)(替代|instead of|without|不用|无需|对比)");
    private static final Pattern NOT_FOR_HEADING = Pattern.compile(
            "(?i)(不适合|not for|limitations|限制)");
    private static final Pattern ALT_HEADING = Pattern.compile(
            "(?i)(同类替代|alternatives|similar|替代方案)");
    private static final String GLOSSARY = "/com/kb/weekly/weekly-glossary.txt";

    private WeeklyTemplateFields() {
    }

    public static WeeklyTemplate compose(WeeklyRepo repo, String descriptionZh, String readme,
            String tutorial, String demoUrl) {
        String desc = collapse(descriptionZh);
        String text = readme == null ? "" : readme;
        String lower = text.toLowerCase(Locale.ROOT);

        String scene = scene(text, desc, repo);
        String demo = isHttp(demoUrl) ? demoUrl : extractDemo(text);
        String saved = saved(text, desc);
        String setup = setup(lower);
        String notFor = sectionAfter(text, NOT_FOR_HEADING, 2).isEmpty()
                ? (setup.contains("需部署") || setup.contains("需开发")
                        ? "完全不想碰命令行的人；需要超出项目预设的深度定制的人。"
                        : "需要超出项目预设的深度定制的人。")
                : sectionAfter(text, NOT_FOR_HEADING, 2);
        List<String> alternatives = alternatives(text, repo.language());
        String handsOn = "安装、跑通、踩坑——本节仅给打算自己部署的人。\n"
                + (tutorial == null || tutorial.isBlank()
                        ? "README 没给一键命令；先跑示例再改；报错搜 Issues。"
                        : tutorial.strip());
        String tech = explain((repo.language() == null || repo.language().isBlank()
                ? "未标注语言" : repo.language())
                + " · " + repo.stars() + " 星 · " + repo.url()
                + (repo.updatedAt() == null || repo.updatedAt().isBlank()
                        ? "" : " · 最近更新 " + repo.updatedAt()));
        return new WeeklyTemplate(scene, demo, saved, setup, notFor, alternatives, handsOn, tech);
    }

    private static String scene(String readme, String desc, WeeklyRepo repo) {
        String fromReadme = sectionAfter(readme, SCENE_HEADING, 1);
        if (!fromReadme.isEmpty()) return fromReadme + "（摘自 README）";
        if (!desc.isEmpty()) return "README 未提供具体场景；现有描述：" + desc + "。";
        return "README 未提供具体使用场景，建议先看仓库首页或 demo。";
    }

    private static String saved(String readme, String desc) {
        String fromReadme = sectionAfter(readme, SAVED_HEADING, 2);
        if (!fromReadme.isEmpty()) return "不用它：" + fromReadme + "（摘自 README）";
        if (!desc.isEmpty()) return "不用它：自己从零做「" + desc + "」这件事；README 未提供具体替代对比。";
        return "README 未说明它替代了什么，建议对比你自己现在的做法。";
    }

    /** 抽标题后面紧邻的非空行，最多 max 行；只取原文，不生成解释。 */
    private static String sectionAfter(String readme, Pattern heading, int max) {
        String[] lines = readme == null ? new String[0] : readme.split("\\r?\\n");
        List<String> picked = new ArrayList<>();
        for (int i = 0; i < lines.length; i++) {
            if (!heading.matcher(lines[i]).find()) continue;
            for (int j = i + 1; j < lines.length && picked.size() < max; j++) {
                String line = lines[j].replaceAll("^[#>\\s\\-]+", "").replace("**", "").trim();
                if (line.length() >= 6 && !heading.matcher(line).find()) picked.add(collapse(line));
                if (line.isEmpty() && !picked.isEmpty()) break;
            }
            if (!picked.isEmpty()) return String.join("；", picked);
        }
        return "";
    }

    private static String extractDemo(String readme) {
        Matcher matcher = DEMO_URL.matcher(readme);
        if (matcher.find()) return matcher.group(1);
        Matcher image = IMAGE.matcher(readme);
        if (image.find()) return image.group(1);
        return "暂无演示，仅有代码";
    }

    private static String setup(String lower) {
        if (lower.isBlank()) return "需自行确认";
        String tag = lower.contains("package.json") || lower.contains("npm ") || lower.contains("pnpm")
                || lower.contains("node ") ? "需部署"
                : lower.contains("git clone") || lower.contains("docker") ? "需开发" : "零代码可用";
        Matcher explicit = TIME.matcher(lower);
        String timeText = explicit.find()
                ? "预计 " + explicit.group(1) + "–" + explicit.group(2) + " 分钟"
                : lower.contains("docker compose") || lower.contains("docker-compose") ? "约 5–10 分钟（推断）"
                : lower.contains("npm install") && lower.contains("npm run") ? "约 10–20 分钟（推断）"
                : "上手时间 README 未说明";
        String money = lower.contains("免费") || lower.contains("free") || lower.contains("开源")
                ? "开源版免费；其他版本待核实" : "花钱吗：待核实";
        String command = "需部署".equals(tag) || "需开发".equals(tag) ? "要自己跑命令" : "不用跑命令";
        return "前置知识：" + tag + "｜" + timeText + "｜" + money + "｜" + command;
    }

    private static List<String> alternatives(String readme, String language) {
        String fromReadme = sectionAfter(readme, ALT_HEADING, 2);
        if (!fromReadme.isEmpty()) return List.of(fromReadme.split("；"));
        String lang = language == null ? "" : language.toLowerCase(Locale.ROOT);
        if (lang.contains("vue") || lang.contains("javascript") || lang.contains("typescript")) {
            return List.of("DataV（阿里，商业）【待核实】", "积木报表 JimuReport【待核实】");
        }
        if (lang.contains("python")) return List.of("Streamlit【待核实】", "Gradio【待核实】");
        if (lang.contains("java")) return List.of("JimuReport（开源）【待核实】", "FineReport（商业）【待核实】");
        return List.of("未找到可靠同类信息，建议自行搜索");
    }

    private static String collapse(String text) {
        return text == null ? "" : text.replaceAll("\\s+", " ").trim();
    }

    private static boolean isHttp(String url) {
        return url != null && (url.startsWith("http://") || url.startsWith("https://"));
    }

    /** 词典命中就展开；未命中的技术词明确标注「释义待补」，不编造解释。 */
    static String explain(String text) {
        Map<String, String> glossary = glossary();
        String out = text;
        int added = 0;
        for (Map.Entry<String, String> entry : glossary.entrySet()) {
            if (added >= 4) break;
            if (out.contains(entry.getKey()) && !out.contains(entry.getValue())) {
                out = out.replace(entry.getKey(), entry.getKey() + "（" + entry.getValue() + "）");
                added++;
            }
        }
        String head = out.split("https?://")[0];
        for (String token : head.split("[ ·，,]+")) {
            if (added >= 6) break;
            if (token.matches("[A-Za-z][A-Za-z0-9.+#_-]{1,}")
                    && !glossary.containsKey(token) && !token.contains("（")) {
                out = out.replace(token, token + "（释义待补）");
                added++;
            }
        }
        return out;
    }

    private static Map<String, String> glossary() {
        Map<String, String> map = new LinkedHashMap<>();
        try (InputStream in = WeeklyTemplateFields.class.getResourceAsStream(GLOSSARY)) {
            if (in == null) return map;
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
                String line;
                while ((line = reader.readLine()) != null) {
                    int sep = line.indexOf('|');
                    if (sep <= 0 || sep == line.length() - 1) continue;
                    map.put(line.substring(0, sep).trim(), line.substring(sep + 1).trim());
                }
            }
        } catch (IOException ignored) {
            // 词典读不到就保留原文，不影响周报生成
        }
        return map;
    }
}
