import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // Dùng thẳng mã nguồn package dùng chung để sửa là thấy ngay, không cần build lại
      '@ccmn/shared': fileURLToPath(new URL('../../packages/shared/src/index.ts', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // Chuyển các request /api sang NestJS khi chạy dev
      '/api': 'http://localhost:3000',
    },
  },
})
