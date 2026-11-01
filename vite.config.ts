import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Đường dẫn tương đối để mở được từ file:// (Capacitor) và từ thư mục con.
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    // Font và ảnh nhỏ gộp vào asset, giữ tên gốc cho sw.js không phải biết trước.
    assetsInlineLimit: 4096,
  },
})
