package com.kb.weekly;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** V2 模板字段：演示、前置知识、术语大白话都来自输入，拿不到就写兜底句。 */
class WeeklyTemplateFieldsTest {

    private static WeeklyRepo repo() {
        return new WeeklyRepo("gitee", "dromara/go-view", "https://gitee.com/dromara/go-view",
                16500L, null, "Vue", "拖拖拽拽拼出销售数据大屏", null, null, null);
    }

    @Test
    @DisplayName("go-view 示范：演示链接、需部署、术语大白话、开源免费")
    void extractsGoViewFields() {
        String readme = String.join("\n",
                "# GoView",
                "在线 demo：https://www.mtruning.club/",
                "技术栈：Vue3 + TypeScript4 + Vite2 + NaiveUI + ECharts5",
                "需要 Node 18，npm install 后 npm run dev",
                "开源免费，可直接部署",
                "");
        WeeklyTemplateFields.WeeklyTemplate t = WeeklyTemplateFields.compose(
                repo(), "不会写代码的运营，需要做一张销售数据大屏，拖拖拽拽就能拼出来。",
                readme, "README 没给一键命令", "https://www.mtruning.club/");

        assertTrue(t.demo().contains("https://www.mtruning.club/"), t.demo());
        assertTrue(t.setup().contains("需部署"), t.setup());
        assertTrue(t.setup().contains("开源版免费"), t.setup());
        assertTrue(t.tech().contains("Vue 3，一个做网页界面的框架"), t.tech());
        assertTrue(t.scene().contains("销售数据大屏"), t.scene());
        assertTrue(t.handsOn().contains("README 没给一键命令"), t.handsOn());
        assertFalse(t.alternatives().isEmpty());
    }

    @Test
    @DisplayName("README 中的场景/替代/命令被抽取，不靠模板句填空")
    void usesReadmeSectionsInsteadOfTemplates() {
        String readme = String.join("\n",
                "## 使用场景",
                "做销售数据大屏，拖拖拽拽就能拼出来，不用写代码。",
                "## 同类替代",
                "- DataV（商业）",
                "- 积木报表",
                "npm install 然后 npm run dev",
                "");
        WeeklyTemplateFields.WeeklyTemplate t = WeeklyTemplateFields.compose(
                repo(), "", readme, null, null);
        assertTrue(t.scene().contains("摘自 README"), t.scene());
        assertTrue(t.scene().contains("销售数据大屏"), t.scene());
        assertTrue(t.alternatives().stream().anyMatch(alt -> alt.contains("DataV") && !alt.contains("待核实")),
                t.alternatives().toString());
        assertTrue(t.setup().contains("推断"), t.setup());
    }

    @Test
    @DisplayName("词典未命中的术语明确标释义待补")
    void marksUnknownTerm() {
        assertTrue(WeeklyTemplateFields.explain("Rust · 100 星").contains("Rust（释义待补）"));
    }

    @Test
    @DisplayName("没有任何 README 信息时使用明确兜底句，不编造")
    void fallsBackWithoutHints() {
        WeeklyRepo noLanguage = new WeeklyRepo("github", "a/b", "https://github.com/a/b", 0L, null,
                null, null, null, null, null);
        WeeklyTemplateFields.WeeklyTemplate t = WeeklyTemplateFields.compose(
                noLanguage, "", "", "", null);
        assertEquals("暂无演示，仅有代码", t.demo());
        assertEquals("需自行确认", t.setup());
        assertEquals("未找到可靠同类信息，建议自行搜索", t.alternatives().get(0));
    }
}
