import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'DEV_')
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: { '/api': env.DEV_BACKEND_URL || 'http://localhost:8080' },
    },
  }
})
