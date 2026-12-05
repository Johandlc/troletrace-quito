import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

// Botón shadcn/ui con variantes en colores de Quito.
const variantes = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-quito-azul text-white hover:bg-quito-azul-700',
        rojo: 'bg-quito-rojo text-white hover:bg-quito-rojo-600',
        outline: 'border border-linea bg-white text-tinta hover:bg-papel',
        ghost: 'text-pizarra hover:bg-cielo/60 hover:text-tinta',
        oro: 'bg-quito-oro text-quito-azul hover:brightness-95',
      },
      size: { default: 'h-10 px-5 text-sm', sm: 'h-8 px-3 text-xs', lg: 'h-12 px-7 text-base', icon: 'size-10' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button'
  return <Comp className={cn(variantes({ variant, size }), className)} {...props} />
}
