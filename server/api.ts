import type { IncomingMessage, ServerResponse } from 'node:http'
import { openStore, Invalid, report, add, reset } from './db.ts'

export function createApi() {
  const db = openStore(process.env.EXPIM_DB || 'expim.sqlite')
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    try {
      const { pathname, searchParams } = new URL(req.url!, 'http://localhost')
      if (req.method === 'GET' && pathname === '/api/report') {
        res.end(
          JSON.stringify(
            report(
              db,
              searchParams.get('from') || undefined,
              searchParams.get('to') || undefined,
            ),
          ),
        )
        return
      }
      if (
        req.method !== 'POST' ||
        !['/api/reset', '/api/operations'].includes(pathname)
      )
        throw new Invalid('Неизвестный запрос')
      if (
        req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin &&
          req.headers.origin !== 'http://' + req.headers.host)
      )
        throw new Invalid('Недоступный источник')
      if (pathname === '/api/reset') reset(db)
      else {
        let body = ''
        req.setEncoding('utf8')
        for await (const chunk of req) {
          body += chunk
          if (body.length > 4096) throw new Invalid('Слишком большой запрос')
        }
        add(db, JSON.parse(body))
      }
      res.end('{"ok":true}')
    } catch (error) {
      const invalid = error instanceof Invalid || error instanceof SyntaxError
      if (!invalid) console.error(error)
      res.statusCode = invalid ? 400 : 500
      res.end(
        JSON.stringify({
          error:
            error instanceof Invalid
              ? error.message
              : invalid
                ? 'Проверьте формат данных'
                : 'Ошибка базы данных',
        }),
      )
    }
  }
}
