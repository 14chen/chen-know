package com.kb.ioport;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-08：目录数据出现父子成环时，导出路径不能无限递归。 */
class ExportPathCycleTest {

    @Test
    @DisplayName("父子互指成环：路径有限且不再递归爆栈")
    void cycleStopsAtSecondVisit() {
        FolderRow a = new FolderRow(1L, 2L, "A");
        FolderRow b = new FolderRow(2L, 1L, "B");
        Map<Long, FolderRow> byId = Map.of(1L, a, 2L, b);
        Map<Long, String> cache = new HashMap<>();
        assertTimeoutPreemptively(Duration.ofSeconds(2), () -> {
            assertEquals("B/A", ExportService.resolvePath(a, byId, cache));
        });
        assertEquals("A/B", ExportService.resolvePath(b, byId, cache));
    }

    @Test
    @DisplayName("正常层级仍生成 父/子/孙 路径")
    void normalHierarchyUnchanged() {
        FolderRow root = new FolderRow(1L, null, "技术");
        FolderRow child = new FolderRow(2L, 1L, "Java");
        Map<Long, FolderRow> byId = Map.of(1L, root, 2L, child);
        assertEquals("技术", ExportService.resolvePath(root, byId, new HashMap<>()));
        assertEquals("技术/Java", ExportService.resolvePath(child, byId, new HashMap<>()));
    }
}
