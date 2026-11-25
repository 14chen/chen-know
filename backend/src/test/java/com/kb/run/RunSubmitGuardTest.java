package com.kb.run;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/** 异步 run 已插入 DB 锁行后，submit 失败必须补偿，否则该空间此后永久 409。 */
class RunSubmitGuardTest {

    @Test
    @DisplayName("submit 抛异常时调用补偿并继续抛出原异常")
    void compensatesWhenSubmitFails() {
        AtomicInteger compensated = new AtomicInteger();
        RuntimeException boom = new IllegalStateException("submit failed");

        RuntimeException thrown = assertThrows(IllegalStateException.class, () ->
                RunSubmitGuard.submit(42L, () -> { throw boom; }, compensated::incrementAndGet));

        assertEquals(boom, thrown, "原异常必须继续向上抛，不能吞掉");
        assertEquals(1, compensated.get(), "必须把 run 行从 running 改为 failed");
    }

    @Test
    @DisplayName("submit 成功时不触发补偿")
    void noCompensationWhenSubmitSucceeds() {
        AtomicInteger compensated = new AtomicInteger();
        long result = RunSubmitGuard.submit(7L, () -> { }, compensated::incrementAndGet);
        assertEquals(7L, result);
        assertEquals(0, compensated.get());
    }

    @Test
    @DisplayName("补偿自身失败也不掩盖原始提交异常")
    void compensationFailureDoesNotMaskOriginal() {
        RuntimeException boom = new IllegalStateException("original");
        RuntimeException thrown = assertThrows(IllegalStateException.class, () ->
                RunSubmitGuard.submit(1L, () -> { throw boom; }, () -> { throw new RuntimeException("compensate failed"); }));
        assertTrue(thrown == boom);
    }
}
