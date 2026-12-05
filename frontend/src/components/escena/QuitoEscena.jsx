// Quito en 3D con three.js (React Three Fiber + drei + postprocessing).
//  · Terreno real: modelo digital de elevación (AWS Terrain Tiles) con el Pichincha, el Panecillo y la quebrada del Machángara.
//  · Suelo: calles, parques, ríos y edificios de OpenStreetMap dibujados como textura, con sombreado del relieve.
//  · Edificios: huellas reales de OSM a lo largo del corredor, extruidas según pisos o zona de la ciudad.
//  · Corredor: geometría real de los circuitos del Trolebús (OSM), en sus dos sentidos, con pulsos de luz animados.
//  · Paradas: columnas cuya altura es la gente que espera; trolebuses recorriendo la ruta; luz del sol según la hora.
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Html, OrbitControls } from '@react-three/drei'
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing'
import * as THREE from 'three'
import geometria from '../../../../database/datos/paradas-trolebus.json'
import { ANCHO, ALTO, HITOS, cargarAlturas, densificar, proyectar } from '@/lib/geo3d'
import { Trolebus, luzInterior, M as M_TROLE, ALTURA_CATENARIA } from './Trolebus'
import { prepararSentido, crearUnidades, avanzar, seguimiento } from './flota'
import { colorPct } from '@/lib/colores'

// ---------------------------------------------------------------- datos compartidos (se cargan una vez)
let promesaAlturas = null
const usarAlturas = () => {
  const [a, setA] = useState(null)
  useEffect(() => {
    promesaAlturas ??= cargarAlturas()
    promesaAlturas.then(setA)
  }, [])
  return a
}

/** Ciclo del día: color del cielo, intensidad del sol y "nocturnidad" (0 día … 1 noche) para un minuto del día. */
export function luzDelDia(minuto) {
  const h = minuto / 60
  const sol = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI)) // 0 en 6:00 y 18:00, 1 a mediodía
  const noche = h < 5.5 || h > 19 ? 1 : h < 6.5 ? 1 - (h - 5.5) : h > 18 ? h - 18 : 0
  const cieloDia = new THREE.Color('#CFE0F5'); const cieloAtardecer = new THREE.Color('#F3C9A8'); const cieloNoche = new THREE.Color('#0B1631')
  const tibio = Math.max(0, 1 - Math.abs(h - 18.2) / 1.2) + Math.max(0, 1 - Math.abs(h - 6.2) / 0.9)
  const cielo = cieloDia.clone().lerp(cieloAtardecer, Math.min(1, tibio * 0.8)).lerp(cieloNoche, Math.min(1, noche))
  const azimut = ((h - 6) / 12) * Math.PI // el sol cruza de este a oeste (Quito está en la línea ecuatorial)
  return { sol, noche: Math.min(1, noche), cielo, dirSol: new THREE.Vector3(Math.cos(azimut) * 80, 20 + sol * 120, -25) }
}

// ---------------------------------------------------------------- terreno
function Terreno({ alturas, noche }) {
  const mapa = useLoader(THREE.TextureLoader, '/quito/mapa.jpg')
  const material = useRef()
  const geo = useMemo(() => {
    const SX = 350; const SZ = 374
    const g = new THREE.PlaneGeometry(ANCHO, ALTO, SX, SZ)
    g.rotateX(-Math.PI / 2)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setY(i, alturas.alturaEn(p.getX(i), p.getZ(i)))
    g.computeVertexNormals()
    return g
  }, [alturas])
  useEffect(() => {
    mapa.colorSpace = THREE.SRGBColorSpace
    mapa.anisotropy = 8
    mapa.needsUpdate = true
  }, [mapa])
  useFrame(() => {
    if (!material.current) return
    // de noche el suelo se oscurece y las calles (zonas claras del mapa) brillan levemente
    material.current.color.setScalar(1 - noche.current * 0.72)
    material.current.emissiveIntensity = noche.current * 0.22
  })
  return (
    <mesh geometry={geo} receiveShadow>
      <meshStandardMaterial ref={material} map={mapa} emissiveMap={mapa} emissive="#FFB874" emissiveIntensity={0} roughness={1} metalness={0} />
    </mesh>
  )
}

