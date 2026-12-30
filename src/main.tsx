import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from '@/app/App'
import { registerPwa } from '@/pwa/register'
import '@/styles/index.css'
import { applyTokens } from '@/styles/tokens'

applyTokens(document.documentElement)
registerPwa()

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
