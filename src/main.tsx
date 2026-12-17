import { load, save, storageNote } from './client'
import React, { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Plus,
  RotateCcw,
  X,
  Boxes,
  ChartNoAxesCombined,
  LayoutDashboard,
  ShoppingBag,
  Wallet,
  Package,
  TrendingUp,
  ReceiptText,
} from 'lucide-react'
import '@fontsource-variable/manrope'
import type { Report, Row, Input, Product, Market } from './types'
import './style.css'

const number = (v: number) =>
  v
    .toLocaleString('ru-RU', { maximumFractionDigits: 2 })
    .replace(/^(\d)(\d{3})(?=,|$)/, '$1 $2')
const rub = (v: number) => number(v / 100) + ' ₽'
const compact = (v: number) =>
  Math.abs(v) < 1e7
    ? rub(v)
    : new Intl.NumberFormat('ru-RU', {
        notation: 'compact',
        maximumFractionDigits: 1,
      }).format(v / 100) + ' ₽'
const pct = (x: number, y: number) => (y ? number((100 * x) / y) + '%' : '—')
const day = (s: string) => s.split('-').reverse().join('.')
const sum = <T,>(xs: T[], f: (x: T) => number) =>
  xs.reduce((s, x) => s + f(x), 0)
const tone = (n: number) => (n < 0 ? 'loss' : 'gain')
const pages = ['Обзор', 'Продажи', 'Склад', 'Финансовый отчёт']
const icons = [LayoutDashboard, ShoppingBag, Boxes, ChartNoAxesCombined]
type Filter = { from: string; to: string }
const all = { from: '', to: '' }
const costs = ['Комиссия', 'Логистика', 'Реклама']
const fees = (rows: Row[]) => [
  sum(rows, (x) => x.commission),
  sum(rows, (x) => x.logistics),
  sum(rows, (x) => x.ads),
]

