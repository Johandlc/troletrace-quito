// Trolebús articulado como los Yutong eléctricos que el Trolebús de Quito estrena desde 2025:
// 18,24 m de largo, dos cuerpos unidos por un fuelle, puertas al lado izquierdo (andenes centrales),
// dos troles (pértigas) hacia la catenaria y la librea azul y roja de la bandera de Quito.
// Se modela en metros (+Z hacia adelante) y se escala a la escena (1 unidad = 100 m) exagerado ×ESCALA
// para que se distinga desde lejos.
import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

export const ESCALA = 8 // exageración visual
export const M = ESCALA / 100 // metros → unidades de escena
export const LARGO_FRENTE = 11.0 // m, cuerpo delantero
export const LARGO_FUELLE = 0.64
export const LARGO_ATRAS = 6.6
export const ALTO = 3.3
export const ALTURA_CATENARIA = 5.9 // m sobre la calzada

// Geometrías y materiales compartidos por toda la flota (un solo juego en memoria).
const caja = new THREE.BoxGeometry(1, 1, 1)
const cilindro = new THREE.CylinderGeometry(1, 1, 1, 14)
const material = {
  blanco: new THREE.MeshStandardMaterial({ color: '#F4F6FA', roughness: 0.35, metalness: 0.15 }),
  azul: new THREE.MeshStandardMaterial({ color: '#00205B', roughness: 0.4, metalness: 0.2 }),
  rojo: new THREE.MeshStandardMaterial({ color: '#E4002B', roughness: 0.4, metalness: 0.15 }),
  vidrio: new THREE.MeshStandardMaterial({ color: '#16233A', roughness: 0.08, metalness: 0.6, emissive: new THREE.Color('#FFE2A8'), emissiveIntensity: 0 }),
  gris: new THREE.MeshStandardMaterial({ color: '#3B4250', roughness: 0.8 }),
  techo: new THREE.MeshStandardMaterial({ color: '#D9DEE6', roughness: 0.6, metalness: 0.2 }),
  llanta: new THREE.MeshStandardMaterial({ color: '#15171C', roughness: 0.9 }),
  pertiga: new THREE.MeshStandardMaterial({ color: '#1E222A', roughness: 0.5, metalness: 0.6 }),
  letrero: new THREE.MeshBasicMaterial({ color: '#FFB020', toneMapped: false }),
  faro: new THREE.MeshBasicMaterial({ color: '#FFFFFF', toneMapped: false }),
  stop: new THREE.MeshBasicMaterial({ color: '#FF2A2A', toneMapped: false }),
}
/** Prende las ventanas por la noche (todos los trolebuses comparten el material). */
export function luzInterior(noche) { material.vidrio.emissiveIntensity = noche * 0.85 }

function Pieza({ m, s, p, r }) {
  return <mesh geometry={caja} material={material[m]} scale={s} position={p} rotation={r} castShadow={m !== 'vidrio'} />
}
function Rueda({ p }) {
  return <mesh geometry={cilindro} material={material.llanta} scale={[0.5, 0.32, 0.5]} position={p} rotation={[0, 0, Math.PI / 2]} />
}

