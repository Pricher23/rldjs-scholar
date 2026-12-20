import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The citation engine is one large chunk, but it only loads when a citation is shown.
  build: { chunkSizeWarningLimit: 700 },
})
