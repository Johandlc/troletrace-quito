import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Combina clases de Tailwind sin conflictos (helper estándar de shadcn/ui). */
export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
