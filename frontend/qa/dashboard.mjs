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
  page.setDefaultTimeout(9000)
  const link = page.locator('aside a[href="/dashboard"]:visible').first()
  async function login(user) {
    await page.goto(server.resolvedUrls.local[0] + 'login')
    await page.fill('#username', user)
    await page.fill('#password', env.SF_QA_PASSWORD)
    await page.press('#password', 'Enter')
    await page.waitForSelector('tbody tr')
  }
  const response = () =>
    page
      .waitForResponse(
        (r) => r.url().includes('/api/v1/dashboards') && r.status() === 200,
      )
      .then((r) => r.json())
  const widths = async () => {
    for (const width of [1440, 768, 390, 320]) {
      await page.setViewportSize({ width, height: 900 })
      assert(
        await page.evaluate(
          () =>
            globalThis.document.documentElement.scrollWidth <=
            globalThis.innerWidth,
        ),
        'overflow ' + width,
      )
    }
    await page.setViewportSize({ width: 1440, height: 950 })
  }
  await login('manager1')
  const first = response()
  await link.click()
  const data = await first
  assert.equal(data.warehouseCount, 2)
  const site = data.warehouses.find((w) => w.name === 'Kho Hà Nội')
  assert.equal(site.postedDocumentCount, 3)
  assert.equal(site.inbound, 2)
  assert.equal(site.outbound, 1)
  assert.equal(data.purchaseOrders.RECEIVED, 1)
  assert.equal(data.recent.length, 3)
  assert.equal(data.counts.lowStockSkuCount, 1)
  assert.equal(data.alerts[0].min, 121)
  assert.equal(data.alerts[0].qty, 120)
  assert.equal(data.topProducts[0].movementCount, 3)
  assert.equal(data.inventory[0].quantity, '120')
  assert.equal(
    data.trend.reduce(
      (sum, d) => sum + Number(d.inbound) - Number(d.outbound),
      0,
    ),
    120,
  )
  await page.getByText('2 nhập · 1 xuất').waitFor()
  const chart = page.getByRole('img', { name: /Biểu đồ cột/ })
  await chart.waitFor()
  const bars = await chart.locator('g title').allTextContents()
  assert.equal(bars.length, 7)
  const totals = [0, 0]
  for (const title of bars) {
    const match = title.match(/Nhập (\d+) · Xuất (\d+)/)
    assert(match)
    totals[0] += Number(match[1])
    totals[1] += Number(match[2])
  }
  assert.deepEqual(totals, [150, 30])
  await page.locator('article').getByText('120', { exact: true }).waitFor()
  await widths()
  const filter = page.getByLabel('Lọc theo kho')
  const next = response()
  await filter.selectOption(site.warehouseId)
  assert.equal((await next).warehouseCount, 1)
  await page.getByLabel('Khoảng thời gian').selectOption('custom')
  await page.getByLabel('Từ ngày').fill('2020-01-01')
  await page.getByLabel('Đến ngày').fill('2020-01-02')
  await page.getByText('Chưa có biến động trong kỳ.').waitFor()
  await page.locator('article').getByText('120', { exact: true }).waitFor()
  await widths()
  await page.route('**/api/v1/dashboards*', (route) =>
    route.fulfill({ status: 503 }),
  )
  await page.getByLabel('Làm mới').click()
  await page.getByRole('alert').filter({ hasText: '503' }).waitFor()
  await page.unroute('**/api/v1/dashboards*')
  await page.getByRole('button', { name: 'Thử lại' }).click()
  await page.locator('article').getByText('120', { exact: true }).waitFor()
  await login('admin')
  const summary = response()
  await link.click()
  const admin = await summary
  assert.equal(admin.recent.length + admin.alerts.length, 0)
  assert(admin.warehouseCount > 2)
  await page.getByText('Tồn hiện tại theo đơn vị').waitFor()
  await widths()
  await login('staff1')
  assert.equal(await link.count(), 0)
  const status = await page.evaluate(async () => {
    const { currentSession } = await import('/src/api/master.ts')
    const { services } = await import('/src/api/services.ts')
    try {
      await services.dashboard(currentSession, {})
      return 200
    } catch (e) {
      return e.response?.status
    }
  })
  assert.equal(status, 403)
  console.log(
    'PASS Dashboard REST 150 - 30 = 120, scoped PO, roles, dates, retry, responsive',
    env.SF_RECHECK ? 'restart' : 'initial',
  )
} finally {
  await browser?.close()
  await server.close()
}
