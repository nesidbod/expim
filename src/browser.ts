import initSqlJs, { type Database } from 'sql.js'
import wasm from 'sql.js/dist/sql-wasm-browser.wasm?url'
import schema from '../server/schema.sql?raw'
import demo from '../server/demo.sql?raw'
import reportSql from '../server/report.sql?raw'
import { accounting, type Store, type Value } from '../server/accounting'
import type { Input } from './types'

const ledger = accounting((name) => (name === 'demo' ? demo : reportSql))
const key = 'expim:demo:v1'
export let storageNote = ''
// Use the same SQL and transaction logic as node:sqlite.
function adapter(db: Database): Store {
  return {
    exec: (query) => db.run(query),
    prepare(query) {
      const all = (...args: Value[]) => {
        const statement = db.prepare(query)
        try {
          statement.bind(
            args.map((x) => (typeof x === 'bigint' ? Number(x) : x)),
          )
          const rows = []
          while (statement.step()) rows.push(statement.getAsObject())
          return rows
        } finally {
          statement.free()
        }
      }
      return {
        all,
        get: (...args) => all(...args)[0],
        run(...args) {
          all(...args)
          return {
            lastInsertRowid: Number(
              db.exec('SELECT last_insert_rowid()')[0].values[0][0],
            ),
          }
        },
      }
    },
  }
}
function bytes(data: string) {
  return Uint8Array.from(atob(data), (c) => c.charCodeAt(0))
}
const ready = initSqlJs({ wasmBinary: bytes(wasm.split(',')[1]).buffer }).then(
  (SQL) => {
    let saved: string | null = null
    try {
      saved = localStorage.getItem(key)
    } catch {
      storageNote = 'Изменения доступны до закрытия страницы.'
    }
    const db = new SQL.Database(saved ? bytes(saved) : undefined)
    const store = adapter(db)
    store.exec(schema)
    if (!saved) ledger.reset(store)
    return { db, store }
  },
)
export async function load(from: string, to: string) {
  return ledger.report((await ready).store, from || undefined, to || undefined)
}
export async function save(input: Input | null) {
  const { db, store } = await ready
  if (input) ledger.add(store, input)
  else ledger.reset(store)
  try {
    if (!input) localStorage.removeItem(key)
    else {
      const snapshot = db.export()
      let raw = ''
      for (let i = 0; i < snapshot.length; i += 8192)
        raw += String.fromCharCode(...snapshot.subarray(i, i + 8192))
      localStorage.setItem(key, btoa(raw))
    }
    storageNote = ''
  } catch {
    storageNote = 'Изменения доступны до перезагрузки страницы.'
  } finally {
    store.exec('PRAGMA foreign_keys = ON')
  }
}
