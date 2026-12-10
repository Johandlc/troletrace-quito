package edu.uio.troletrace.shared.cache;

import java.time.Duration;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Supplier;

/**
 * Caché en memoria de vida corta para consultas pesadas que muchos usuarios piden a la vez (estado del corredor,
 * mapa de calor). Si 500 personas abren la app en el mismo minuto, PostgreSQL calcula el promedio una sola vez:
 * mientras una petición calcula un valor, las demás que piden la misma clave esperan ese resultado en vez de
 * repetir la consulta. Los valores caducan solos y se borran al llegar datos nuevos ({@link #limpiar()}).
 */
public final class CacheBreve<K, V> {

    private record Entrada<V>(V valor, long venceEn) {}

    private final ConcurrentHashMap<K, Entrada<V>> mapa = new ConcurrentHashMap<>();
    private final long vidaNanos;
    private final int maximo;

    public CacheBreve(Duration vida, int maximo) {
        this.vidaNanos = vida.toNanos();
        this.maximo = maximo;
    }

    public V obtener(K clave, Supplier<V> calcular) {
        if (vidaNanos <= 0) return calcular.get();
        long ahora = System.nanoTime();
        Entrada<V> e = mapa.get(clave);
        if (e != null && e.venceEn() - ahora > 0) return e.valor();
        if (mapa.size() >= maximo) mapa.clear();
        return mapa.compute(clave, (k, actual) -> {
            long t = System.nanoTime();
            return actual != null && actual.venceEn() - t > 0 ? actual : new Entrada<>(calcular.get(), t + vidaNanos);
        }).valor();
    }

    public void limpiar() {
        mapa.clear();
    }
}