// ---------------------------------------------------------------- edificios reales (instanciados)
function Edificios({ alturas, noche }) {
  const ref = useRef()
  const [datos, setDatos] = useState(null)
  useEffect(() => {
    fetch('/quito/edificios.bin').then((r) => r.arrayBuffer()).then((b) => setDatos(new Int16Array(b))).catch(() => setDatos(new Int16Array(0)))
  }, [])
  const n = datos ? datos.length / 6 : 0
  const material = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, emissive: new THREE.Color('#FFC977'), emissiveIntensity: 0 }), [])
  useEffect(() => {
    if (!ref.current || !datos) return
    const m = new THREE.Matrix4(); const q = new THREE.Quaternion(); const e = new THREE.Euler(); const c = new THREE.Color()
    const paleta = ['#F4F1EA', '#E9E6DF', '#DCE3EE', '#EFE9E1', '#E4E7EC', '#F7F5F0']
    for (let i = 0; i < n; i++) {
      const x = datos[i * 6] / 100; const z = datos[i * 6 + 1] / 100
      const w = datos[i * 6 + 2] / 1000; const d = datos[i * 6 + 3] / 1000
      const ang = datos[i * 6 + 4] / 10000; const h = Math.max(0.03, (datos[i * 6 + 5] / 1000) * 1.35)
      e.set(0, ang, 0); q.setFromEuler(e)
      m.compose(new THREE.Vector3(x, alturas.alturaEn(x, z) + h / 2 - 0.02, z), q, new THREE.Vector3(Math.max(0.04, w), h, Math.max(0.04, d)))
      ref.current.setMatrixAt(i, m)
      c.set(paleta[(i * 7919) % paleta.length])
      ref.current.setColorAt(i, c)
    }
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    ref.current.computeBoundingSphere()
  }, [datos, n, alturas])
  useFrame(() => { material.emissiveIntensity = noche.current * 0.55 })
  if (!n) return null
  return (
    <instancedMesh ref={ref} args={[undefined, material, n]} castShadow receiveShadow frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
    </instancedMesh>
  )
}

