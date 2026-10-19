import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' funciona en GitHub Pages y más adelante con Capacitor (Android/iOS)
export default defineConfig({
  plugins: [react()],
  base: './',
})
