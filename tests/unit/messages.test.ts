import { expect, it } from 'vitest'
import en from '../../messages/en.json'
import id from '../../messages/id.json'

function flatten(node: object, prefix = ''): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string' ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  )
}

it('has the same keys in both languages, none empty', () => {
  expect(flatten(en).map(([key]) => key)).toEqual(flatten(id).map(([key]) => key))
  expect([...flatten(id), ...flatten(en)].filter(([, text]) => !text.trim())).toEqual([])
})

it('never uses banking words for savings', () => {
  const banned = /deposit|withdraw|setor|tarik (tunai|dana|uang)/i
  expect([...flatten(id), ...flatten(en)].filter(([, text]) => banned.test(text))).toEqual([])
})

it('never mentions ID cards, bank accounts or location', () => {
  const banned = /\b(ktp|id card|identity|bank|rekening|lokasi\w*|location|gps)\b/i
  expect([...flatten(id), ...flatten(en)].filter(([, text]) => banned.test(text))).toEqual([])
})
