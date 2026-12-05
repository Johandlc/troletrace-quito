package edu.uio.troletrace.shared;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import edu.uio.troletrace.shared.util.Aleatorio;
import org.junit.jupiter.api.Test;

/** El generador debe dar exactamente los mismos números que mulberry32 de frontend/src/lib/modelo.js. */
class AleatorioTest {

    @Test
    void coincideConLaVersionJavaScript() {
        Aleatorio r = new Aleatorio(42);
        assertThat(r.siguiente()).isCloseTo(0.6011037519201636, within(1e-15));
        assertThat(r.siguiente()).isCloseTo(0.44829055899754167, within(1e-15));
        assertThat(r.siguiente()).isCloseTo(0.8524657934904099, within(1e-15));
    }
}
