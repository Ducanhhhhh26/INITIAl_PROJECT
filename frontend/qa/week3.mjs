/* global document, innerWidth, crypto */
import { createRequire } from 'node:module'
import { env } from 'node:process'
import { Buffer } from 'node:buffer'
import { readFileSync } from 'node:fs'
import console from 'node:console'
import { createServer } from 'vite'
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate'
import assert from 'node:assert/strict'

const { chromium } = createRequire(import.meta.url)('playwright-core')
assert(
  env.SF_QA_ID &&
    env.SF_QA_PASSWORD &&
    env.DEV_BACKEND_URL === 'http://127.0.0.1:8189',
)
const server = await createServer({
  server: { host: '127.0.0.1', port: 5189, hmr: false },
})
await server.listen()
let browser
try {
  browser = await chromium.launch({ executablePath: env.CHROME })
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
  page.setDefaultTimeout(7000)
  const id = env.SF_QA_ID,
    code = 'QA-' + id,
    barcode = '000' + id
  const button = (name) => page.getByRole('button', { name, exact: true })
  const go = async (path) => {
    await page.setViewportSize({ width: 1440, height: 950 })
    await page
      .locator('aside a[href="' + path + '"]:visible')
      .first()
      .click()
  }
  const login = async (name = 'staff-' + id) => {
    await page.fill('#username', name)
    await page.fill('#password', env.SF_QA_PASSWORD)
    await page.press('#password', 'Enter')
    await page.waitForSelector('tbody tr')
  }
  const logout = async () => {
    await page.click('button[aria-label="Tài khoản"]')
    await button('Đăng xuất').click()
    await page.waitForSelector('#username')
  }
  const widths = async () => {
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        page.url() + ' overflow ' + width,
      )
    }
    await page.setViewportSize({ width: 1440, height: 950 })
  }
  const row = page.locator('tbody tr').filter({ hasText: code })
  const stock = async (expected) => {
    await go('/inventory')
    await row.first().waitFor()
    assert.equal(
      await row.first().locator('td').nth(3).innerText(),
      String(expected),
    )
    await widths()
  }
  const select = () =>
    page
      .locator('main fieldset select')
      .first()
      .selectOption({ label: 'Kho QA ' + id + ' · KHO-QA-001' })
  const add = async (q) => {
    await page.fill('input[name=sku]', code)
    await page.fill('input[name=quantity]', String(q))
    await button('Thêm dòng').click()
  }
  const save = async () => {
    await button('Lưu nháp').click()
    await page.getByText('Đã lưu bản nháp.', { exact: true }).waitFor()
  }
  const post = async () => {
    page.once('dialog', (d) => d.accept())
    await button('Ghi sổ').click()
    await page.getByText(/^Đã ghi sổ ·/).waitFor()
    await page.locator('fieldset:enabled').waitFor()
  }
  await page.goto(server.resolvedUrls.local[0] + 'login')
  await login()
  if (!env.SF_RECHECK) {
    await go('/stock/in')
    await select()
    await button('Quét mã vạch').click()
    await page.getByPlaceholder('Quét hoặc nhập rồi nhấn Enter').fill(barcode)
    await page.getByPlaceholder('Quét hoặc nhập rồi nhấn Enter').press('Enter')
    await page.locator('strong').filter({ hasText: code }).first().waitFor()
    await button('Import Excel/CSV').click()
    const file = page.locator('input[type=file]')
    const csv = async (q) =>
      file.setInputFiles({
        name: 'qa.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('barcode,quantity\n' + barcode + ',' + q),
      })
    await csv(-1)
    await page.getByText(/Sửa các dòng lỗi/).waitFor()
    const apply = button('Xác nhận thêm vào phiếu')
    assert(await apply.isDisabled())
    await csv(9)
    await apply.click()
    await apply.waitFor({ state: 'hidden' })
    const zip = unzipSync(readFileSync('public/templates/supplyflow.xlsx'))
    const sheet = 'xl/worksheets/sheet1.xml'
    zip[sheet] = strToU8(
      strFromU8(zip[sheet])
        .replace('SKU-CTN-4030', code)
        .replace('SKU-ZBR-DS22', 'SF-00001-S'),
    )
    await file.setInputFiles({
      name: 'qa.xlsx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(zipSync(zip)),
    })
    await apply.click()
    await apply.waitFor({ state: 'hidden' })
    await widths()
    await button('Xóa SF-00001-S').click()
    await button('Nhập thủ công').click()
    await add(79)
    await save()
    const quantity = page.locator('input[value="99"]')
    await quantity.fill('100')
    await quantity.press('Enter')
    await save()
    const drafts = page.locator('main fieldset select').nth(1)
    const draftId = await drafts.inputValue()
    assert(draftId)
    await go('/inventory')
    await page.getByText(/SKU dưới định mức/).waitFor()
    assert.equal(await row.count(), 0)
    await logout()
    await login()
    await go('/stock/in')
    await drafts.selectOption(draftId)
    await page.locator('input[value="100"]').waitFor()
    page.once('dialog', (d) => d.dismiss())
    await button('Ghi sổ').click()
    // A second client saves the same lines first. The old form must survive 409.
    await page.evaluate(async (id) => {
      const { master } = await import('/src/api/master.ts')
      const doc = await master.inventory.source(id)
      await master.documents.save(doc, true)
    }, draftId)
    page.once('dialog', (d) => d.accept())
    await button('Ghi sổ').click()
    await page.getByText(/409 ·/).waitFor()
    await page.locator('input[value="100"]').waitFor()
    await button('Phiếu mới').click()
    await drafts.selectOption(draftId)
    await post()
    await stock(100)
    await go('/stock/in')
    await select()
    await add(50)
    await save()
    await post()
    await stock(150)
    await go('/stock/out')
    await select()
    await add(10)
    await widths()
    await save()
    await post()
  }
  await stock(140)
  await go('/stock/movements')
  const history = page.locator('.movement-log')
  await history.locator('input[type=search]').fill(code)
  const movements = history.locator('tbody tr').filter({ hasText: code })
  await movements.nth(2).waitFor()
  assert.equal(await movements.count(), 3)
  await widths()
  await movements.first().locator('button').first().click()
  await page.getByText('Người ghi sổ').waitFor()
  await page.keyboard.press('Escape')
  if (!env.SF_RECHECK) {
    const result = await page.evaluate(async () => {
      const { master } = await import('/src/api/master.ts')
      const [site] = (await master.warehouses.list({ page: 0, size: 1 })).items
      const [sku] = (
        await master.skus.list({ page: 0, size: 1, barcode: '00002' })
      ).items
      const input = (quantity, direction = 'IN') => ({
        warehouseId: site.id,
        direction,
        items: [{ skuId: sku.id, quantity }],
      })
      const status = async (promise) => {
        try {
          await promise
          return 201
        } catch (e) {
          return e.response?.status
        }
      }
      const bad = await Promise.all(
        [0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1].map((n) =>
          status(master.documents.save(input(n), false)),
        ),
      )
      const missing = input(1)
      missing.items[0].skuId = crypto.randomUUID()
      bad.push(await status(master.documents.save(missing, false)))
      bad.push(
        await status(
          master.documents.save(
            { ...input(1), warehouseId: crypto.randomUUID() },
            false,
          ),
        ),
      )
      const create = (n, d) => master.documents.save(input(n, d), false)
      const race = async (a, b) =>
        Promise.all([a, b].map((doc) => status(master.documents.post(doc))))
      const [first, second] = await Promise.all([create(5), create(3)])
      const separate = await race(first, second)
      const same = await create(2)
      const repeated = await race(same, same)
      const immutable = await status(master.documents.save(same, true))
      const out = await race(await create(7, 'OUT'), await create(7, 'OUT'))
      const params = { page: 0, size: 10, skuId: sku.id, warehouseId: site.id }
      const invalid = input(1, 'OUT')
      invalid.items.push({
        skuId: (await master.skus.list({ page: 0, size: 1, barcode: '00003' }))
          .items[0].id,
        quantity: 1,
      })
      const rollback = await master.documents.save(invalid, false)
      const insufficient = await status(master.documents.post(rollback))
      const draft = (await master.inventory.source(rollback.id)).status
      const balance = (await master.inventory.balances(params)).items[0].onHand
      const history = (await master.inventory.movements(params)).items
      return {
        insufficient,
        draft,
        bad,
        separate,
        repeated: repeated.sort(),
        immutable,
        out: out.sort(),
        balance,
        count: history.length,
      }
    })
    assert.deepEqual(result, {
      insufficient: 409,
      draft: 'DRAFT',
      bad: [422, 422, 422, 422, 422, 403],
      separate: [201, 201],
      repeated: [201, 409],
      immutable: 409,
      out: [201, 409],
      balance: 3,
      count: 4,
    })
    const source = await page.evaluate(async () => {
      const { master } = await import('/src/api/master.ts')
      return (await master.inventory.movements({ page: 0, size: 1 })).items[0]
        .stockDocumentId
    })
    for (const user of ['staff1', 'staff3']) {
      await logout()
      await login(user)
      const forbidden = await page.evaluate(async (id) => {
        const { master } = await import('/src/api/master.ts')
        try {
          await master.inventory.source(id)
          return 200
        } catch (error) {
          return error.response?.status
        }
      }, source)
      assert.equal(forbidden, 403)
    }
    await go('/stock/in')
    await page.getByText(/Không có kho hoạt động/).waitFor()
    console.log(
      'PASS REST validation, conflict, concurrency, reconciliation, rollback and warehouse scope',
    )
  }
  await logout()
  console.log(
    'PASS Week 3',
    id,
    env.SF_RECHECK ? 'restart' : 'barcode CSV XLSX DRAFT 100 +50 -10',
    '140 / 3 movements / 1440 768 390 320',
  )
} finally {
  await browser?.close()
  await server.close()
}
