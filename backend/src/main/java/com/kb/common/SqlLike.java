package com.kb.common;

/** SQL LIKE 的通配符转义（{@code %} / {@code _} / 反斜杠），全仓唯一实现。 */
public final class SqlLike {

    private SqlLike() {
    }

    public static String escape(String text) {
        return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
