import { useEffect, useRef, useState } from 'react'

/** Mide el ancho disponible (ResizeObserver) y se lo pasa al gráfico. Alto libre, a diferencia de ParentSize. */
export function Ancho({ children }) {
  const ref = useRef(null)
  const [ancho, setAncho] = useState(0)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)))
    ro.observe(ref.current)
    return () => ro.disconnect()
  }, [])
  return <div ref={ref} className="w-full">{ancho > 0 && children(ancho)}</div>
}
