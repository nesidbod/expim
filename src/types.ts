export type Product = 'А' | 'Б'
export type Market = 'Ozon' | 'WB'
// ISO date YYYY-MM-DD. All monetary fields in integer kopecks.
type Base = { date: string; product: Product; qty: number; price: number }
export type Receipt = Base & { kind: 'receipt' }
export type Sale = Base & {
  kind: 'sale'
  market: Market
  commission: number
  logistics: number
  ads: number
}
export type Input = Receipt | Sale
export type Lot = Receipt & { id: number; remaining: number }
export type Allocation = {
  id: number
  date: string
  price: number
  qty: number
}
export type Row = Sale & {
  id: number
  allocations: Allocation[]
  cost: number
  revenue: number
  expenses: number
  profit: number
}
export type Report = {
  sales: Row[]
  receipts: (Receipt & { id: number })[]
  stock: Lot[]
  totals: { revenue: number; cost: number; expenses: number; profit: number }
  minDate: string
  maxDate: string
}
