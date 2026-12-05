// Bienvenida de tres pasos la primera vez que una cuenta entra en este navegador.
import { useState } from 'react'
import { Modal } from '@mantine/core'
import { AnimatePresence, motion } from 'motion/react'
import { Navigation, Activity, Video, Search, ShieldCheck, Hand } from 'lucide-react'
import { Button } from '@/components/ui/button'

const PASOS = {
  USUARIO: [
    { icon: Navigation, titulo: 'Dinos dónde estás', texto: 'En “¿A qué parada voy?” elige tu parada o usa tu ubicación. Te decimos a cuál ir para viajar más cómodo y cuánto tardas.' },
    { icon: Activity, titulo: 'Mira cómo está el corredor', texto: 'En “Flujo de personas” ves a qué horas se llena el Trolebús, y en “Corredor en 3D” puedes seguir un trole en vivo.' },
    { icon: Search, titulo: 'Busca y guarda tus paradas', texto: 'Pulsa el buscador (o Ctrl+K) y marca con ★ las paradas que usas. Aparecerán en el Inicio con su estado actual.' },
  ],
  ADMIN: [
    { icon: ShieldCheck, titulo: 'Tienes acceso completo', texto: 'Además de lo que ve un pasajero, gestionas alertas, simulación, integraciones REST y SOAP, tablas y usuarios.' },
    { icon: Hand, titulo: 'Registra conteos reales', texto: 'En “Conteo en campo” cuentas personas en una parada con un toque, y en Tablas › Afluencia puedes importar un CSV.' },
    { icon: Search, titulo: 'Encuentra todo rápido', texto: 'El buscador (Ctrl+K) te lleva a cualquier parada para planificar o verla en 3D.' },
  ],
}

export function Bienvenida({ abierto, rol, nombre, onCerrar }) {
  const [paso, setPaso] = useState(0)
  const pasos = PASOS[rol] ?? PASOS.USUARIO
  const p = pasos[paso]
  const ultimo = paso === pasos.length - 1
  return (
    <Modal opened={abierto} onClose={onCerrar} withCloseButton={false} centered radius="lg" size="md" padding={0} overlayProps={{ backgroundOpacity: 0.5, blur: 3 }}>
      <div className="bg-quito-azul px-6 pb-5 pt-6 text-white">
        <p className="text-sm text-white/70">Hola{nombre ? `, ${nombre.split(' ')[0]}` : ''}</p>
        <h2 className="display text-2xl font-extrabold">Así sacas provecho de TroleTrace</h2>
        <div className="mt-4 flex gap-1.5" aria-hidden>{pasos.map((_, i) => <span key={i} className={`h-1 flex-1 rounded-full ${i <= paso ? 'bg-quito-oro' : 'bg-white/20'}`} />)}</div>
      </div>
      <div className="min-h-[170px] px-6 py-6">
        <AnimatePresence mode="wait">
          <motion.div key={paso} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }} className="flex gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-cielo text-quito-azul"><p.icon className="size-6" /></span>
            <div><h3 className="text-lg font-bold text-tinta">{p.titulo}</h3><p className="mt-1 text-pizarra">{p.texto}</p></div>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="flex items-center justify-between border-t border-linea px-6 py-4">
        <button onClick={onCerrar} className="text-sm font-semibold text-pizarra hover:text-tinta">Saltar</button>
        <div className="flex gap-2">
          {paso > 0 && <Button variant="outline" onClick={() => setPaso(paso - 1)}>Atrás</Button>}
          <Button onClick={() => (ultimo ? onCerrar() : setPaso(paso + 1))}>{ultimo ? 'Empezar' : 'Siguiente'}</Button>
        </div>
      </div>
    </Modal>
  )
}
