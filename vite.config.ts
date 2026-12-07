import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// 운영 배포는 `vite build --base=/apps/budget-pick/` 로 서브패스 빌드한다.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // brag 백엔드(로컬 48080)는 /api 접두사 없이 라우팅된다
      '/api': {
        target: 'http://localhost:48080',
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
      // 업로드 이미지 미리보기 (운영은 같은 origin 의 /files/community)
      '/files': { target: 'https://brag.io.kr', changeOrigin: true },
    },
  },
})
