import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { raeumeBilderAuf } from './daten/aktionen'
import { sichereSpeicher } from './geraet'
import './stil.css'

void sichereSpeicher()
void raeumeBilderAuf().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
