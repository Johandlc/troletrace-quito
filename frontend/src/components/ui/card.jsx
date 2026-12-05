import { cn } from '@/lib/utils'

// Card shadcn/ui. Sin sombra genérica: borde fino y fondo blanco sobre el papel azulado.
export const Card = ({ className, ...p }) => <div className={cn('rounded-[var(--radius)] border border-linea bg-white', className)} {...p} />
export const CardHeader = ({ className, ...p }) => <div className={cn('flex flex-col gap-1 p-5 pb-3', className)} {...p} />
export const CardTitle = ({ className, ...p }) => <h3 className={cn('text-lg font-bold text-tinta', className)} {...p} />
export const CardDescription = ({ className, ...p }) => <p className={cn('text-sm text-pizarra', className)} {...p} />
export const CardContent = ({ className, ...p }) => <div className={cn('p-5 pt-0', className)} {...p} />
