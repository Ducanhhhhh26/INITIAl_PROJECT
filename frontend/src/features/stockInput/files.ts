import type { InputRow } from './draft'
import { worksheet } from './xlsx'
export const limits = { bytes: 5 * 1024 * 1024, rows: 5000 }
export type RecordLine = {
  line: number
  cells: string[]
  numeric?: number[]
  error?: string
}
function* csv(text: string): Generator<RecordLine> {
  let cells: string[] = [],
    field = '',
    quoted = false,
    closed = false,
    line = 1,
    start = 1
  for (let i = 0; i <= text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          quoted = false
          closed = true
        }
      } else if (c === undefined) throw Error('Thiếu dấu nháy ở dòng ' + start)
      else {
        if (c === '\n' || (c === '\r' && text[i + 1] !== '\n')) line++
        field += c
      }
    } else if (c === ',' || c === '\n' || c === '\r' || c === undefined) {
      cells.push(field.trim())
      field = ''
      closed = false
      if (c === ',') {
        if (cells.length > 100) throw Error('Quá nhiều cột tại dòng ' + start)
        continue
      }
      yield { line: start, cells }
      cells = []
      if (c === '\r' && text[i + 1] === '\n') i++
      start = ++line
    } else if (c === '"' && !field.trim() && !closed) {
      quoted = true
      field = ''
    } else if (c === '"' || (closed && c.trim()))
      throw Error('CSV sai dấu nháy tại dòng ' + line)
    else field += c
  }
}
export async function parseFile(file: File): Promise<InputRow[]> {
  if (file.size > limits.bytes)
    throw Error('Tệp vượt giới hạn ' + limits.bytes / 1048576 + ' MB.')
  if (!/\.(csv|xlsx)$/i.test(file.name))
    throw Error('Chỉ nhận .xlsx hoặc .csv.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  let lines: Iterable<RecordLine>
  try {
    if (/\.csv$/i.test(file.name)) {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes)
      if (text.includes('\0')) throw Error()
      lines = csv(text)
    } else lines = worksheet(bytes)
  } catch (e) {
    throw Error(
      'Không đọc được tệp. ' + (e instanceof Error ? e.message : ''),
      { cause: e },
    )
  }
  let header: string[] | undefined
  const rows: InputRow[] = []
  for (const { cells, line, error, numeric } of lines) {
    if (!error && !cells.some(Boolean)) continue
    if (!header) {
      header = cells.map((c) => c.toLowerCase())
      if (
        error ||
        !header.includes('quantity') ||
        !(header.includes('sku') || header.includes('barcode')) ||
        new Set(header).size !== header.length ||
        header.some((h) => !['sku', 'barcode', 'quantity'].includes(h))
      )
        throw Error(
          'Dòng ' + line + ' cần tiêu đề sku và/hoặc barcode, cùng quantity.',
        )
      continue
    }
    if (rows.length >= limits.rows)
      throw Error('Tối đa ' + limits.rows + ' dòng dữ liệu.')
    rows.push({
      line,
      sku: cells[header.indexOf('sku')],
      barcode: cells[header.indexOf('barcode')],
      quantity: cells[header.indexOf('quantity')] ?? '',
      error:
        error ||
        (numeric?.includes(header.indexOf('barcode'))
          ? 'Định dạng cột barcode là văn bản để giữ số 0 đầu mã.'
          : undefined) ||
        (cells.slice(header.length).some(Boolean)
          ? 'Dư cột dữ liệu.'
          : undefined),
    })
  }
  if (!rows.length) throw Error('Tệp không có dữ liệu.')
  return rows
}
