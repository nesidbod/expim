import { DatabaseSync as DB } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { accounting } from './accounting.ts'
export { Invalid } from './accounting.ts'
const sql = (name: string) =>
  readFileSync(join('server', name + '.sql'), 'utf8')
export const { add, reset, report } = accounting(sql)
export function openStore(path: string) {
  const db = new DB(path)
  db.exec(sql('schema'))
  if (!db.prepare('SELECT 1 FROM products LIMIT 1').get()) reset(db)
  return db
}