// ---------------------------------------------------------------- corredor con pulsos de luz
const vertexPulso = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`
const fragmentPulso = `
uniform float uTiempo; uniform vec3 uColor; uniform float uSentido; uniform float uNoche; varying vec2 vUv;
void main(){
  float x = uSentido > 0.0 ? vUv.x : 1.0 - vUv.x;
  float p = fract(x * 46.0 - uTiempo * 0.55);
  float pulso = smoothstep(0.0, 0.08, p) * (1.0 - smoothstep(0.08, 0.32, p));
  vec3 col = uColor * (0.75 + 0.35 * uNoche) + vec3(1.0, 0.93, 0.7) * pulso * (0.9 + 1.6 * uNoche);
  gl_FragColor = vec4(col, 1.0);
}`

function LineaTrole({ puntos, color, sentido, radio = 0.16, bajar = 0, noche, onCurva }) {
  const curva = useMemo(() => new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), [puntos])
  const geo = useMemo(() => new THREE.TubeGeometry(curva, Math.min(3000, puntos.length * 2), radio, 8, false), [curva, puntos.length, radio])
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: vertexPulso, fragmentShader: fragmentPulso, uniforms: { uTiempo: { value: 0 }, uColor: { value: new THREE.Color(color) }, uSentido: { value: sentido }, uNoche: { value: 0 } }, toneMapped: false }), [color, sentido])
  useEffect(() => { onCurva?.(curva) }, [curva, onCurva])
  useFrame((_, dt) => { mat.uniforms.uTiempo.value += dt; mat.uniforms.uNoche.value = noche.current })
  return <mesh geometry={geo} material={mat} position-y={bajar} />
}

// ---------------------------------------------------------------- flota de trolebuses articulados
// De cerca (siguiendo un trole) el carril baja casi al suelo y se adelgaza; de lejos flota y es grueso para verse.
export const CARRIL = { lejos: { radio: 0.16, bajar: 0, y: 0.13 }, cerca: { radio: 0.055, bajar: -0.2, y: -0.16 } }

/** Ruta por delante del trole seguido: brilla desde su posición hasta el final y "fluye" hacia el destino. */
const fragmentRuta = `
uniform float uTiempo; uniform float uDesde; uniform vec3 uColor; varying vec2 vUv;
void main(){
  float x = vUv.x;
  if (x < uDesde) discard;
  float lejos = clamp((x - uDesde) * 2.2, 0.0, 1.0);
  float flecha = fract(x * 160.0 - uTiempo * 1.4);
  float pulso = smoothstep(0.0, 0.25, flecha) * (1.0 - smoothstep(0.25, 0.6, flecha));
  vec3 col = mix(vec3(1.0, 0.95, 0.75), uColor, lejos) * (1.2 + pulso * 1.6);
  gl_FragColor = vec4(col, (0.9 - lejos * 0.45) * (0.55 + pulso * 0.45));
}`
function RutaAdelante({ curva, desde, carril }) {
  const geo = useMemo(() => new THREE.TubeGeometry(curva, 2400, carril.radio + 0.035, 10, false), [curva, carril])
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: vertexPulso, fragmentShader: fragmentRuta, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uTiempo: { value: 0 }, uDesde: { value: 0 }, uColor: { value: new THREE.Color('#E7CD54') } } }), [])
  useFrame((_, dt) => { mat.uniforms.uTiempo.value += dt; mat.uniforms.uDesde.value = desde.current })
  return <mesh geometry={geo} material={mat} renderOrder={5} position-y={carril.bajar} />
}

/** Catenaria: los dos cables de contacto sobre cada sentido, a la altura de los troles. */
function Catenaria({ curva, carril }) {
  const geo = useMemo(() => {
    const pts = curva.getSpacedPoints(1800); const pos = []
    const h = carril.y + ALTURA_CATENARIA * M_TROLE
    for (const lado of [-0.026, 0.026]) {
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]; const b = pts[i + 1]
        const tx = b.x - a.x; const tz = b.z - a.z; const l = Math.hypot(tx, tz) || 1
        const nx = -tz / l * lado; const nz = tx / l * lado
        pos.push(a.x + nx, a.y + h, a.z + nz, b.x + nx, b.y + h, b.z + nz)
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return g
  }, [curva, carril])
  return <lineSegments geometry={geo}><lineBasicMaterial color="#2A2F38" transparent opacity={0.75} /></lineSegments>
}

/** Etiquetas flotantes de las próximas paradas del trole seguido, con su hora estimada de llegada. */
function Proximas({ alturas, lista }) {
  return lista.slice(0, 3).map((p, i) => (
    <Html key={p.id} position={[p.x, alturas.alturaEn(p.x, p.z) + 0.7, p.z]} center zIndexRange={[4, 0]} className="pointer-events-none select-none">
      <div className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[13px] font-bold shadow-lg ${i === 0 ? 'bg-quito-oro text-quito-azul' : 'bg-white/95 text-quito-azul'}`}>
        {p.nombre}<span className="ml-2 font-semibold opacity-75">{p.enParada ? 'en la parada' : p.minutos < 1 ? 'llegando' : `${Math.round(p.minutos)} min`}</span>
      </div>
    </Html>
  ))
}

/**
 * Flota: 9 trolebuses por sentido que se mueven con aceleración, frenado y paradas.
 * `ritmo` acelera el tiempo (1 = tiempo real). Con `seguir` uno de ellos se resalta, se dibuja su
 * ruta por delante y se informa su posición en vivo con `onSeguimiento`.
 */
