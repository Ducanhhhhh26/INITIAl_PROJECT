import { unzipSync } from 'fflate'
import type { RecordLine } from './files'

const elements = (root: Document | Element, name: string) =>
  Array.from(root.getElementsByTagNameNS('*', name))
const content = (el: Element) =>
  elements(el, 't')
    .map((t) => t.textContent)
    .join('')
    .trim()
export function worksheet(bytes: Uint8Array) {
  let budget = 16 * 1024 * 1024,
    count = 0
  const names = new Set<string>()
  const files = unzipSync(bytes, {
    filter: ({ name, originalSize, size }) => {
      if (
        ++count > 512 ||
        names.has(name) ||
        /vbaProject|externalLinks/i.test(name)
      )
        throw Error('Gói Excel không được hỗ trợ.')
      names.add(name)
      if (
        !/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(
          name,
        )
      )
        return false
      budget -= Math.max(originalSize, size)
      if (budget < 0) throw Error('Dữ liệu giải nén quá lớn.')
      return true
    },
  })
  function xml(path: string) {
    if (!files[path]) throw Error('Thiếu thành phần Excel.')
    const text = new TextDecoder('utf-8', { fatal: true }).decode(files[path])
    if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('XML không được phép.')
    const doc = new DOMParser().parseFromString(text, 'application/xml')
    if (elements(doc, 'parsererror').length) throw Error('XML lỗi.')
    return doc
  }
  const sheet = elements(xml('xl/workbook.xml'), 'sheet')[0]
  const id =
    sheet &&
    Array.from(sheet.attributes).find((a) => a.localName === 'id')?.value
  const rel = elements(xml('xl/_rels/workbook.xml.rels'), 'Relationship').find(
    (r) => r.getAttribute('Id') === id,
  )
  const target = rel?.getAttribute('Target')
  if (!target || rel?.getAttribute('TargetMode') === 'External')
    throw Error('Không tìm thấy trang tính đầu tiên.')
  const doc = xml(
    target.startsWith('/')
      ? target.slice(1)
      : 'xl/' + target.replace(/^\.\//, ''),
  )
  const strings = files['xl/sharedStrings.xml']
    ? elements(xml('xl/sharedStrings.xml'), 'si').map(content)
    : []
  return readRows(doc, strings)
}
function* readRows(doc: Document, strings: string[]): Generator<RecordLine> {
  let line = 0
  for (const row of elements(doc, 'row')) {
    const next = Number(row.getAttribute('r') ?? line + 1)
    if (!Number.isSafeInteger(next) || next <= line)
      throw Error('Số dòng Excel không hợp lệ.')
    line = next
    const cells: string[] = [],
      numeric: number[] = []
    let error: string | undefined
    for (const c of elements(row, 'c')) {
      const ref = c.getAttribute('r')
      const index = ref
        ? /^[A-Z]\d+$/.test(ref)
          ? ref.charCodeAt(0) - 65
          : -1
        : cells.length
      if (index < 0 || cells[index] !== undefined) {
        error = 'Cột Excel không hợp lệ.'
        continue
      }
      const type = c.getAttribute('t') ?? 'n'
      const value = elements(c, 'v')[0]?.textContent?.trim() ?? ''
      if (type === 'n' && value) numeric.push(index)
      if (elements(c, 'f').length) error = 'Không nhận công thức.'
      else if (!['s', 'inlineStr', 'str', 'n'].includes(type))
        error = 'Kiểu ô không hợp lệ.'
      else if (
        type === 's' &&
        (!/^\d+$/.test(value) || strings[Number(value)] === undefined)
      )
        error = 'Chuỗi Excel không hợp lệ.'
      cells[index] =
        type === 's'
          ? (strings[Number(value)] ?? '')
          : type === 'inlineStr'
            ? content(c)
            : value
    }
    yield { line, cells, error, numeric }
  }
}
