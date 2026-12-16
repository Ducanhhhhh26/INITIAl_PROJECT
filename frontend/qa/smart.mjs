/* global File, fetch, sessionStorage */
// Run in an isolated Vite tab. All mutations are fixture-only and discarded with the tab.
export async function verify() {
  const { snapshot, setSession, ledger } = await import('/src/mocks/store.ts')
  const { skus } = await import('/src/mocks/products.ts')
  const { parseFile } = await import('/src/features/stockInput/files.ts')
  const { start, merge, save, preview } =
    await import('/src/features/stockInput/draft.ts')
  const db = snapshot()
  const [a, , , , , , , , , b] = db.skus
  const [site] = db.warehouses
  setSession(db.users[0].id)
  await skus.update(a.id, { ...a, barcode: ' 00017 ' })
  await skus.update(b.id, { ...b, barcode: '00018' })
  const results = {}
  async function test(id, fn) {
    try {
      if (!(await fn())) throw Error('assertion')
      results[id] = 'PASS'
    } catch (e) {
      results[id] = 'FAIL ' + e.message
    }
  }
  function fails(fn) {
    try {
      fn()
      return false
    } catch {
      return true
    }
  }
  async function rejects(fn) {
    try {
      await fn()
      return false
    } catch {
      return true
    }
  }
  await test('BC-05', () =>
    rejects(() =>
      skus.update(b.id, {
        ...snapshot().skus.find((s) => s.id === b.id),
        barcode: '00017',
      }),
    ))
  await test('BC-07', async () =>
    (await skus.list({ page: 0, size: 10, barcode: '00017' })).items[0]
      ?.barcode === '00017')
  setSession(db.users[1].id)
  const inbound = start('IN', site.id),
    out = start('OUT', site.id)
  const scan = (doc, barcode = '00017') =>
    merge(doc, [{ line: 1, barcode, quantity: '1' }])
  const row = (q, sku = a.code) => ({ line: 2, sku, quantity: String(q) })
  const qty = (d) => d.items.length === 1 && d.items[0].quantity
  const first = scan(inbound)
  await test('BC-01', () => qty(first) === 1)
  await test('BC-02', () =>
    qty(Array.from({ length: 10 }).reduce((d) => scan(d), inbound)) === 10)
  await test('BC-03', () => scan(first, '00018').items.length === 2)
  await test('BC-04', () =>
    fails(() => scan(first, 'missing')) &&
    fails(() => scan(first, '')) &&
    qty(first) === 1)
  const live = snapshot().skus.find((s) => s.id === a.id)
  live.active = false
  await test('BC-06', () => fails(() => scan(inbound)))
  live.active = true
  await test('BC-08', () => fails(() => scan(merge(out, [row(1240)]))))
  await test('BC-09', () =>
    qty(Array.from({ length: 200 }).reduce((d) => scan(d), inbound)) === 200)
  await test('BC-10', () => qty(scan(merge(inbound, [row(4)]))) === 5)
  await test('BC-11', () => fails(() => scan(start('IN', db.warehouses[2].id))))
  await test('BC-12', () =>
    ['POSTED', 'CANCELLED'].every((status) =>
      fails(() => scan({ ...first, status })),
    ))
  await test('guard', () => {
    site.active = false
    const blocked = fails(() => scan(first))
    site.active = true
    sessionStorage.setItem('sf.fault', '503')
    const fault = fails(() => scan(first))
    sessionStorage.removeItem('sf.fault')
    return fault && blocked && fails(() => scan(start('OUT', '')))
  })
  const csv = (s, name = 'test.csv') => parseFile(new File([s], name))
  const template = async (ext) =>
    parseFile(
      new File(
        [await (await fetch('/templates/supplyflow.' + ext)).blob()],
        'sample.' + ext,
      ),
    )
  await test('IM-01', async () =>
    merge(out, await template('xlsx')).items[1].quantity === 2)
  await test('IM-02', async () => {
    const rows = await csv(
      'sku,quantity\r\n\r\n"' + a.code + '","10"\n"AA,""BB",5',
    )
    return (
      rows[0].line === 3 &&
      rows[1].sku === 'AA,"BB' &&
      qty(merge(inbound, [rows[0]])) === 10
    )
  })
  await test('IM-03', async () =>
    qty(merge(inbound, await csv('\ufeffbarcode,quantity\n00017,5'))) === 5)
  await test('IM-04', async () =>
    (await rejects(() => csv('broken', 'bad.xlsx'))) &&
    (await rejects(() => csv('broken', 'bad.xls'))) &&
    (await rejects(() => csv('sku,quantity\n"oops'))))
  await test('IM-05', () => rejects(() => csv('sku\nx')))
  await test('IM-06', () =>
    fails(() => merge(first, [row(1, 'unknown')])) &&
    fails(() => merge(first, [{ ...row(1), barcode: '00018' }])))
  await test('IM-07', () =>
    [0, -1].every((n) => fails(() => merge(first, [row(n)]))))
  await test('IM-08', () =>
    ['NaN', 'Infinity', '1.2', '1e2', '9007199254740992'].every((n) =>
      fails(() => merge(first, [row(n)])),
    ))
  const batch = [row(10), row(20), row(5)]
  await test('IM-09', () => qty(merge(inbound, batch)) === 35)
  await test('IM-10', () =>
    preview(scan(out), [row(620), row(620)]).errors.length === 2)
  await test('IM-11', () =>
    fails(() => merge(first, [row(2), row(-1)])) && qty(first) === 1)
  await test('IM-13', () => qty(merge(first, batch)) === 36)
  await test('IM-15', async () =>
    (await rejects(() => csv('sku,quantity\n' + 'x,1\n'.repeat(5001)))) &&
    (await rejects(() => csv('x'.repeat(5242881)))) &&
    (await csv('sku,quantity\n' + 'x,1\n'.repeat(5000))).length === 5000)
  await test('IM-16', () => {
    const { signature } = preview(out, batch)
    live.version++
    const stale = fails(() => merge(out, batch, signature))
    live.version--
    const balance = ledger.balances.find(
      (r) => r.warehouseId === site.id && r.skuId === a.id,
    )
    const before = balance.onHand
    balance.onHand = 1
    const low = fails(() => merge(out, batch, signature))
    balance.onHand = before
    setSession(db.users[2].id)
    const denied = fails(() => merge(out, batch, signature))
    setSession(db.users[1].id)
    return stale && low && denied && !out.items.length
  })
  await test('IM-17', async () =>
    JSON.stringify(await template('xlsx')) ===
    JSON.stringify(await template('csv')))
  await test('DRAFT', () => {
    const prior = JSON.stringify([ledger.movements, ledger.balances])
    const d = save(first)
    return (
      save(scan(d)).version === 2 &&
      fails(() => save(d)) &&
      prior === JSON.stringify([ledger.movements, ledger.balances])
    )
  })
  await test('XLSX types', async () => {
    const { unzipSync, zipSync, strToU8 } = await import('fflate')
    const files = unzipSync(
      new Uint8Array(
        await (await fetch('/templates/supplyflow.xlsx')).arrayBuffer(),
      ),
    )
    files['xl/sharedStrings.xml'] = strToU8(
      '<sst><si><t>barcode</t></si><si><t>quantity</t></si><si><t>00017</t></si></sst>',
    )
    files['xl/worksheets/sheet1.xml'] = strToU8(
      '<worksheet><sheetData><row r="1"><c t="s"><v>0</v></c><c t="s"><v>1</v></c></row><row r="5"><c t="s"><v>2</v></c><c><v>3</v></c></row><row r="9"><c t="s"><v>2</v></c><c><f>1+1</f><v>2</v></c></row><row r="10"><c><v>17</v></c><c><v>1</v></c></row></sheetData></worksheet>',
    )
    const rows = await csv(zipSync(files), 'test.xlsx')
    return (
      rows[0].line === 5 &&
      qty(merge(start('IN', site.id), [rows[0]])) === 3 &&
      rows[1].line === 9 &&
      rows[1].error.includes('công thức') &&
      rows[2].error.includes('văn bản')
    )
  })
  return results
}