function Charts({ report: r, open }: { report: Report; open: () => void }) {
  const { revenue, cost, expenses, profit } = r.totals
  const parts = fees(r.sales)
  const values = [revenue, -cost || 0, -expenses || 0, profit]
  const low = Math.min(0, profit),
    span = revenue - low || 1
  const bottoms = [0, revenue - cost, profit, low]
  const levels = [revenue, revenue - cost, profit]
  const segments = ['#4863ef', '#28b6b0', '#ffb551']
  const edge = (n: number) => (360 * n) / (expenses || 1)
  const a = edge(parts[0]),
    b = edge(parts[0] + parts[1])
  return (
    <div className="charts">
      <section>
        <div className="line">
          <h2>Как складывается прибыль</h2>
          <button className="text" onClick={open}>
            Отчёт <ArrowUpRight />
          </button>
        </div>
        {r.sales.length ? (
          <div className="chart">
            {values.map((v, i) => (
              <button onClick={open} key={i}>
                <span
                  className={'bar b' + i + (i === 3 && v < 0 ? ' red' : '')}
                  style={{
                    height: (Math.abs(v) / span) * 100 + '%',
                    bottom: ((bottoms[i]! - low) / span) * 100 + '%',
                  }}
                >
                  <b title={rub(v)}>{compact(v)}</b>
                </span>
                {i < 3 && (
                  <i
                    style={{ bottom: ((levels[i]! - low) / span) * 100 + '%' }}
                  />
                )}
                <small>
                  {['Выручка', 'Себестоимость', 'Расходы', 'Прибыль'][i]}
                </small>
              </button>
            ))}
            <hr style={{ bottom: (-low / span) * 100 + '%' }} />
          </div>
        ) : (
          <Empty />
        )}
      </section>
      <section>
        <h2>Расходы площадок</h2>
        <div className="donutWrap">
          <div
            className="donut"
            style={{
              background: expenses
                ? 'conic-gradient(#4863ef ' +
                  a +
                  'deg,#28b6b0 ' +
                  a +
                  'deg ' +
                  b +
                  'deg,#ffb551 ' +
                  b +
                  'deg)'
                : '#eee',
            }}
          >
            <div>
              <b title={rub(expenses)}>{compact(expenses)}</b>
              <small>{pct(expenses, revenue)} выручки</small>
            </div>
          </div>
          <div className="legend">
            {costs.map((x, i) => (
              <div key={x}>
                <i style={{ background: segments[i] }} />
                {x}
                <b title={rub(parts[i]!)}>{compact(parts[i]!)}</b>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
function Empty() {
  return (
    <p className="empty">
      За этот период операций нет. Выберите другие даты или добавьте операцию.
    </p>
  )
}
function Summary({
  rows,
  inspect,
}: {
  rows: Row[]
  inspect: (key: string) => void
}) {
  const [market, set] = useState(false)
  const field = market ? 'market' : 'product'
  const groups = [...new Set(rows.map((x) => x[field]))]
    .map((key) => {
      const xs = rows.filter((x) => x[field] === key)
      return {
        key,
        qty: sum(xs, (x) => x.qty),
        revenue: sum(xs, (x) => x.revenue),
        cost: sum(xs, (x) => x.cost),
        expenses: sum(xs, (x) => x.expenses),
        profit: sum(xs, (x) => x.profit),
      }
    })
    .sort((a, b) => b.profit - a.profit)
  const leader = groups
    .filter((g) => g.revenue > 0)
    .sort((a, b) => b.profit / b.revenue - a.profit / a.revenue)[0]
  return (
    <section>
      <div className="line">
        <h2>Эффективность</h2>
        <div className="switch">
          {['Товары', 'Маркетплейсы'].map((s, i) => (
            <button
              key={s}
              aria-pressed={market === !!i}
              onClick={() => set(!!i)}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      {!rows.length ? (
        <Empty />
      ) : (
        <>
          <div className="scroll">
            <table className="performance">
              <thead>
                <tr>
                  {[
                    market ? 'Площадка' : 'Товар',
                    'Продано',
                    'Выручка',
                    'Себестоимость',
                    'Расходы',
                    'Прибыль',
                    'Маржа',
                    '',
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.key} onClick={() => inspect(g.key)}>
                    <td>
                      <button className="name">
                        <span className={'tag t' + g.key}>{g.key}</span>
                        {market
                          ? g.key === 'WB'
                            ? 'Wildberries'
                            : 'Ozon'
                          : 'Товар ' + g.key}
                      </button>
                    </td>
                    <td>{g.qty} шт.</td>
                    <td>{rub(g.revenue)}</td>
                    <td>{rub(g.cost)}</td>
                    <td>{rub(g.expenses)}</td>
                    <td className={tone(g.profit)}>{rub(g.profit)}</td>
                    <td>
                      <b>{pct(g.profit, g.revenue)}</b>
                    </td>
                    <td>
                      <ChevronRight />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {leader &&
            groups.length > 1 &&
            groups.every(
              (g) =>
                g === leader ||
                g.profit / g.revenue < leader.profit / leader.revenue,
            ) && (
              <div className="insight">
                <TrendingUp />
                Лидер по маржинальности — {market ? '' : 'Товар '}
                {leader.key} ({pct(leader.profit, leader.revenue)})
              </div>
            )}
        </>
      )}
    </section>
  )
}
function Journal({ rows }: { rows: Row[] }) {
  const [selected, select] = useState<number>()
  return (
    <section>
      <h2>Продажи и списание партий</h2>
      {!rows.length ? (
        <Empty />
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                {[
                  'Дата',
                  'Площадка',
                  'Товар',
                  'Стоимость',
                  'FIFO',
                  'Расходы',
                  'Прибыль',
                  '',
                ].map((x) => (
                  <th key={x}>{x}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => {
                const show = x.id === selected
                return (
                  <React.Fragment key={x.id}>
                    <tr onClick={() => select(show ? undefined : x.id)}>
                      <td>
                        <button className="name" aria-expanded={show}>
                          {day(x.date)}
                        </button>
                      </td>
                      <td>{x.market}</td>
                      <td>Товар {x.product}</td>
                      <td>
                        {x.qty} × {rub(x.price)} = {rub(x.revenue)}
                      </td>
                      <td>{rub(x.cost)}</td>
                      <td>{rub(x.expenses)}</td>
                      <td className={tone(x.profit)}>{rub(x.profit)}</td>
                      <td>{show ? <ChevronDown /> : <ChevronRight />}</td>
                    </tr>
                    {show && (
                      <tr>
                        <td colSpan={8}>
                          <div className="details">
                            <div>
                              <strong>Себестоимость FIFO</strong>
                              {x.allocations.map((l) => (
                                <div key={l.id}>
                                  Партия №{l.id} от {day(l.date)} · {l.qty} ×{' '}
                                  {rub(l.price)} = {rub(l.qty * l.price)}
                                </div>
                              ))}
                            </div>
                            <div>
                              <strong>Расходы {x.market}</strong>
                              {fees([x]).map((v, i) => (
                                <div key={i}>
                                  {costs[i]} · {rub(v)}
                                </div>
                              ))}
                            </div>
                            <div>
                              <strong>Прибыль по продаже №{x.id}</strong>
                              {rub(x.revenue)} − {rub(x.cost)} −{' '}
                              {rub(x.expenses)} = {rub(x.profit)}
                              <br />
                              Маржа {pct(x.profit, x.revenue)}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
function Warehouse({ r }: { r: Report }) {
  return (
    <>
      {[true, false].map((stock) => {
        const lots = stock ? r.stock.filter((x) => x.remaining) : r.receipts
        return (
          <section key={+stock}>
            <h2>
              {stock ? 'Остатки на конец периода' : 'Поступления за период'}
            </h2>
            {!lots.length ? (
              <p>{stock ? 'На складе нет товаров' : 'Поступлений не было'}</p>
            ) : (
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        'Партия',
                        'Дата',
                        'Товар',
                        stock ? 'Остаток' : 'Количество',
                        'Цена',
                        'Стоимость',
                      ].map((x) => (
                        <th key={x}>{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {lots.map((l) => {
                      const n = 'remaining' in l ? Number(l.remaining) : l.qty
                      return (
                        <tr key={l.id}>
                          <td>№{l.id}</td>
                          <td>{day(l.date)}</td>
                          <td>Товар {l.product}</td>
                          <td>{n} шт.</td>
                          <td>{rub(l.price)}</td>
                          <td>{rub(l.price * n)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )
      })}
    </>
  )
}
function App() {
  const [page, change] = useState(0)
  const [group, filter] = useState('')
  const [range, setRange] = useState(all)
  const [report, setReport] = useState<Report>()
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [sale, toggle] = useState(false)
  const modal = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState('')
  const [notice, notify] = useState('')
  const go = (i: number, key = '') => {
    change(i)
    filter(key)
    window.scrollTo(0, 0)
  }
  function close() {
    modal.current?.close()
    setMode('')
    fail('')
  }
  function show(m: string) {
    toggle(false)
    setMode(m)
    fail('')
    modal.current?.showModal()
  }
  async function read(next: Filter) {
    const data = await load(next.from, next.to)
    setRange(next)
    setReport(data)
    filter('')
  }
  useEffect(() => {
    read(all).catch(() =>
      fail(
        'Не удалось загрузить данные. Обновите страницу в современном браузере.',
      ),
    )
  }, [])
  useEffect(() => {
    const id = setTimeout(() => notify(''), 4000)
    return () => clearTimeout(id)
  }, [notice])
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const get = (key: string) => String(form.get(key))
    const money = (key: string) => Math.round(Number(get(key)) * 100)
    let next = range
    let saved = false
    wait(true)
    fail('')
    try {
      if (mode === 'date') {
        next = { from: get('from'), to: get('to') }
        if ((event.nativeEvent as SubmitEvent).submitter?.id === 'clear')
          next = all
        else if (next.from > next.to)
          throw Error('Дата начала должна быть не позднее даты окончания')
      } else {
        const date = get('date')
        const common = {
          date,
          product: get('product') as Product,
          qty: Number(get('qty')),
          price: money('price'),
        }
        const input: Input = sale
          ? {
              kind: 'sale',
              ...common,
              market: get('market') as Market,
              commission: money('commission'),
              logistics: money('logistics'),
              ads: money('ads'),
            }
          : { kind: 'receipt', ...common }
        const reset = mode === 'reset'
        await save(reset ? null : input)
        saved = true
        if (reset || date < range.from || date > range.to) next = all
        if (reset) go(0)
      }
      await read(next)
      if (saved)
        notify(
          mode === 'reset'
            ? 'Демоданные восстановлены'
            : 'Операция добавлена. Показатели пересчитаны.',
        )
      close()
    } catch (e) {
      if (saved) {
        close()
        setReport(undefined)
        fail('Изменения сохранены. Обновите страницу, чтобы увидеть отчёт.')
      } else
        fail(e instanceof Error ? e.message : 'Проверьте подключение к серверу')
    } finally {
      wait(false)
    }
  }
  if (!report)
    return (
      <main>
        {error || 'Загружаем данные…'}
        {error && <button onClick={() => location.reload()}>Повторить</button>}
      </main>
    )
  const { sales, stock, totals: t } = report
  const from = range.from || report.minDate,
    to = range.to || report.maxDate
  const metrics = [
    {
      label: 'Прибыль',
      v: t.profit,
      hint: 'Маржа ' + pct(t.profit, t.revenue),
      icon: TrendingUp,
      path: 3,
    },
    {
      label: 'Выручка',
      v: t.revenue,
      hint: 'Продано ' + sum(sales, (x) => x.qty) + ' шт.',
      icon: Wallet,
      path: 1,
    },
    {
      label: 'Расходы площадок',
      v: t.expenses,
      hint: pct(t.expenses, t.revenue) + ' выручки',
      icon: ReceiptText,
      path: 3,
    },
    {
      label: 'В остатках',
      v: sum(stock, (l) => l.remaining * l.price),
      hint: sum(stock, (l) => l.remaining) + ' шт. на ' + day(to),
      icon: Package,
      path: 2,
    },
  ]
  return (
    <>
      <header>
        <div className="inner">
          <div className="logo">
            <svg width="33" height="30" viewBox="0 0 33 30">
              <path fill="#839aff" d="M9 2h24l-5 7H4zM6 12h21l-5 7H1z" />
              <path fill="#45d4c6" d="M5 22h17l-5 7H0z" />
            </svg>
            EXPIM
          </div>
          <nav>
            {pages.map((p, i) => {
              const Icon = icons[i]!
              return (
                <button
                  key={p}
                  aria-current={page === i ? 'page' : undefined}
                  onClick={() => go(i)}
                >
                  <Icon />
                  {p}
                </button>
              )
            })}
          </nav>
          <button className="reset" onClick={() => show('reset')}>
            <RotateCcw />
            Сбросить демо
          </button>
        </div>
      </header>
      <main>
        <div className="line toolbar">
          <h1>{page === 0 ? 'Обзор бизнеса' : pages[page]}</h1>
          <div className="actions">
            <button className="date" onClick={() => show('date')}>
              <CalendarDays />
              {day(from)} — {day(to)}
              <ChevronDown />
            </button>
            <button className="primary" onClick={() => show('add')}>
              <Plus />
              Добавить операцию
            </button>
          </div>
        </div>
        {page !== 1 && (
          <div className="metrics">
            {metrics.map((m) => (
              <button
                key={m.label}
                disabled={m.path === page}
                onClick={() => go(m.path)}
              >
                <span>
                  <m.icon />
                  {m.label}
                  {m.path !== page && <ArrowUpRight />}
                </span>
                <strong title={rub(m.v)}>
                  {Math.abs(m.v) >= 1e9 ? compact(m.v) : rub(m.v)}
                </strong>
                <small>{m.hint}</small>
              </button>
            ))}
          </div>
        )}
        {page === 0 && (
          <>
            <Charts report={report} open={() => go(3)} />
            <Summary rows={sales} inspect={(key) => go(1, key)} />
          </>
        )}
        {page === 1 && (
          <>
            {group && (
              <button className="date" onClick={() => filter('')}>
                {group.length === 1 ? 'Товар ' : ''}
                {group}
                <X />
              </button>
            )}
            <Journal
              rows={sales.filter(
                (x) => !group || x.market === group || x.product === group,
              )}
            />
          </>
        )}
        {page === 2 && <Warehouse r={report} />}
        {page === 3 && (
          <>
            <section>
              <h2>Отчёт о прибыли</h2>
              {[
                'Выручка',
                'Себестоимость по FIFO',
                ...costs,
                'Прибыль',
                'Маржинальность',
              ].map((x, i) => (
                <div key={x} className="line money">
                  <span>{x}</span>
                  <b>
                    {i === 6
                      ? pct(t.profit, t.revenue)
                      : rub(
                          [
                            t.revenue,
                            -t.cost,
                            ...fees(sales).map((v) => -v || 0),
                            t.profit,
                          ][i]! || 0,
                        )}
                  </b>
                </div>
              ))}
              <p>
                Без налогов и общехозяйственных расходов. Раскройте продажу для
                проверки расчёта.
              </p>
            </section>
            <Journal rows={sales} />
          </>
        )}
        <footer>
          Демонстрационные данные · Ozon и Wildberries · Суммы в рублях
          {storageNote && <div>{storageNote}</div>}
        </footer>
      </main>
      <dialog
        ref={modal}
        aria-labelledby="title"
        onCancel={(e) => {
          e.preventDefault()
          if (!busy) close()
        }}
      >
        {mode && (
          <form onSubmit={submit}>
            <div className="line">
              <h2 id="title">
                {mode === 'date'
                  ? 'Период отчёта'
                  : mode === 'reset'
                    ? 'Сбросить демо?'
                    : 'Новая операция'}
              </h2>
              <button
                type="button"
                aria-label="Закрыть"
                disabled={busy}
                onClick={close}
              >
                <X />
              </button>
            </div>
            {mode === 'date' ? (
              <div className="fields">
                <label>
                  С
                  <input name="from" type="date" required defaultValue={from} />
                </label>
                <label>
                  По включительно
                  <input name="to" type="date" required defaultValue={to} />
                </label>
              </div>
            ) : mode === 'reset' ? (
              <p>
                Все добавленные операции будут удалены. Исходные поступления и
                продажи восстановятся.
              </p>
            ) : (
              <>
                <div className="switch">
                  {['Поступление', 'Продажа'].map((v, i) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={sale === !!i}
                      onClick={() => {
                        toggle(!!i)
                        fail('')
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <div className="fields">
                  <label>
                    Дата
                    <input name="date" type="date" required defaultValue={to} />
                  </label>
                  <label>
                    Товар
                    <select name="product">
                      <option value="А">Товар А</option>
                      <option value="Б">Товар Б</option>
                    </select>
                  </label>
                  <label>
                    Количество, шт.
                    <input
                      name="qty"
                      type="number"
                      min="1"
                      required
                      defaultValue={1}
                    />
                  </label>
                  <label>
                    Цена за штуку, ₽
                    <input
                      name="price"
                      type="number"
                      min="0.01"
                      step="0.01"
                      required
                      placeholder="0,00"
                    />
                  </label>
                  {sale && (
                    <>
                      <label>
                        Площадка
                        <select name="market">
                          <option>Ozon</option>
                          <option value="WB">Wildberries</option>
                        </select>
                      </label>
                      {costs.map((c, i) => (
                        <label key={c}>
                          {c}, ₽
                          <input
                            type="number"
                            name={['commission', 'logistics', 'ads'][i]}
                            min="0"
                            step="0.01"
                            defaultValue={0}
                            required
                          />
                        </label>
                      ))}
                    </>
                  )}
                </div>
                {sale && <small>Расходы указываются на всю продажу.</small>}
              </>
            )}
            {error && (
              <div role="alert" className="loss">
                {error}
              </div>
            )}
            <div className="actions">
              <button disabled={busy} className="primary">
                {busy
                  ? 'Подождите…'
                  : mode === 'date'
                    ? 'Применить'
                    : mode === 'reset'
                      ? 'Восстановить'
                      : 'Добавить'}
              </button>
              {mode === 'date' ? (
                <button id="clear" disabled={busy} formNoValidate>
                  Весь период
                </button>
              ) : (
                <button type="button" disabled={busy} onClick={close}>
                  Отмена
                </button>
              )}
            </div>
          </form>
        )}
      </dialog>
      {notice && (
        <div className="notice" role="status">
          {notice}
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
