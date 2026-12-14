// Pruebas del cliente SOAP (node --test): sobres bien armados y respuestas bien leídas.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { desplazar, leer, leerCsv, sobreEnviarLote } from '../src/soap.js'

test('el CSV se lee con su número de línea y el sobre lleva la credencial y los registros', () => {
  const filas = leerCsv('codigo_parada,fecha_hora,personas_espera,ingresos,salidas,sentido\nTR-01,2026-11-23T07:00:00,40,12,3,SN\n,2026-11-23T07:05:00,,,,\n')
  assert.equal(filas.length, 2)
  assert.equal(filas[1].linea, 3)
  const x = sobreEnviarLote({ sistema: 'S', clave: 'c<&>', archivo: 'a.csv', totalFilas: 2, numeroLote: 1, ultimo: true, filas })
  assert.match(x, /<t:Credencial><t:sistema>S<\/t:sistema><t:clave>c&lt;&amp;&gt;<\/t:clave>/)
  assert.match(x, /<t:registro linea="2"><t:codigoParada>TR-01/)
  assert.match(x, /<t:registro linea="3"><t:codigoParada><\/t:codigoParada>/) // vacío: lo rechaza el servidor con su línea
  assert.doesNotMatch(x, /<t:idCarga>/)
})

test('lee totales, filas con problema y Faults', () => {
  const ok = leer('<soap:Body><EnviarLoteResponse><idCarga>7</idCarga><insertados>3</insertados><rechazo><linea>9</linea><codigo>FORMATO_FECHA</codigo><mensaje>mal &amp; peor</mensaje></rechazo></EnviarLoteResponse></soap:Body>')
  assert.equal(ok.valor('idCarga'), '7')
  assert.deepEqual(ok.filas[0], { tipo: 'rechazo', linea: 9, codigo: 'FORMATO_FECHA', mensaje: 'mal & peor' })
  const f = leer('<soap:Fault><faultcode>soap:Client</faultcode><faultstring xml:lang="es">Falta la credencial</faultstring><detail><ErrorTrolebus><codigo>CREDENCIAL_FALTANTE</codigo></ErrorTrolebus></detail></soap:Fault>')
  assert.deepEqual(f.fault, { codigo: 'CREDENCIAL_FALTANTE', mensaje: 'Falta la credencial' })
})

test('desplazar mueve las fechas válidas y deja las malas como están', () => {
  const [a, b] = desplazar([{ linea: 2, campos: ['TR-01', '2026-11-23T07:00:00', '1'] }, { linea: 3, campos: ['TR-01', 'ayer', '1'] }], -7)
  assert.equal(a.campos[1], '2026-11-16T07:00:00')
  assert.equal(b.campos[1], 'ayer')
})