/** Un cuerpo del articulado. `frente` agrega parabrisas, letrero y faros; `atras`, troles y luces traseras. */
function Cuerpo({ largo, frente, atras }) {
  const L = largo; const z0 = L / 2
  const puertas = frente ? [3.2, -1.6] : [0.4]
  return (
    <group>
      {/* carrocería: blanco arriba, azul abajo, franja roja */}
      <Pieza m="blanco" s={[2.55, 2.75, L]} p={[0, 1.78, 0]} />
      <Pieza m="azul" s={[2.57, 1.05, L + 0.02]} p={[0, 0.88, 0]} />
      <Pieza m="rojo" s={[2.575, 0.16, L + 0.03]} p={[0, 1.47, 0]} />
      {/* banda de ventanas a ambos lados */}
      <Pieza m="vidrio" s={[2.6, 1.15, L - (frente ? 1.6 : 0.6)]} p={[0, 2.3, frente ? -0.5 : 0]} />
      {/* puertas al lado izquierdo (x negativo), a la altura de los andenes */}
      {puertas.map((z) => <Pieza key={z} m="vidrio" s={[0.04, 2.3, 1.25]} p={[-1.3, 1.6, z]} />)}
      {/* techo con equipos (baterías y convertidores) */}
      <Pieza m="techo" s={[2.1, 0.32, L * 0.55]} p={[0, 3.32, frente ? -0.6 : 0.4]} />
      {/* ruedas */}
      {(frente ? [z0 - 2.4, -z0 + 2.6] : [-z0 + 1.6]).map((z) => (
        <group key={z}><Rueda p={[1.2, 0.5, z]} /><Rueda p={[-1.2, 0.5, z]} /></group>
      ))}
      {frente && (
        <group position={[0, 0, z0]}>
          <Pieza m="vidrio" s={[2.35, 1.75, 0.06]} p={[0, 2.05, 0.01]} />
          <Pieza m="letrero" s={[1.9, 0.26, 0.05]} p={[0, 3.0, 0.03]} />
          <Pieza m="azul" s={[2.55, 0.5, 0.08]} p={[0, 0.55, 0.0]} />
          <Pieza m="faro" s={[0.38, 0.14, 0.05]} p={[0.92, 0.82, 0.04]} />
          <Pieza m="faro" s={[0.38, 0.14, 0.05]} p={[-0.92, 0.82, 0.04]} />
        </group>
      )}
      {atras && (
        <>
          <group position={[0, 0, -z0]}>
            <Pieza m="vidrio" s={[2.0, 0.9, 0.06]} p={[0, 2.3, -0.01]} />
            <Pieza m="stop" s={[0.25, 0.4, 0.05]} p={[1.05, 1.0, -0.03]} />
            <Pieza m="stop" s={[0.25, 0.4, 0.05]} p={[-1.05, 1.0, -0.03]} />
          </group>
          {/* dos pértigas inclinadas hacia atrás que tocan la catenaria */}
          {[-0.32, 0.32].map((x) => (
            <mesh key={x} geometry={cilindro} material={material.pertiga} scale={[0.045, 6.2, 0.045]}
              position={[x, 3.4 + Math.sin(0.4) * 3.1, 1.6 - Math.cos(0.4) * 3.1]} rotation={[-(Math.PI / 2 - 0.4), 0, 0]} />
          ))}
          <Pieza m="gris" s={[1.0, 0.25, 0.8]} p={[0, 3.5, 1.6]} />
        </>
      )}
    </group>
  )
}

/**
 * Trolebús articulado. Se coloca con `colocar(curva, u, yExtra)`: u es la posición (0…1) del frente
 * sobre la curva; cada cuerpo se orienta con su propio tramo, así el articulado "dobla" en las curvas.
 */
export const Trolebus = forwardRef(function Trolebus({ resaltado = false }, ref) {
  const frente = useRef(); const atras = useRef(); const fuelle = useRef(); const halo = useRef()
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3() }), [])
  useImperativeHandle(ref, () => ({
    colocar(curva, u, largoCurva, yExtra = 0) {
      const du = (m) => (m * M) / largoCurva
      const u1 = u; const u2 = Math.max(0, u - du(LARGO_FRENTE)); const u3 = Math.max(0, u2 - du(LARGO_FUELLE)); const u4 = Math.max(0, u3 - du(LARGO_ATRAS))
      curva.getPointAt(u1, tmp.a); curva.getPointAt(u2, tmp.b); curva.getPointAt(u3, tmp.c); curva.getPointAt(u4, tmp.d)
      ubicar(frente.current, tmp.a, tmp.b, yExtra)
      ubicar(atras.current, tmp.c, tmp.d, yExtra)
      ubicar(fuelle.current, tmp.b, tmp.c, yExtra)
      if (halo.current) { halo.current.position.set((tmp.a.x + tmp.d.x) / 2, (tmp.a.y + tmp.d.y) / 2 + yExtra + 0.01, (tmp.a.z + tmp.d.z) / 2) }
    },
    get posicion() { return frente.current?.position },
    get direccion() { return frente.current ? new THREE.Vector3(0, 0, 1).applyQuaternion(frente.current.quaternion) : null },
  }), [tmp])
  useFrame(({ clock }) => {
    if (halo.current) halo.current.material.opacity = 0.35 + Math.sin(clock.elapsedTime * 3) * 0.15
  })
  return (
    <group>
      <group ref={frente} scale={M}><Cuerpo largo={LARGO_FRENTE} frente /></group>
      <group ref={fuelle} scale={M}><Pieza m="gris" s={[2.4, 2.7, LARGO_FUELLE + 0.2]} p={[0, 1.75, 0]} /></group>
      <group ref={atras} scale={M}><Cuerpo largo={LARGO_ATRAS} atras /></group>
      {resaltado && (
        <mesh ref={halo} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.62, 0.74, 48]} />
          <meshBasicMaterial color="#E7CD54" transparent opacity={0.4} depthWrite={false} toneMapped={false} />
        </mesh>
      )}
    </group>
  )
})

const _arriba = new THREE.Vector3(0, 1, 0)
function ubicar(obj, adelante, atras, yExtra) {
  if (!obj) return
  obj.position.set((adelante.x + atras.x) / 2, (adelante.y + atras.y) / 2 + yExtra, (adelante.z + atras.z) / 2)
  obj.up.copy(_arriba)
  obj.lookAt(adelante.x, obj.position.y + (adelante.y - atras.y) / 2, adelante.z)
}
