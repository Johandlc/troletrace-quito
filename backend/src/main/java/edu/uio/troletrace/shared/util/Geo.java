package edu.uio.troletrace.shared.util;

/** Cálculos geográficos simples (distancia haversine en metros). */
public final class Geo {

    private static final double RADIO_TIERRA_M = 6_371_000;

    private Geo() {
    }

    public static double metros(double lat1, double lon1, double lat2, double lon2) {
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lon2 - lon1);
        double h = Math.pow(Math.sin(dLat / 2), 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2)) * Math.pow(Math.sin(dLon / 2), 2);
        return RADIO_TIERRA_M * 2 * Math.asin(Math.sqrt(h));
    }
}
