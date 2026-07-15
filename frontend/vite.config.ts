import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { tanstackRouter } from '@tanstack/router-plugin/vite'
import tailwindcss from '@tailwindcss/vite'
import { cwd } from 'process'

export default ({ mode }: { mode: string }) => {
   const env = loadEnv(mode, cwd(), '')
   return defineConfig({
        plugins: [
            tanstackRouter({
                target: 'react',
                autoCodeSplitting: true,
            }),
            react(),
            tailwindcss(),
        ],
        server: {
            port: 4007,
            host: '0.0.0.0',
            proxy: {
                "/api": {
                    target: env.VITE_BACKEND_API_URL,
                    changeOrigin: true,
                    secure: false,
                    rewrite: path => path.replace(/^\/api/, '')
                }
            }
        },
    })
}

