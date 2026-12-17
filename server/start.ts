import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { createApi } from './api.ts'

const api = createApi()
const port = Number(process.env.PORT || 4173)
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
}
createServer((req, res) => {
  const path = req.url!.split('?')[0]
  if (path.startsWith('/api/')) return void api(req, res)
  const file = path === '/' ? '/index.html' : path
  if (file === '/index.html' || /^\/assets\/[\w.-]+$/.test(file)) {
    try {
      const data = readFileSync('dist' + file)
      res
        .writeHead(200, {
          'Content-Type': mime[extname(file)] || 'application/octet-stream',
        })
        .end(data)
      return
    } catch {}
  }
  res.writeHead(404).end('Not found')
}).listen(port, '127.0.0.1', () =>
  console.log('EXPIM http://127.0.0.1:' + port),
)
