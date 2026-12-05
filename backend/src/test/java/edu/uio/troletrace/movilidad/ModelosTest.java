package edu.uio.troletrace.movilidad;

import static org.assertj.core.api.Assertions.assertThat;

import edu.uio.troletrace.movilidad.rules.ModeloViaje;
import edu.uio.troletrace.shared.enums.NivelOcupacion;
import edu.uio.troletrace.simulacion.rules.ModeloDemanda;
import org.junit.jupiter.api.Test;

class ModelosTest {

    @Test
    void elSurSeLlenaEnLaMananaYElNorteEnLaTarde() {
        double surManana = ModeloDemanda.intensidad("SUR", "PARADA", 7 * 60 + 15);
        double surTarde = ModeloDemanda.intensidad("SUR", "PARADA", 18 * 60 + 15);
        double norteTarde = ModeloDemanda.intensidad("NORTE", "PARADA", 18 * 60 + 15);
        assertThat(surManana).isGreaterThan(surTarde);
        assertThat(norteTarde).isGreaterThan(ModeloDemanda.intensidad("NORTE", "PARADA", 7 * 60 + 15));
        assertThat(ModeloDemanda.intensidad("SUR", "PARADA", 2 * 60)).isZero(); // fuera de servicio
    }

    @Test
    void niveles() {
        assertThat(NivelOcupacion.de(10)).isEqualTo(NivelOcupacion.BAJA);
        assertThat(NivelOcupacion.de(55)).isEqualTo(NivelOcupacion.MEDIA);
        assertThat(NivelOcupacion.de(85)).isEqualTo(NivelOcupacion.ALTA);
        assertThat(NivelOcupacion.de(120)).isEqualTo(NivelOcupacion.CRITICA);
    }

    @Test
    void laHoraPicoYLaLluviaAlarganElViaje() {
        double valle = ModeloViaje.minutosViaje(20.1, 0, 33, 11 * 60, false, 30);
        double pico = ModeloViaje.minutosViaje(20.1, 0, 33, 7 * 60 + 30, false, 30);
        double picoLluvia = ModeloViaje.minutosViaje(20.1, 0, 33, 7 * 60 + 30, true, 30);
        assertThat(valle).isBetween(52.0, 66.0);
        assertThat(pico).isGreaterThan(valle);
        assertThat(picoLluvia).isGreaterThan(pico);
    }

    @Test
    void unaParadaSaturadaHaceEsperarMas() {
        assertThat(ModeloViaje.minutosEspera(150)).isGreaterThan(ModeloViaje.minutosEspera(50));
    }
}
