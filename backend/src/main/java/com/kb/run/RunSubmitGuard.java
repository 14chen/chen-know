package com.kb.run;

/**
 * 异步 run 的提交保护：业务服务先插入带 {@code status='running'} 的 run 行占用 DB 锁，
 * 随后提交后台任务。若提交本身失败，这行会永远停在 running —— 部分唯一索引使该空间
 * 之后再也无法启动同模块的 run，只能等重启清理。
 *
 * <p>本工具把「提交 + 失败补偿」收成一处，保证异常继续向上抛出而不是被补偿吞掉。
 */
public final class RunSubmitGuard {

    private RunSubmitGuard() {
    }

    /**
     * @param runId 已插入的 run 行 id
     * @param submit 提交后台任务
     * @param compensate 把 run 行改为 failed（补偿失败也不掩盖 submit 的原始异常）
     * @return runId
     */
    public static long submit(long runId, Runnable submit, Runnable compensate) {
        try {
            submit.run();
        } catch (RuntimeException e) {
            try {
                compensate.run();
            } catch (RuntimeException compensationError) {
                e.addSuppressed(compensationError);
            }
            throw e;
        }
        return runId;
    }
}
