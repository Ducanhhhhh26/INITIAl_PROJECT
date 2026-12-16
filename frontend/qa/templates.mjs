import { writeFileSync } from 'node:fs'
import { zipSync, strToU8 } from 'fflate'
const rows = [
  ['sku', 'quantity'],
  ['SKU-CTN-4030', 10],
  ['SKU-ZBR-DS22', 2],
]
const base = 'public/templates/supplyflow.'
writeFileSync(
  base + 'csv',
  '\ufeff' + rows.map((r) => r.join(',')).join('\r\n') + '\r\n',
)
const ns = 'http://schemas.openxmlformats.org'
const rel = ns + '/officeDocument/2006/relationships'
const main = ns + '/spreadsheetml/2006/main'
const relationships = (type, target) =>
  strToU8(
    `<Relationships xmlns="${ns}/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`,
  )
const sheet = rows
  .map(
    (r, i) =>
      `<row r="${i + 1}">${r.map((v, j) => `<c r="${j ? 'B' : 'A'}${i + 1}" ${typeof v === 'number' ? `t="n"><v>${v}</v>` : `t="inlineStr"><is><t>${v}</t></is>`}</c>`).join('')}</row>`,
  )
  .join('')
writeFileSync(
  base + 'xlsx',
  zipSync({
    '[Content_Types].xml': strToU8(
      `<Types xmlns="${ns}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    '_rels/.rels': relationships('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': strToU8(
      `<workbook xmlns="${main}" xmlns:r="${rel}"><sheets><sheet name="SupplyFlow" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    'xl/_rels/workbook.xml.rels': relationships(
      'worksheet',
      'worksheets/sheet1.xml',
    ),
    'xl/worksheets/sheet1.xml': strToU8(
      `<worksheet xmlns="${main}"><sheetData>${sheet}</sheetData></worksheet>`,
    ),
  }),
)
