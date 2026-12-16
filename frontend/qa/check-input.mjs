/* global document, innerWidth */
import console from 'node:console'
import { env } from 'node:process'
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const { chromium } = createRequire(import.meta.url)('playwright-core')
const browser = await chromium.launch({ executablePath: env.CHROME })
const base = env.SF_URL ?? 'http://127.0.0.1:5173'
try {
  const isolated = await browser.newPage()
  await isolated.goto(base)
  const results = await isolated.evaluate(async () =>
    (await import('/qa/smart.mjs')).verify(),
  )
  console.log(results)
  await isolated.close()
  const admin = await browser.newPage()
  admin.setDefaultTimeout(5000)
  await admin.goto(base)
  await admin.evaluate(() =>
    globalThis.sessionStorage.setItem('supplyflow.preview', 'active'),
  )
  await admin.goto(base + '/products')
  await admin.getByLabel('Sửa SKU-CTN-4030', { exact: true }).click()
  assert(await admin.locator('[name=code]').evaluate((el) => el.readOnly))
  await admin.locator('[name=barcode]').fill(' 00017 ')
  await admin.getByRole('button', { name: 'Lưu', exact: true }).click()
  await admin.getByText('Mã vạch · 00017').waitFor()
  await admin.locator('main input').first().fill('00017')
  assert.equal(await admin.locator('main tbody tr').count(), 1)
  await admin.goto(base + '/stock/in')
  await admin.getByText(/403 ·/).waitFor()
  console.log('PASS admin barcode edit, trim, search, route guard')
  await admin.close()
  for (const width of [1440, 768, 390, 320]) {
    for (const direction of ['in', 'out']) {
      const page = await browser.newPage({ viewport: { width, height: 900 } })
      page.setDefaultTimeout(5000)
      page.on('pageerror', (e) => console.error(e.message))
      await page.goto(base)
      await page.evaluate(async () => {
        const { snapshot, setSession } = await import('/src/mocks/store.ts')
        const { skus } = await import('/src/mocks/products.ts')
        const db = snapshot()
        setSession(db.users[0].id)
        await skus.update(db.skus[0].id, { ...db.skus[0], barcode: '00017' })
        setSession(db.users[1].id)
      })
      await page.goto(base + '/stock/' + direction)
      const main = page.locator('main')
      const click = (text) =>
        main.getByRole('button', { name: text, exact: true }).click()
      const quantity = main.locator('section').last().locator('input').first()
      async function checkWidth() {
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          true,
        )
      }
      await main.locator('select').first().selectOption({ index: 1 })
      await main.locator('[name=sku]').fill('SKU-CTN-4030')
      await click('Thêm dòng')
      await click('Quét mã vạch')
      const scanner = main.getByPlaceholder('Quét hoặc nhập rồi nhấn Enter')
      await scanner.waitFor()
      for (let i = 0; i < 10; i++) {
        await page.keyboard.insertText('00017')
        await page.keyboard.press('Enter')
      }
      assert.equal(await quantity.inputValue(), '11')
      assert(
        await scanner.evaluate(
          (el) => el === document.activeElement && !el.value,
        ),
      )
      await checkWidth()
      await click('Import Excel/CSV')
      const picker = main.locator('[type=file]')
      await picker.evaluate((el) => {
        const transfer = new globalThis.DataTransfer()
        transfer.items.add(
          new globalThis.File(
            ['sku,quantity\nSKU-CTN-4030,10\nUNKNOWN,3'],
            'mixed.csv',
          ),
        )
        el.dispatchEvent(
          new globalThis.DragEvent('drop', {
            bubbles: true,
            cancelable: true,
            dataTransfer: transfer,
          }),
        )
      })
      await main.getByText(/1 hợp lệ · 1 lỗi/).waitFor()
      assert(await main.getByText('Xác nhận thêm vào phiếu').isDisabled())
      assert.equal(await quantity.inputValue(), '11')
      await click('Hủy')
      for (const ext of ['csv', 'xlsx']) {
        const [download] = await Promise.all([
          page.waitForEvent('download'),
          main.getByText(ext.toUpperCase(), { exact: true }).click(),
        ])
        await picker.setInputFiles({
          name: 'sample.' + ext,
          mimeType: 'application/octet-stream',
          buffer: await (
            await import('node:fs/promises')
          ).readFile(await download.path()),
        })
        await main.getByText(/2 hợp lệ/).waitFor()
        await checkWidth()
        assert.equal(await quantity.inputValue(), '11')
        if (ext === 'csv') {
          await click('Hủy')
          assert.equal(await quantity.inputValue(), '11')
        }
      }
      await main.getByText('Xác nhận thêm vào phiếu').evaluate((el) => {
        el.click()
        el.click()
      })
      assert.equal(await quantity.inputValue(), '21')
      await quantity.fill('23')
      await quantity.press('Enter')
      await main.getByLabel('Xóa SKU-ZBR-DS22').click()
      await click('Lưu nháp')
      await main.getByText('Đã lưu bản nháp.').waitFor()
      await page.reload()
      await main.locator('select').nth(1).selectOption({ index: 1 })
      assert.equal(await quantity.inputValue(), '23')
      assert.equal(
        await main.locator('section').last().locator('input').count(),
        1,
      )
      if (direction === 'out') await main.getByText(/Sau xuất 1217/).waitFor()
      await checkWidth()
      console.log(
        width,
        direction,
        'PASS IM-12 IM-14 IM-17 keyboard manual edit delete save reopen layout',
      )
      await page.close()
    }
  }
  assert(Object.values(results).every((r) => r === 'PASS'))
} finally {
  await browser.close()
}
