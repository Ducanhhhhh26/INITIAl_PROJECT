import { createRequire } from 'node:module'
import { env } from 'node:process'
import console from 'node:console'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
const { chromium } = createRequire(import.meta.url)('playwright-core')
assert(env.SF_QA_PASSWORD && env.DEV_BACKEND_URL === 'http://127.0.0.1:8189')
const server = await createServer({
  server: { host: '127.0.0.1', port: 5189, hmr: false },
})
await server.listen()
let browser
try {
  browser = await chromium.launch({ executablePath: env.CHROME })
  const page = await browser.newPage({ viewport: { width: 1440, height: 950 } })
  page.setDefaultTimeout(8000)
  page.on('dialog', (d) => d.accept())
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  async function login(user, path = '/purchase-orders') {
    await page.goto(server.resolvedUrls.local[0] + 'login')
    await page.fill('#username', user)
    await page.fill('#password', env.SF_QA_PASSWORD)
    await page.press('#password', 'Enter')
    await page.waitForSelector('tbody tr')
    await page
      .locator('aside a[href="' + path + '"]:visible')
      .first()
      .click()
  }
  if (!env.SF_RECHECK) {
    await login('admin', '/suppliers')
    await page.locator('main input[name=name]').fill('QA Supplier')
    await click('Thêm nhà cung cấp')
    await page.getByText('QA Supplier', { exact: true }).waitFor()
    await page.evaluate(async () => {
      const { master } = await import('/src/api/master.ts')
      const users = (await master.users.list({ size: 100, page: 0 })).items
      const maker = users.find((u) => u.username === 'manager1')
      const reviewer = users.find((u) => u.username === 'manager2')
      await master.users.update(reviewer.id, {
        role: 'MANAGER',
        locked: false,
        warehouseIds: [
          ...new Set([...reviewer.warehouseIds, ...maker.warehouseIds]),
        ],
        version: reviewer.version,
      })
      const refreshed = await master.users.get(reviewer.id)
      if (!maker.warehouseIds.some((id) => refreshed.warehouseIds.includes(id)))
        throw Error('QA warehouse missing')
    })
    await login('manager1')
    await page.selectOption('select[name=warehouse]', {
      label: 'Kho Hà Nội · KHO-HN-001',
    })
    await page.selectOption('select[name=supplier]', {
      label: 'QA Supplier · NCC-00001',
    })
    await click('Thêm dòng')
    await page
      .getByLabel('SKU dòng 1')
      .selectOption({ label: 'SF-00001-S · Cái' })
    await page.getByLabel('Số lượng dòng 1').fill('100')
    await click('Lưu nháp')
    await page.getByText('Nháp', { exact: true }).click()
    await click('Trình duyệt')
    await page.getByText('Chờ duyệt', { exact: true }).waitFor()
    await login('manager2')
    await page.getByText('Chờ duyệt', { exact: true }).click()
    await click('Duyệt đơn')
    await page.getByText('Đã duyệt', { exact: true }).waitFor()
    await login('staff1')
    await page.getByText('Đã duyệt', { exact: true }).click()
    assert.equal(await page.locator('select[name=supplier]').count(), 0)
    await click('Nhận đủ hàng')
    await page.getByText(/Đã nhập kho/).waitFor()
  }
  await login('manager1')
  await page.getByText('Đã nhận', { exact: true }).click()
  assert.equal(await page.getByLabel('Số lượng dòng 1').inputValue(), '100')
  const go = async (path) =>
    page
      .locator('aside a[href="' + path + '"]:visible')
      .first()
      .click()
  if (!env.SF_RECHECK) {
    for (const [path, amount] of [
      ['/stock/in', '50'],
      ['/stock/out', '30'],
    ]) {
      await go(path)
      await page
        .locator('main fieldset select')
        .first()
        .selectOption({ label: 'Kho Hà Nội · KHO-HN-001' })
      await page.fill('input[name=sku]', 'SF-00001-S')
      await page.fill('input[name=quantity]', amount)
      await click('Thêm dòng')
      await click('Lưu nháp')
      await page.getByText('Đã lưu bản nháp.', { exact: true }).waitFor()
      await click('Ghi sổ')
      await page.getByText(/^Đã ghi sổ ·/).waitFor()
      await page.locator('fieldset:enabled').waitFor()
    }
  }
  await go('/inventory')
  const row = page.locator('tbody tr').filter({ hasText: 'SF-00001-S' })
  await row.waitFor()
  assert.equal(await row.locator('td').nth(3).innerText(), '120')
  await page.getByLabel('Lịch sử SF-00001-S').click()
  await page.waitForURL(
    (url) =>
      url.searchParams.has('skuId') && !url.searchParams.has('warehouseId'),
  )
  const movements = page
    .locator('.movement-log tbody tr')
    .filter({ hasText: 'SF-00001-S' })
  await movements.nth(2).waitFor()
  assert.equal(await movements.count(), 3)
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 })
    assert(
      await page.evaluate(
        () =>
          globalThis.document.documentElement.scrollWidth <=
          globalThis.innerWidth,
      ),
    )
  }
  console.log(
    'PASS PO +100 +50 -30 = 120, 3 movements',
    env.SF_RECHECK ? 'restart' : 'receipt',
  )
} finally {
  await browser?.close()
  await server.close()
}
