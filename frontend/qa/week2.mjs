import { createRequire } from 'node:module'
import process, { env } from 'node:process'
import console from 'node:console'
import { URL } from 'node:url'
import { createServer } from 'vite'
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
  page.setDefaultTimeout(5000)
  page.on('response', (r) => {
    if (r.url().includes('/api/v1/'))
      console.log(r.request().method(), new URL(r.url()).pathname, r.status())
  })
  const btn = (text) =>
    page.locator('button:visible').filter({ hasText: text }).first()
  const click = (text) => btn(text).click()
  const go = (path) =>
    page
      .locator('aside a[href="' + path + '"]:visible')
      .first()
      .click()
  async function login(name) {
    await page.fill('#username', name)
    await page.fill('#password', env.SF_QA_PASSWORD)
    await page.press('#password', 'Enter')
    await page.waitForSelector('tbody tr')
  }
  async function logout() {
    await page.click('button[aria-label="Tài khoản"]')
    await click('Đăng xuất')
    await page.waitForSelector('#username')
  }
  async function save(fields) {
    for (const [key, value] of Object.entries(fields))
      await page.fill('dialog[open] input[name="' + key + '"]', value)
    await click('Lưu')
    await page.waitForSelector('dialog[open]', { state: 'hidden' })
  }
  await page.goto(server.resolvedUrls.local[0] + 'login')
  const id = env.SF_QA_ID
  const product = 'QA-' + id,
    warehouse = 'Kho QA ' + id,
    staff = 'staff-' + id,
    barcode = '000' + id
  const search = async () => {
    await page.getByPlaceholder('Tìm sản phẩm, SKU hoặc mã vạch').fill(product)
    await page
      .locator('tbody')
      .getByText(product, { exact: true })
      .first()
      .click()
  }
  await login('admin')
  await page.getByText('Dữ liệu REST', { exact: true }).first().waitFor()
  const firstCode = await page.locator('main tbody tr td').first().innerText()
  assert.match(firstCode, /^SP-\d{5,}$/)
  const productSearch = page.getByPlaceholder('Tìm sản phẩm, SKU hoặc mã vạch')
  await productSearch.fill(firstCode.toLowerCase())
  await page
    .locator('main aside')
    .getByText(firstCode, { exact: true })
    .waitFor()
  assert.equal(await page.locator('main tbody tr').count(), 1)
  await productSearch.fill('')
  if (!env.SF_RECHECK) {
    await click('Thêm sản phẩm')
    await save({ name: product })
    await search()
    await click('Thêm SKU')
    await save({ code: product, unit: 'pcs', barcode })
    await search()
    await click('Thêm SKU')
    await page.fill('dialog[open] input[name=code]', product + '-dup')
    await page.fill('dialog[open] input[name=unit]', 'pcs')
    await page.fill('dialog[open] input[name=barcode]', barcode)
    await click('Lưu')
    await page.getByText('Mã vạch đã tồn tại.').waitFor()
    assert.equal(
      await page.inputValue('dialog[open] input[name=barcode]'),
      barcode,
    )
    await click('Hủy')
    await go('/warehouses')
    await click('Thêm kho hàng')
    await page.check('dialog[open] input[name=active]')
    await save({ name: warehouse, regionCode: 'qa', address: 'QA 01' })
    await page
      .getByPlaceholder('Tìm tên, mã kho hoặc địa chỉ')
      .fill('kho-qa-001')
    const detail = page.locator('main aside')
    await detail.getByText('QA 01').waitFor()
    await detail.getByText('Đang hoạt động').waitFor()
    await detail.getByLabel('Chỉnh sửa kho').click()
    await save({ address: 'QA 02' })
    await detail.getByText('QA 02').waitFor()
    await click('Thêm kho hàng')
    await save({ name: 'QA pagination', regionCode: 'qa' })
    await detail.getByText('KHO-QA-002', { exact: true }).waitFor()
    await detail.getByText('QA pagination', { exact: true }).waitFor()
    await go('/users')
    await click('Thêm người dùng')
    await page.getByLabel(warehouse + ' · KHO-QA-001', { exact: true }).check()
    await save({ username: staff, password: env.SF_QA_PASSWORD })
    await logout()
    await login(staff)
    assert.equal(await btn('Thêm sản phẩm').count(), 0)
    const denied = await page.evaluate(async () => {
      const { master } = await import('/src/api/master.ts')
      try {
        await master.products.create({ name: 'Forbidden QA' })
        return 201
      } catch (error) {
        return error.response?.status
      }
    })
    assert.equal(denied, 403)
    await go('/warehouses')
    await page.getByText(warehouse, { exact: true }).first().waitFor()
    assert.equal(await page.locator('tbody tr').count(), 1)
    await logout()
    await login('admin')
  }
  await search()
  await page.getByText(barcode, { exact: false }).first().waitFor()
  await logout()
  console.log('PASS', id)
} catch (error) {
  console.error(String(error).replaceAll(env.SF_QA_PASSWORD, '[hidden]'))
  process.exitCode = 1
} finally {
  await browser?.close()
  await server.close()
}
