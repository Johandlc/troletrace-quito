package edu.uio.troletrace.shared.cache;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

class CacheBreveTest {

    @Test
    void cientoDeConsultasALaVezCalculanUnaSolaVez() throws Exception {
        CacheBreve<Integer, Integer> cache = new CacheBreve<>(Duration.ofSeconds(30), 10);
        AtomicInteger calculos = new AtomicInteger();
        ExecutorService hilos = Executors.newFixedThreadPool(16);
        for (int i = 0; i < 100; i++) hilos.submit(() -> cache.obtener(7, () -> { calculos.incrementAndGet(); dormir(); return 42; }));
        hilos.shutdown();
        assertThat(hilos.awaitTermination(10, TimeUnit.SECONDS)).isTrue();
        assertThat(calculos).hasValue(1);
        assertThat(cache.obtener(7, () -> 0)).isEqualTo(42);
    }

    @Test
    void limpiarYVidaCeroVuelvenACalcular() {
        CacheBreve<String, Integer> cache = new CacheBreve<>(Duration.ofSeconds(30), 10);
        cache.obtener("a", () -> 1);
        cache.limpiar();
        assertThat(cache.obtener("a", () -> 2)).isEqualTo(2);

        CacheBreve<String, Integer> sinCache = new CacheBreve<>(Duration.ZERO, 10);
        sinCache.obtener("a", () -> 1);
        assertThat(sinCache.obtener("a", () -> 3)).isEqualTo(3);
    }

    private static void dormir() {
        try { Thread.sleep(50); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
}
