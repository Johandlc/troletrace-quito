import * as S from '@radix-ui/react-switch'
import { cn } from '@/lib/utils'

export function Switch({ className, ...p }) {
  return (
    <S.Root className={cn('relative h-6 w-11 shrink-0 rounded-full bg-linea transition-colors data-[state=checked]:bg-quito-azul', className)} {...p}>
      <S.Thumb className="block size-5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-[22px]" />
    </S.Root>
  )
}
