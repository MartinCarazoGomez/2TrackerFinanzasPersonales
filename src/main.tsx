import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { APP_NAME } from './lib/appName'
import './index.css'
import App from './App.tsx'

document.title = APP_NAME

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
