package edu.uio.troletrace.shared.util;

/**
 * Generador pseudoaleatorio mulberry32 (32 bits), idéntico al de frontend/src/lib/modelo.js:
 * con la misma semilla el backend y el modo local del navegador producen la misma simulación.
 */
public final class Aleatorio {

    private int estado;

    public Aleatorio(long semilla) {
        this.estado = (int) (semilla ^ (semilla >>> 32));
    }

    /** Número uniforme en [0, 1). */
    public double siguiente() {
        estado += 0x6D2B79F5;
        int t = estado;
        t = (t ^ (t >>> 15)) * (t | 1);
        t ^= t + (t ^ (t >>> 7)) * (t | 61);
        return ((t ^ (t >>> 14)) & 0xFFFFFFFFL) / 4294967296.0;
    }

    /** Normal estándar (Box-Muller). */
    public double normal() {
        double u = Math.max(siguiente(), 1e-12);
        double v = siguiente();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }
}
