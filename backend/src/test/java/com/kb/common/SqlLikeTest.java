package com.kb.common;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** N-11 复核：LIKE 通配符转义必须对 %、_、反斜杠三类字符都生效。 */
class SqlLikeTest {

    @Test
    @DisplayName("通配符与反斜杠都被转义")
    void escapesAllWildcards() {
        assertEquals("a\\%b", SqlLike.escape("a%b"));
        assertEquals("a\\_b", SqlLike.escape("a_b"));
        assertEquals("a\\\\b", SqlLike.escape("a\\b"));
        assertEquals("100\\% \\_ \\\\", SqlLike.escape("100% _ \\"));
    }
}
