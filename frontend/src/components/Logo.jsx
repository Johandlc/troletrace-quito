import { useId } from 'react'

// Logo original de TroleTrace (no es el escudo ni el logo oficial del Trolebús):
// la franja azul-rojo-azul de la bandera de Quito, la silueta del Pichincha y un trolebús con sus dos troles.
export function LogoMarca({ size = 40, className }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} role="img" aria-label="TroleTrace">
      <defs><clipPath id={`c${id}`}><rect width="64" height="64" rx="16" /></clipPath></defs>
      <g clipPath={`url(#c${id})`}>
        {/* bandera de Quito: azul · rojo · azul */}
        <rect width="64" height="64" fill="#2F5FB3" />
        <rect x="20" width="24" height="64" fill="#E4002B" />
        {/* silueta del Pichincha */}
        <path d="M0 26 L12 15 L19 20 L30 8 L40 18 L48 13 L64 24 V30 H0 Z" fill="#fff" opacity=".22" />
        {/* troles del trolebús */}
        <path d="M27 31 L35 13 M34 31 L44 15" stroke="#E7CD54" strokeWidth="3" strokeLinecap="round" />
        {/* trolebús de frente */}
        <rect x="15" y="30" width="34" height="26" rx="7" fill="#fff" />
        <rect x="19.5" y="34.5" width="25" height="10" rx="3" fill="#00205B" />
        <circle cx="22.5" cy="50.5" r="2.3" fill="#E7CD54" />
        <circle cx="41.5" cy="50.5" r="2.3" fill="#E7CD54" />
        <rect x="28" y="49" width="8" height="3" rx="1.5" fill="#E4002B" />
      </g>
      <rect x="1" y="1" width="62" height="62" rx="15" fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="2" />
    </svg>
  )
}

export function Logo({ claro = true }) {
  return (
    <div className="flex items-center gap-3">
      <LogoMarca size={42} />
      <div className="leading-tight">
        <div className={`font-display text-xl font-extrabold ${claro ? 'text-white' : 'text-quito-azul'}`}>TroleTrace</div>
        <div className={`text-xs ${claro ? 'text-white/70' : 'text-pizarra'}`}>Afluencia del Trolebús de Quito</div>
      </div>
    </div>
  )
}
