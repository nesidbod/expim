import { defineConfig } from 'vite'
import { createApi } from './server/api.ts'
export default defineConfig({
  server: { host: '127.0.0.1' },
  plugins: [
    {
      name: 'expim-api',
      configureServer(server) {
        if (server.config.mode === "test") return
        const api = createApi()
        server.middlewares.use((req, res, next) =>
          req.url?.startsWith('/api/') ? void api(req, res) : next(),
        )
      },
    },
  ],
})
