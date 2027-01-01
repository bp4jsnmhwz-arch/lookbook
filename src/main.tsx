import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { raeumeBilderAuf } from './daten/aktionen'
import { istInstalliert, istIos, sichereSpeicher } from './geraet'
import './stil.css'

if (istIos() && istInstalliert()) document.documentElement.classList.add('iphone-app')

void sichereSpeicher()
void raeumeBilderAuf().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
