import type { Input, Report } from './types'
export const storageNote = ''
export async function load(from: string, to: string): Promise<Report> {
  const response = await fetch(
    '/api/report?' + new URLSearchParams({ from, to }),
  )
  const data = await response.json()
  if (!response.ok) throw Error(data.error || 'Не удалось получить отчёт')
  return data
}
export async function save(input: Input | null) {
  const response = await fetch(input ? '/api/operations' : '/api/reset', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: input ? JSON.stringify(input) : undefined,
  })
  if (!response.ok)
    throw Error(
      (await response.json()).error || 'Не удалось сохранить изменения',
    )
}