function Flota({ curvas, estado, alturas, ritmo, seguir, onSeguimiento, pose, noche, carril }) {
  const sentidos = useMemo(() => ({
    norte: prepararSentido(curvas.norte, estado.paradas, proyectar),
    sur: prepararSentido(curvas.sur, estado.paradas, proyectar),
  }), [curvas, estado.paradas])
  const unidades = useMemo(() => ({ norte: crearUnidades(sentidos.norte, 9, 'N', 1), sur: crearUnidades(sentidos.sur, 9, 'S', 10) }), [sentidos])
  const refs = useRef({})
  const estadoPorId = useMemo(() => new Map(estado.paradas.map((p) => [p.paradaId, p])), [estado.paradas])
  const desde = useRef(0)
  const ultimoAviso = useRef(0)
  const [proximas, setProximas] = useState([])
  const seguido = seguir ? unidades[seguir.sentido].find((u) => u.codigo === seguir.codigo) : null

  useFrame(({ clock }, dtReal) => {
    const dt = Math.min(dtReal, 0.1) * ritmo
    luzInterior(noche.current)
    for (const k of ['norte', 'sur']) {
      const sen = sentidos[k]
      for (const u of unidades[k]) {
        // pasos de 0,5 s como máximo para que el frenado sea estable aun con el tiempo acelerado
        let resto = dt
        while (resto > 0) { const paso = Math.min(0.5, resto); avanzar(u, sen, paso); resto -= paso }
        refs.current[u.codigo]?.colocar(sen.curva, Math.min(0.9999, u.s / sen.largo), sen.largoU, carril.y)
      }
    }
    if (seguido) {
      const sen = sentidos[seguir.sentido]
      desde.current = seguido.s / sen.largo
      const r = refs.current[seguido.codigo]
      if (r?.posicion && pose) { pose.current.pos.copy(r.posicion); pose.current.dir.copy(r.direccion); pose.current.activo = true }
      if (clock.elapsedTime - ultimoAviso.current > 0.25) {
        ultimoAviso.current = clock.elapsedTime
        const info = seguimiento(seguido, sen, estadoPorId)
        info.sentido = seguir.sentido
        if (r?.posicion) { info.x = r.posicion.x; info.z = r.posicion.z }
        info.unidades = unidades[seguir.sentido].map((u) => u.codigo)
        onSeguimiento?.(info)
        setProximas((prev) => (prev[0]?.id === info.llegadas[0]?.id && Math.round(prev[0]?.minutos) === Math.round(info.llegadas[0]?.minutos) ? prev : info.llegadas))
      }
    } else if (pose) pose.current.activo = false
  })

  // si no hay unidad elegida en el sentido pedido, se sigue la que acaba de salir de la cabecera
  useEffect(() => {
    if (!seguir || seguido) return
    const lista = [...unidades[seguir.sentido]].sort((a, b) => a.s - b.s)
    const elegida = lista.find((u) => u.s / sentidos[seguir.sentido].largo > 0.03) ?? lista[0]
    onSeguimiento?.({ elegir: elegida.codigo, sentido: seguir.sentido })
  }, [seguir, seguido, unidades, sentidos, onSeguimiento])

  return (
    <>
      <Catenaria curva={curvas.norte} carril={carril} />
      <Catenaria curva={curvas.sur} carril={carril} />
      {['norte', 'sur'].map((k) => unidades[k].map((u) => (
        <Trolebus key={u.codigo} ref={(r) => { refs.current[u.codigo] = r }} resaltado={seguido?.codigo === u.codigo} />
      )))}
      {seguido && <RutaAdelante curva={curvas[seguir.sentido]} desde={desde} carril={carril} />}
      {seguido && <Proximas alturas={alturas} lista={proximas} />}
    </>
  )
}

// ---------------------------------------------------------------- paradas: columnas de personas
function Parada({ p, alturas, seleccionada, onSeleccion, mostrarEtiqueta, compacta }) {
  const [x, z] = proyectar(p.latitud, p.longitud)
  const y = alturas.alturaEn(x, z)
  const col = useRef(); const anillo = useRef()
  const [hover, setHover] = useState(false)
  const altura = compacta ? Math.max(0.05, p.personas / 220) : Math.max(0.15, p.personas / 55)
  const color = colorPct(p.ocupacionPct)
  const grande = p.tipo !== 'PARADA'
  useFrame(({ clock }) => {
    if (col.current) {
      col.current.scale.y = THREE.MathUtils.lerp(col.current.scale.y, altura, 0.08)
      col.current.position.y = y + col.current.scale.y / 2
    }
    if (anillo.current) {
      const s = 1 + ((clock.elapsedTime * (p.ocupacionPct >= 100 ? 1.6 : 0.8)) % 1) * (p.ocupacionPct >= 100 ? 2.2 : 1.2)
      anillo.current.scale.setScalar(s * (compacta ? 0.28 : 1))
      anillo.current.material.opacity = 0.65 * (1 - (s - 1) / 2.2)
    }
  })
  return (
    <group>
      <mesh ref={col} position={[x, y, z]} scale={[1, 0.01, 1]} castShadow
        onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = '' }}
        onClick={(e) => { e.stopPropagation(); onSeleccion?.(p) }}>
        <cylinderGeometry args={compacta ? [0.12, 0.12, 1, 16] : [grande ? 0.62 : 0.4, grande ? 0.62 : 0.4, 1, 24]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={seleccionada || hover ? 0.9 : 0.35} roughness={0.35} toneMapped={false} />
      </mesh>
      <mesh ref={anillo} position={[x, y + 0.06, z]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.75, 0.95, 40]} />
        <meshBasicMaterial color={color} transparent opacity={0.6} toneMapped={false} depthWrite={false} />
      </mesh>
      {(mostrarEtiqueta || hover || seleccionada) && (
        <Html position={[x, y + altura + 0.9, z]} center distanceFactor={95} zIndexRange={[20, 0]} className="pointer-events-none select-none">
          <div className={`whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold shadow-lg ${seleccionada ? 'bg-quito-oro text-quito-azul' : 'bg-quito-azul/90 text-white'}`}>
            {p.nombre}{(hover || seleccionada) && <span className="ml-1.5 font-semibold opacity-80">{p.personas} · {p.ocupacionPct}%</span>}
          </div>
        </Html>
      )}
    </group>
  )
}

