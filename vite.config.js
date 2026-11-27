import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// GitHub Pages 项目页会挂在 /citetrace/ 下，用环境变量控制 base，避免上线后资源 404
export default defineConfig({
  plugins: [react()],
  base: process.env.VITE_BASE || '/',
  build: { outDir: 'dist', sourcemap: false }
})
