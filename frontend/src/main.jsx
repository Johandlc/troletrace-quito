import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router'
import { Notifications } from '@mantine/notifications'
import { MotionConfig } from 'motion/react'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/public-sans'
import '@mantine/core/styles.css'
import '@mantine/notifications/styles.css'
import './index.css'
import App from './App.jsx'
import { StoreProvider } from './store.jsx'
import { TooltipProvider } from './components/ui/tooltip'

import { TemaProvider } from './lib/tema.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <TemaProvider>
        <MotionConfig reducedMotion="user">
          <TooltipProvider>
            <Notifications position="top-right" />
            <StoreProvider>
              <HashRouter><App /></HashRouter>
            </StoreProvider>
          </TooltipProvider>
        </MotionConfig>
    </TemaProvider>
  </StrictMode>,
)
