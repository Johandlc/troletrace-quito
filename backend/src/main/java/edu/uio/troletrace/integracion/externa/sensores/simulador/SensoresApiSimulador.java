package edu.uio.troletrace.integracion.externa.sensores.simulador;

import edu.uio.troletrace.integracion.externa.sensores.dto.ConteoSensorDto;
import edu.uio.troletrace.integracion.externa.sensores.dto.RespuestaSensoresDto;
import edu.uio.troletrace.parada.model.Parada;
import edu.uio.troletrace.parada.repository.ParadaRepository;
import edu.uio.troletrace.shared.util.Aleatorio;
import edu.uio.troletrace.simulacion.rules.ModeloDemanda;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * TERCERO SIMULADO: API REST de sensores de conteo en las paradas ("Contadores Andinos", ficticio).
 *
 * No existe una API pública con el conteo de personas en las paradas del Trolebús, así que, igual que el
 * laboratorio SOAP simulado de EcoTrace, este controlador hace de proveedor externo en dev/test:
 *   GET /simulador/sensores/v1/conteos?linea=trolebus
 * Sólo se registra con troletrace.externa.sensores.simulador=true. En producción SENSORES_API_URL apunta
 * al proveedor real y el resto del flujo (cliente → validación → PostgreSQL) no cambia.
 * Incluye a propósito una lectura de una parada inexistente para mostrar cómo se rechaza.
 */
@RestController
@RequestMapping("/simulador/sensores/v1")
@ConditionalOnProperty(name = "troletrace.externa.sensores.simulador", havingValue = "true")
public class SensoresApiSimulador {

    private static final ZoneId QUITO = ZoneId.of("America/Guayaquil");

    private final ParadaRepository paradas;

    public SensoresApiSimulador(ParadaRepository paradas) {
        this.paradas = paradas;
    }

    @GetMapping("/conteos")
    public RespuestaSensoresDto conteos(@RequestParam(defaultValue = "trolebus") String linea) {
        ZonedDateTime ahora = ZonedDateTime.now(QUITO).withSecond(0).withNano(0);
        int minuto = ahora.getHour() * 60 + ahora.getMinute();
        Aleatorio rnd = new Aleatorio(ahora.toEpochSecond() / 60);
        List<ConteoSensorDto> lecturas = new ArrayList<>();
        for (Parada p : paradas.findByActivaTrueOrderByOrdenAsc()) {
            int espera = ModeloDemanda.personas(p.getCapacidad(), p.getSector(), p.getTipo(), minuto, 1.0, rnd.normal());
            String sentido = "SN".equals(ModeloDemanda.sentido(p.getSector(), minuto, rnd.siguiente())) ? "northbound" : "southbound";
            lecturas.add(new ConteoSensorDto("CNT-" + p.getCodigo(), p.getCodigo(), ahora.toOffsetDateTime().toString(), espera,
                    (int) Math.round(espera * 0.7), (int) Math.round(espera * 0.5), sentido));
        }
        lecturas.add(new ConteoSensorDto("CNT-TR-99", "TR-99", ahora.toOffsetDateTime().toString(), 40, 20, 10, "northbound"));
        return new RespuestaSensoresDto("Contadores Andinos S.A. (simulado)", ahora.toOffsetDateTime().toString(), lecturas);
    }
}
