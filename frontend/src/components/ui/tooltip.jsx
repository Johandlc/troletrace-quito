import * as T from '@radix-ui/react-tooltip'

export const TooltipProvider = T.Provider
export function Tooltip({ children, contenido }) {
  return (
    <T.Root delayDuration={150}>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content sideOffset={6} className="z-50 max-w-xs rounded-lg bg-tinta px-3 py-2 text-xs text-white">{contenido}<T.Arrow className="fill-tinta" /></T.Content>
      </T.Portal>
    </T.Root>
  )
}