// ---------------------------------------------------------------- hitos de la ciudad
function Hito({ h, alturas }) {
  const [x, z] = proyectar(h.lat, h.lon)
  const y = alturas.alturaEn(x, z)
  return (
    <group position={[x, y, z]}>
      {h.tipo === 'virgen' && (
        <group scale={1.4}>
          <mesh position={[0, 0.35, 0]}><cylinderGeometry args={[0.35, 0.5, 0.7, 8]} /><meshStandardMaterial color="#EDEBE6" /></mesh>
          <mesh position={[0, 1.05, 0]}><coneGeometry args={[0.28, 0.9, 10]} /><meshStandardMaterial color="#F6F4EF" roughness={0.4} /></mesh>
          <mesh position={[0, 1.6, 0]}><sphereGeometry args={[0.13, 12, 12]} /><meshStandardMaterial color="#F6F4EF" /></mesh>
          <mesh position={[-0.33, 1.3, 0]} rotation-z={0.6}><boxGeometry args={[0.5, 0.05, 0.28]} /><meshStandardMaterial color="#F6F4EF" /></mesh>
          <mesh position={[0.33, 1.3, 0]} rotation-z={-0.6}><boxGeometry args={[0.5, 0.05, 0.28]} /><meshStandardMaterial color="#F6F4EF" /></mesh>
        </group>
      )}
      {h.tipo === 'basilica' && (
        <group>
          <mesh position={[0, 0.45, 0.4]}><boxGeometry args={[0.7, 0.9, 1.6]} /><meshStandardMaterial color="#B9AEA0" /></mesh>
          {[-0.22, 0.22].map((dx) => (
            <group key={dx} position={[dx, 0, -0.5]}>
              <mesh position={[0, 1.0, 0]}><boxGeometry args={[0.24, 2, 0.24]} /><meshStandardMaterial color="#B3A797" /></mesh>
              <mesh position={[0, 2.25, 0]}><coneGeometry args={[0.17, 0.5, 4]} /><meshStandardMaterial color="#8C8175" /></mesh>
            </group>
          ))}
        </group>
      )}
      {h.tipo === 'estadio' && (
        <mesh position={[0, 0.25, 0]} rotation-x={-Math.PI / 2}><torusGeometry args={[1.1, 0.22, 8, 40]} /><meshStandardMaterial color="#DADDE4" /></mesh>
      )}
      <Html position={[0, h.tipo === 'basilica' ? 3 : h.tipo === 'virgen' ? 3 : 1.4, 0]} center distanceFactor={95} zIndexRange={[10, 0]} className="pointer-events-none select-none">
        <div className="whitespace-nowrap rounded-md bg-white/85 px-2 py-0.5 text-[12px] font-semibold text-tinta shadow">{h.nombre}</div>
      </Html>
    </group>
  )
}

