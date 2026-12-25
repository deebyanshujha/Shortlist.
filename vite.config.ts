import { createReadStream, existsSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    {
      name: 'local-question-imports',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          let url: string
          try {
            url = decodeURI(req.url?.split('?')[0] ?? '')
          } catch {
            return next()
          }
          if (
            !/^\/data\/(?:c\/[\p{L}\p{N}]+|questions|index|associations)\.json$/u.test(url) ||
            !existsSync('.cache/local-data/index.json')
          )
            return next()
          const file = '.cache/local-' + url.slice(1)
          if (!existsSync(file)) {
            res.statusCode = 404
            res.end()
            return
          }
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'no-store')
          createReadStream(file).on('error', next).pipe(res)
        })
      },
    },
  ],
  // Pages sets the project prefix during its build. Keep local imports at /data/.
  base: process.env.PAGES_BASE || './',
  optimizeDeps: { include: ['@tanstack/react-table', 'minisearch'] },
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/private/**',
        '**/.cache/**',
        '**/reports/**',
      ],
    },
  },
})
