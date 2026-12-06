import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Rutas relativas: OK en GitHub Pages (…/repo/) y luego con Capacitor
export default defineConfig({
  plugins: [react()],
  base: './',
})