// ---------------------------------------------------------------- cielo, luz y cámara
function Ambiente({ minuto, noche }) {
  const { scene } = useThree()
  const sol = useRef(); const hemi = useRef()
  const objetivo = useMemo(() => luzDelDia(minuto), [minuto])
  useFrame(() => {
    noche.current = THREE.MathUtils.lerp(noche.current, objetivo.noche, 0.06)
    if (!scene.background) scene.background = new THREE.Color()
    scene.background.lerp(objetivo.cielo, 0.06)
    if (scene.fog) scene.fog.color.copy(scene.background)
    if (sol.current) {
      sol.current.position.lerp(objetivo.dirSol, 0.06)
      sol.current.intensity = THREE.MathUtils.lerp(sol.current.intensity, 0.35 + objetivo.sol * 2.4, 0.06)
    }
    if (hemi.current) hemi.current.intensity = THREE.MathUtils.lerp(hemi.current.intensity, 0.9 + objetivo.sol * 0.7, 0.06)
  })
  return (
    <>
      <fog attach="fog" args={['#CFE0F5', 140, 420]} />
      <hemisphereLight ref={hemi} args={['#E8F0FF', '#4B5A3C', 0.8]} />
      <directionalLight ref={sol} castShadow position={[60, 120, -20]} intensity={1.8} shadow-mapSize={[4096, 4096]} shadow-bias={-0.0006} shadow-normalBias={0.12}
        shadow-camera-left={-120} shadow-camera-right={120} shadow-camera-top={120} shadow-camera-bottom={-120} shadow-camera-far={400} />
    </>
  )
}

/** Cámara: vuelo de entrada desde el Pichincha, vuelo a la parada elegida y seguimiento de un trolebús. */
function Camara({ alturas, foco, modo, pose, vistaSeguir, intro }) {
  const { camera, controls } = useThree()
  const fase = useRef(intro ? 0 : 1)
  const destinoPos = useRef(new THREE.Vector3(96, 128, 142))
  const destinoObj = useRef(new THREE.Vector3(-6, 0, 8))
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), obj: new THREE.Vector3(), lado: new THREE.Vector3() }), [])
  useEffect(() => {
    if (intro) { camera.position.set(-150, 140, -120); fase.current = 0 }
  }, [intro, camera])
  useEffect(() => {
    if (!foco) return
    const [x, z] = proyectar(foco.latitud, foco.longitud)
    const y = alturas.alturaEn(x, z)
    destinoObj.current.set(x, y, z)
    destinoPos.current.set(x + 14, y + 16, z + 20)
    fase.current = 0.5
  }, [foco, alturas])
  useEffect(() => {
    // al salir del seguimiento la cámara sube y vuelve a la vista de la ciudad
    if (modo !== 'seguir' && fase.current === 1) { destinoPos.current.set(96, 128, 142); destinoObj.current.set(-6, 0, 8); fase.current = 0.5 }
  }, [modo])
  useFrame((_, dt) => {
    if (!controls) return
    if (modo === 'seguir' && pose.current.activo) {
      const { pos, dir } = pose.current
      const k = 1 - Math.exp(-dt * 3.2) // suavizado independiente de los fps
      if (vistaSeguir === 'arriba') {
        tmp.pos.set(pos.x - dir.x * 7, pos.y + 16, pos.z - dir.z * 7)
        tmp.obj.set(pos.x + dir.x * 5, pos.y, pos.z + dir.z * 5)
      } else if (vistaSeguir === 'lado') {
        tmp.lado.set(-dir.z, 0, dir.x) // lado izquierdo: el de las puertas
        tmp.pos.set(pos.x - tmp.lado.x * 2.6 - dir.x * 0.4, pos.y + 0.6, pos.z - tmp.lado.z * 2.6 - dir.z * 0.4)
        tmp.obj.set(pos.x - dir.x * 0.3, pos.y + 0.15, pos.z - dir.z * 0.3)
      } else {
        tmp.pos.set(pos.x - dir.x * 4.4, pos.y + 1.7, pos.z - dir.z * 4.4)
        tmp.obj.set(pos.x + dir.x * 5, pos.y + 0.1, pos.z + dir.z * 5)
      }
      // nunca bajo el terreno
      tmp.pos.y = Math.max(tmp.pos.y, alturas.alturaEn(tmp.pos.x, tmp.pos.z) + 0.5)
      camera.position.lerp(tmp.pos, k)
      controls.target.lerp(tmp.obj, k * 1.3)
      controls.update()
      return
    }
    if (fase.current < 1) {
      const k = fase.current === 0 ? 0.018 : 0.06
      camera.position.lerp(destinoPos.current, k)
      controls.target.lerp(destinoObj.current, k * 1.4)
      controls.update()
      if (camera.position.distanceTo(destinoPos.current) < 0.6) fase.current = 1
    }
  })
  return null
}

