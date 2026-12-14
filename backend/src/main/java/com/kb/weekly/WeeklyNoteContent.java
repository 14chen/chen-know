package com.kb.weekly;

/**
 * 周报笔记正文 V2（纯函数）：按普通人疑问排序的 8 节。
 *
 * <p>主叙事只回答「这东西跟我有什么关系」；安装与技术信息放折叠区。
 * 拿不到的字段写明确兜底句，绝不编造演示、价格或场景。
 */
public final class WeeklyNoteContent {

    private static final String HANDS_ON_ONLY = "安装、跑通、踩坑——本节仅给打算自己部署的人。";

    private WeeklyNoteContent() {
    }

    /**
     * @param tutorial 教程正文（由 {@link RepoTutorial} 产出），只进第 7 节折叠区
     * @param readme   README 原文，用于抽取演示链接与前置知识
     * @param demoUrl  外部传入的演示地址（可为空，由 README 兜底）
     */
    public static String render(WeeklyRepo repo, String isoWeek, String descriptionZh, int rank,
            String tutorial, String readme, String demoUrl) {
        WeeklyTemplateFields.WeeklyTemplate t = WeeklyTemplateFields.compose(
                repo, descriptionZh, readme, tutorial, demoUrl);
        StringBuilder out = new StringBuilder();
        out.append("# [").append(repo.sourceLabel()).append("] ").append(repo.repo()).append("\n\n");
        if (isoWeek != null && !isoWeek.isBlank()) {
            out.append("> 开源周报 ").append(isoWeek.trim()).append(" · 本周第 ").append(rank).append(" 名\n\n");
        }

        out.append("## ① 一句话场景\n").append(t.scene()).append("\n\n");
        out.append("## ② 成品长什么样\n").append(t.demo()).append("\n\n");
        out.append("## ③ 它替你省掉什么\n").append(t.saved()).append("\n\n");
        out.append("## ④ 你需要付出什么\n").append(t.setup()).append("\n\n");
        out.append("## ⑤ 不适合谁\n").append(t.notFor()).append("\n\n");
        out.append("## ⑥ 同类替代\n");
        for (String alternative : t.alternatives()) {
            out.append("- ").append(alternative).append('\n');
        }
        out.append("\n<details>\n<summary>⑦ 想动手再看</summary>\n\n")
                .append(HANDS_ON_ONLY).append('\n').append(t.handsOn())
                .append("\n</details>\n\n");
        out.append("<details>\n<summary>⑧ 技术栈与仓库信息</summary>\n\n")
                .append(t.tech()).append("\n</details>\n");
        return out.toString();
    }
}
