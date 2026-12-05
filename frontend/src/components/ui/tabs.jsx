import * as T from '@radix-ui/react-tabs'
import { cn } from '@/lib/utils'

export const Tabs = T.Root
export const TabsList = ({ className, ...p }) => <T.List className={cn('inline-flex flex-wrap gap-1 rounded-[1.4rem] bg-cielo/70 p-1', className)} {...p} />
export const TabsTrigger = ({ className, ...p }) => (
  <T.Trigger className={cn('rounded-full px-4 py-1.5 text-sm font-semibold text-pizarra transition-colors data-[state=active]:bg-quito-azul data-[state=active]:text-white', className)} {...p} />
)
export const TabsContent = ({ className, ...p }) => <T.Content className={cn('mt-4 outline-none', className)} {...p} />
