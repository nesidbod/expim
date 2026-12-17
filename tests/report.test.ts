import { afterEach, beforeEach, expect, it } from 'vitest'
import { add, openStore, report } from '../server/db'
import type { Report } from '../src/types'

let db: ReturnType<typeof openStore>
beforeEach(() => {
  db = openStore(':memory:')
})
afterEach(() => db.close())

const stockValue = ({ stock }: Report) =>
  stock.reduce((sum, lot) => sum + lot.price * lot.remaining, 0)

it('FIFO-01. Первая продажа объединяет две партии, расходы учитываются один раз', () => {
  const full = report(db)
  expect(full.sales).toHaveLength(3)
  expect(full.sales.find((row) => row.date === '2026-12-05')).toMatchObject({
    market: 'Ozon',
    cost: 180_000,
    expenses: 55_000,
    profit: 65_000,
    allocations: [
      { date: '2026-12-01', qty: 1, price: 80_000 },
      { date: '2026-12-03', qty: 1, price: 100_000 },
    ],
  })
  expect(full.totals).toEqual({
    revenue: 690_000,
    cost: 400_000,
    expenses: 129_000,
    profit: 161_000,
  })
  expect(stockValue(full)).toBe(280_000)
})

it('FIFO-02. Отчёт за 6 декабря учитывает списание 5-го и исключает продажу 7-го', () => {
  const day = report(db, '2026-12-06', '2026-12-06')
  expect(day.receipts).toHaveLength(0)
  expect(day.sales).toMatchObject([
    {
      market: 'WB',
      allocations: [{ date: '2026-12-03', qty: 1, price: 100_000 }],
    },
  ])
  expect(day.totals).toEqual({
    revenue: 150_000,
    cost: 100_000,
    expenses: 30_000,
    profit: 20_000,
  })
  expect(stockValue(day)).toBe(400_000)
})

it('FIFO-03. Поступление задним числом меняет прибыль, дефицит в будущем отменяет запись', () => {
  add(db, {
    kind: 'receipt',
    product: 'А',
    date: '2026-12-02',
    qty: 1,
    price: 50_000,
  })
  const updated = report(db)
  expect(updated.sales.find((row) => row.date === '2026-12-05')?.cost).toBe(
    130_000,
  )
  expect(updated.totals.profit).toBe(211_000)
  expect(stockValue(updated)).toBe(380_000)

  // На 4 декабря доступно 5 штук, но после списания 3 не хватит товара 6 декабря.
  expect(() =>
    add(db, {
      kind: 'sale',
      market: 'WB',
      product: 'А',
      date: '2026-12-04',
      qty: 3,
      price: 150_000,
      commission: 0,
      logistics: 0,
      ads: 0,
    }),
  ).toThrow()
  expect(report(db)).toEqual(updated)
})
