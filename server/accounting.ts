import type { Input, Lot, Report, Row, Allocation } from '../src/types.ts'

export type Value = number | string | bigint | null | Uint8Array
type RecordRow = Record<string, Value>
export interface Store {
  exec(sql: string): void
  prepare(sql: string): {
    all(...args: Value[]): RecordRow[]
    get(...args: Value[]): RecordRow | undefined
    run(...args: Value[]): { lastInsertRowid: number | bigint }
  }
}
export class Invalid extends Error {}
function check(ok: unknown, message: string) {
  if (!ok) throw new Invalid(message)
}
function date(value: string) {
  check(
    typeof value === 'string' &&
      /^[1-9]\d{3}-\d\d-\d\d$/.test(value) &&
      Number.isFinite(Date.parse(value)) &&
      new Date(value).toISOString().startsWith(value),
    'Проверьте дату',
  )
  return value
}

export function accounting(sql: (name: 'report' | 'demo') => string) {
  // Same-day receipts precede sales. Within each group id breaks ties.
  function rebuild(db: Store) {
    db.exec('DELETE FROM allocations')
    const lots = db
      .prepare('SELECT *,qty AS remaining FROM receipts ORDER BY date,id')
      .all() as unknown as Lot[]
    const insert = db.prepare('INSERT INTO allocations VALUES (?,?,?)')
    for (const row of db
      .prepare('SELECT * FROM sales ORDER BY date,id')
      .all()) {
      let left = Number(row.qty)
      for (const lot of lots) {
        if (!left || lot.date > String(row.date)) break
        if (!lot.remaining || lot.product !== row.product) continue
        const qty = Math.min(left, lot.remaining)
        insert.run(row.id, lot.id, qty)
        lot.remaining -= qty
        left -= qty
      }
      check(
        !left,
        'Недостаточно товара ' +
          row.product +
          ' на ' +
          row.date +
          '. Не хватает ' +
          left +
          ' шт.',
      )
    }
    // Keep every possible report within JS exact integer range.
    for (const table of ['receipts', 'sales', 'fees']) {
      const expr = table === 'fees' ? 'commission+ads+logistics' : 'qty*price'
      const total = db
        .prepare('SELECT SUM(' + expr + ') AS value FROM ' + table)
        .get()!
      check(Number(total.value) <= 2e15, 'Превышен лимит оборота демобазы')
    }
  }
  function update(db: Store, write: () => void) {
    db.exec('BEGIN IMMEDIATE')
    try {
      write()
      rebuild(db)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  function reset(db: Store) {
    update(db, () => db.exec(sql('demo')))
  }
  function add(db: Store, op: Input) {
    check(
      op && (op.kind === 'receipt' || op.kind === 'sale'),
      'Неизвестная операция',
    )
    const { product, qty, price } = op
    date(op.date)
    check(product === 'А' || product === 'Б', 'Выберите товар')
    check(
      Number.isInteger(qty) && qty > 0 && qty <= 100000,
      'Количество от 1 до 100 000',
    )
    check(
      Number.isInteger(price) && price > 0 && price <= 1e10,
      'Цена от 0,01 до 100 млн ₽',
    )
    update(db, () => {
      if (op.kind === 'receipt') {
        db.prepare(
          'INSERT INTO receipts(date,product,qty,price) VALUES(?,?,?,?)',
        ).run(op.date, product, qty, price)
        return
      }
      check(op.market === 'Ozon' || op.market === 'WB', 'Выберите площадку')
      const fees = [op.commission, op.logistics, op.ads]
      check(
        fees.every((n) => Number.isInteger(n) && n >= 0 && n <= 1e12),
        'Проверьте расходы (до 10 млрд ₽ каждый)',
      )
      const sale = db
        .prepare(
          'INSERT INTO sales(date,market,product,qty,price) VALUES(?,?,?,?,?)',
        )
        .run(op.date, op.market, product, qty, price)
      db.prepare('INSERT INTO fees VALUES(?,?,?,?)').run(
        sale.lastInsertRowid,
        ...fees,
      )
    })
  }
  function report(db: Store, from = '1000-01-01', to = '9999-12-31'): Report {
    check(date(from) <= date(to), 'Начало периода позже конца')
    const range = db
      .prepare(
        `SELECT MIN(date) minDate, MAX(date) maxDate FROM
    (SELECT date FROM receipts UNION ALL SELECT date FROM sales)`,
      )
      .get()!
    const allocations =
      db.prepare(`SELECT r.id,r.date,r.price,a.qty FROM allocations a
    JOIN receipts r ON a.receipt=r.id WHERE a.sale=? ORDER BY r.date,r.id`)
    const sales = db
      .prepare(
        `SELECT 'sale' kind,* FROM results WHERE date BETWEEN ? AND ? ORDER BY date,id`,
      )
      .all(from, to)
      .map((s) => ({
        ...s,
        allocations: allocations.all(s.id) as unknown as Allocation[],
      })) as Row[]
    const receipts = db
      .prepare(
        `SELECT 'receipt' kind,* FROM receipts WHERE date BETWEEN ? AND ? ORDER BY date,id`,
      )
      .all(from, to)
    const stock = db
      .prepare(
        `SELECT 'receipt' kind,r.*,r.qty-COALESCE(SUM(a.qty),0) AS remaining
    FROM receipts r LEFT JOIN allocations a ON a.receipt=r.id AND a.sale IN (SELECT id FROM sales WHERE date<=?)
    WHERE r.date<=? GROUP BY r.id HAVING remaining>0 ORDER BY r.date,r.id`,
      )
      .all(to, to)
    return {
      ...range,
      sales,
      receipts,
      stock,
      totals: db.prepare(sql('report')).get(from, to),
    } as unknown as Report
  }

  return { add, reset, report }
}
