import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Đường dẫn tương đối để mở được từ file:// (Capacitor) và từ thư mục con.
  base: './',
  plugins: [react()],
  // Chạy local (npm run dev): trình duyệt chặn CORS khi tải The Hacker News,
  // nên đi vòng qua dev server. App Android dùng HTTP gốc, không cần proxy.
  server: {
    proxy: {
      '/__thn/feed': {
        target: 'https://feeds.feedburner.com',
        changeOrigin: true,
        rewrite: () => '/TheHackersNews',
      },
      '/__thn/site': {
        target: 'https://thehackernews.com',
        changeOrigin: true,
        headers: { 'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36' },
        rewrite: (p) => p.replace(/^\/__thn\/site/, ''),
      },
    },
  },
  build: {
    outDir: 'dist',
    // Font và ảnh nhỏ gộp vào asset, giữ tên gốc cho sw.js không phải biết trước.
    assetsInlineLimit: 4096,
  },
})
