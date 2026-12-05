import * as S from '@radix-ui/react-slider'
import { cn } from '@/lib/utils'

export function Slider({ className, ...p }) {
  return (
    <S.Root className={cn('relative flex h-6 w-full touch-none select-none items-center', className)} {...p}>
      <S.Track className="relative h-1.5 grow rounded-full bg-cielo"><S.Range className="absolute h-full rounded-full bg-quito-azul" /></S.Track>
      <S.Thumb aria-label={p['aria-label']} className="block size-5 rounded-full border-[3px] border-quito-azul bg-quito-oro" />
    </S.Root>
  )
}
