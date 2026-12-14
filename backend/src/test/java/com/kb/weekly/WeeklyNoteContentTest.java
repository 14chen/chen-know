package com.kb.weekly;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 周报正文 V2：按普通人疑问排序的 8 节，折叠区放安装与技术信息。 */
class WeeklyNoteContentTest {

    private static WeeklyRepo goView() {
        return new WeeklyRepo("gitee", "dromara/go-view", "https://gitee.com/dromara/go-view",
                16500L, null, "Vue", "拖拖拽拽拼出销售数据大屏", null, null, null);
    }

    private static String readme() {
        return String.join("\n",
                "# GoView",
                "在线 demo：https://www.mtruning.club/",
                "技术栈：Vue3 + TypeScript4 + Vite2 + NaiveUI + ECharts5",
                "需要 Node 18，npm install 后 npm run dev",
                "开源免费，可直接部署",
                "");
    }

    @Test
    @DisplayName("8 节标题按普通人疑问顺序出现，旧主叙事标题不再出现")
    void rendersEightSectionsInOrder() {
        String markdown = WeeklyNoteContent.render(goView(), "2026-W49",
                "不会写代码的运营，需要做一张销售数据大屏，拖拖拽拽就能拼出来。", 1,
                "README 没给一键命令", readme(), "https://www.mtruning.club/");

        String[] headings = {
                "## ① 一句话场景", "## ② 成品长什么样", "## ③ 它替你省掉什么", "## ④ 你需要付出什么",
                "## ⑤ 不适合谁", "## ⑥ 同类替代", "⑦ 想动手再看", "⑧ 技术栈与仓库信息",
        };
        int last = -1;
        for (String heading : headings) {
            int at = markdown.indexOf(heading);
            assertTrue(at > last, "标题顺序错误: " + heading + "\n" + markdown);
            last = at;
        }
        assertFalse(markdown.contains("## 0. 这是什么东西"), markdown);
        assertFalse(markdown.contains("**一句话价值**："), markdown);
        assertTrue(markdown.contains("2026-W49"), markdown);
        assertTrue(markdown.contains("第 1 名"), markdown);
    }

    @Test
    @DisplayName("go-view 示范：演示链接、大白话场景、术语解释、折叠区标注")
    void rendersGoViewExample() {
        String markdown = WeeklyNoteContent.render(goView(), "2026-W49",
                "不会写代码的运营/行政/小老板，需要做一张销售数据大屏。", 1,
                "README 没给一键命令", readme(), "https://www.mtruning.club/");

        assertTrue(markdown.contains("https://www.mtruning.club/"), markdown);
        assertTrue(markdown.contains("销售数据大屏"), markdown);
        assertTrue(markdown.contains("不用它：自己从零做"), markdown);
        assertTrue(markdown.contains("需部署"), markdown);
        assertTrue(markdown.contains("开源版免费"), markdown);
        assertTrue(markdown.contains("Vue 3，一个做网页界面的框架"), markdown);
        assertTrue(markdown.contains("DataV"), markdown);
        assertTrue(markdown.contains("本节仅给打算自己部署的人"), markdown);
        assertTrue(markdown.contains("<details>"), markdown);
    }

    @Test
    @DisplayName("没有 README 时写明确兜底句，不编造演示")
    void fallsBackWithoutReadme() {
        WeeklyRepo unknown = new WeeklyRepo("github", "a/b", "https://github.com/a/b", 0L, null,
                null, null, null, null, null);
        String markdown = WeeklyNoteContent.render(unknown, "2026-W49", null, 3, null, null, null);
        assertTrue(markdown.contains("暂无演示，仅有代码"), markdown);
        assertTrue(markdown.contains("README 未说明具体使用场景"), markdown);
        assertTrue(markdown.contains("README 未说明它替代了什么"), markdown);
        assertTrue(markdown.contains("未找到可靠同类信息，建议自行搜索"), markdown);
    }

    @Test
    @DisplayName("相同输入产生相同正文（纯函数）")
    void isDeterministic() {
        String a = WeeklyNoteContent.render(goView(), "2026-W49", "描述。", 1, "命令", readme(), null);
        String b = WeeklyNoteContent.render(goView(), "2026-W49", "描述。", 1, "命令", readme(), null);
        assertTrue(a.equals(b));
    }
}
