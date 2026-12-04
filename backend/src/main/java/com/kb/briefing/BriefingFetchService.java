package com.kb.briefing;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import org.springframework.stereotype.Service;

/**
 * 简报源的并行抓取（N-12 从 BriefingService 拆出）：只负责「取到什么」，
 * 去重 / 富化 / 落库都留给编排器和其它服务。单源失败只影响自己。
 */
@Service
public class BriefingFetchService {

    private final BriefingProperties properties;
    private final BriefingFetcherRegistry registry;
    private final SourceHealthService sourceHealth;

    public BriefingFetchService(BriefingProperties properties, BriefingFetcherRegistry registry,
            SourceHealthService sourceHealth) {
        this.properties = properties;
        this.registry = registry;
        this.sourceHealth = sourceHealth;
    }

    /**
     * 唯一跳过判定：黑名单与冷却共用同一口径，抓取与编排都必须走这里，
     * 否则 attempted/failed 的分母会和实际请求过的源不一致。
     */
    public String skipReason(long spaceId, BriefingSource source) {
        if (properties.isSkipped(source.id())) return BriefingService.SKIPPED_REASON;
        return sourceHealth.coolingReason(spaceId, source.id());
    }

    /** 多源并行（虚拟线程）；跳过黑名单与冷却中的源，单源超时/异常归一为 SourceFetch。 */
    public Map<String, SourceFetch> fetchAll(long spaceId, int perSource) {
        List<BriefingFetcher> fetchers = registry.all().stream()
                .filter(fetcher -> skipReason(spaceId, fetcher.source()) == null)
                .toList();
        Map<String, SourceFetch> results = new LinkedHashMap<>(fetchers.size());
        try (ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor()) {
            List<Future<List<RawItem>>> futures = new ArrayList<>(fetchers.size());
            for (BriefingFetcher fetcher : fetchers) {
                futures.add(executor.submit(() -> fetcher.fetch(perSource)));
            }
            for (int index = 0; index < fetchers.size(); index++) {
                BriefingSource source = fetchers.get(index).source();
                Duration budget = BriefingSources.budget(source.id());
                long started = System.currentTimeMillis();
                boolean ok = false;
                try {
                    results.put(source.id(), new SourceFetch(source, futures.get(index).get(
                            budget.toSeconds(), TimeUnit.SECONDS), true, null));
                    ok = true;
                } catch (TimeoutException e) {
                    futures.get(index).cancel(true);
                    results.put(source.id(), new SourceFetch(source, List.of(), false,
                            "超时 " + budget.toSeconds() + "s 无响应"));
                } catch (ExecutionException e) {
                    results.put(source.id(), new SourceFetch(source, List.of(), false, describe(e.getCause())));
                } catch (InterruptedException e) {
                    Thread.currentThread().interrupt();
                    results.put(source.id(), new SourceFetch(source, List.of(), false, "抓取被中断"));
                } finally {
                    sourceHealth.record(spaceId, source.id(), ok, System.currentTimeMillis() - started);
                }
            }
        }
        return results;
    }

    public record SourceFetch(BriefingSource source, List<RawItem> items, boolean ok, String error) {
    }

    static String describe(Throwable error) {
        if (error == null) {
            return "未知错误";
        }
        if (error instanceof BriefingFetchException) {
            String message = error.getMessage();
            return message == null || message.isBlank() ? "抓取失败" : message;
        }
        String message = error.getMessage();
        return error.getClass().getSimpleName() + (message == null || message.isBlank() ? "" : " " + message);
    }
}