function Contenido({ estado, minuto, seleccion, onSeleccion, modo, mostrarEdificios, intro, ritmo, seguir, vistaSeguir, onSeguimiento }) {
  const alturas = usarAlturas()
  const noche = useRef(luzDelDia(minuto).noche)
  const pose = useRef({ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), activo: false })
  const [curvaNorte, setCurvaNorte] = useState(null)
  const [curvaSur, setCurvaSur] = useState(null)
  const lineas = useMemo(() => (alturas ? {
    sur: densificar(geometria.lineaSur, alturas.alturaEn, 0.6, 0.3),
    norte: densificar(geometria.lineaNorte, alturas.alturaEn, 0.6, 0.3).map(([x, y, z]) => [x + 0.35, y, z + 0.1]),
  } : null), [alturas])
  const curvas = useMemo(() => (curvaNorte && curvaSur ? { norte: curvaNorte, sur: curvaSur } : null), [curvaNorte, curvaSur])
  const etiquetas = new Set(['TR-01', 'TR-08', 'TR-12', 'TR-16', 'TR-22', 'TR-28', 'TR-32', 'TR-35'])
  const siguiendo = modo === 'seguir' && seguir
  const carril = siguiendo ? CARRIL.cerca : CARRIL.lejos
  if (!alturas) return null
  return (
    <>
      <Ambiente minuto={minuto} noche={noche} />
      <Suspense fallback={null}><Terreno alturas={alturas} noche={noche} /></Suspense>
      {mostrarEdificios && <Edificios alturas={alturas} noche={noche} />}
      <LineaTrole puntos={lineas.sur} color="#E4002B" sentido={1} radio={carril.radio} bajar={carril.bajar} noche={noche} onCurva={setCurvaSur} />
      <LineaTrole puntos={lineas.norte} color="#2F5FB3" sentido={1} radio={carril.radio} bajar={carril.bajar} noche={noche} onCurva={setCurvaNorte} />
      {curvas && estado && <Flota curvas={curvas} estado={estado} alturas={alturas} ritmo={ritmo} seguir={siguiendo ? seguir : null} onSeguimiento={onSeguimiento} pose={pose} noche={noche} carril={carril} />}
      {estado?.paradas.map((p) => (
        <Parada key={p.paradaId} p={p} alturas={alturas} seleccionada={seleccion?.paradaId === p.paradaId} onSeleccion={onSeleccion} mostrarEtiqueta={!siguiendo && etiquetas.has(p.codigo)} compacta={!!siguiendo} />
      ))}
      {HITOS.map((h) => <Hito key={h.id} h={h} alturas={alturas} />)}
      <Camara alturas={alturas} foco={seleccion} modo={modo} pose={pose} vistaSeguir={vistaSeguir} intro={intro} />
    </>
  )
}

export function QuitoEscena({ estado, minuto, seleccion, onSeleccion, modo = 'ciudad', mostrarEdificios = true, intro = true, efectos = true, interactiva = true, ritmo = 12, seguir = null, vistaSeguir = 'detras', onSeguimiento }) {
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [96, 128, 142], fov: 42, near: 0.2, far: 900 }} gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => onSeleccion?.(null)}>
      <Contenido estado={estado} minuto={minuto} seleccion={seleccion} onSeleccion={onSeleccion} modo={modo} mostrarEdificios={mostrarEdificios} intro={intro} ritmo={ritmo} seguir={seguir} vistaSeguir={vistaSeguir} onSeguimiento={onSeguimiento} />
      <OrbitControls makeDefault enabled={interactiva && modo !== 'seguir'} enableDamping dampingFactor={0.08} maxPolarAngle={Math.PI / 2.15} minDistance={2} maxDistance={320} target={[-6, 0, 8]} />
      {efectos && (
        <EffectComposer multisampling={0}>
          <Bloom intensity={0.7} luminanceThreshold={0.72} luminanceSmoothing={0.2} mipmapBlur />
          <Vignette offset={0.28} darkness={0.42} />
        </EffectComposer>
      )}
    </Canvas>
  )
}
