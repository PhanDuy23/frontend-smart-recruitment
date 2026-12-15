/* Run with the FE dev server and the local synthetic PostgreSQL fixture available. */
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { spawn } = require('node:child_process')
const { createInterface } = require('node:readline')
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright')
const backend = path.resolve(__dirname, '../../backend-smart-recruitment')
const phase2 = process.env.OPS_PHASE2_E2E === '1'
const design = process.env.OPS_UI_REVIEW === '1'
const output = path.resolve(
  __dirname,
  design
    ? '../../docs/AI/images/operations-ui-review'
    : phase2
      ? '../../docs/AI/images/operations-v2-phase2'
      : '../../docs/AI/images/operations-v2-phase1',
)
const id = (n) => '00000000-0000-0000-0000-' + n.toString(16).padStart(12, '0')
async function run() {
  const py = spawn(
    process.env.PYTHON ||
      path.join(
        backend,
        '.venv',
        process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python',
      ),
    ['-X', 'utf8', 'tests/process_intelligence/operations_browser_api.py'],
    {
      cwd: backend,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'inherit'],
      env: {
        ...process.env,
        PYTHONPATH: [path.join(backend, 'src'), backend].join(path.delimiter),
      },
    },
  )
  const pending = new Map()
  let seq = 0,
    browser
  const exit = new Promise((resolve) => py.once('exit', resolve))
  function api(method, path, body) {
    const id = ++seq
    return new Promise((resolve) => {
      pending.set(id, resolve)
      py.stdin.write(JSON.stringify({ id, method, path, body }) + '\n')
    })
  }
  const ready = new Promise((resolve, reject) => {
    py.once('error', reject)
    py.once('exit', (code) => reject(new Error('Test API stopped: ' + code)))
    createInterface({ input: py.stdout }).on('line', (line) => {
      if (!line.startsWith('OPS ')) return
      const r = JSON.parse(line.slice(4))
      if (r.ready) resolve()
      else {
        pending.get(r.id)(r)
        pending.delete(r.id)
      }
    })
  })
  try {
    await ready
    browser = await chromium.launch({
      channel: process.env.BROWSER_CHANNEL || 'msedge',
      headless: true,
    })
    const page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      locale: 'vi-VN',
    })
    const user = {
      id: id(4),
      name: 'HR Manager',
      role: { id: 3, name: 'hr_manager' },
      is_active: true,
      must_change_password: false,
    }
    await page.addInitScript((u) => {
      localStorage.setItem('API_APP_AT', JSON.stringify('test'))
      localStorage.setItem('API_APP_USER', JSON.stringify(u))
      localStorage.setItem('sr_app_theme', 'light')
    }, user)
    let created
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.route('**/api/v1/**', async (route) => {
      const req = route.request(),
        u = new URL(req.url())
      if (
        u.pathname.includes('/process-intelligence/') ||
        u.pathname.includes('/recruitment-sessions')
      ) {
        const response = await api(
          req.method(),
          u.pathname + u.search,
          req.postDataJSON(),
        )
        if (phase2 && response.json.data?.result?.findings?.length)
          console.log(
            'Verified investigation',
            JSON.stringify({
              status: response.json.data.status,
              tools: response.json.data.result.steps.map((s) => s.tool),
              findings: response.json.data.result.findings.map((f) => [
                f.hypothesis,
                f.status,
                f.evidence_ref,
              ]),
              tokens: response.json.data.result.tokens,
              ms: response.json.data.result.elapsed_ms,
            }),
          )
        if (
          response.status >= 400 &&
          !(
            u.pathname.endsWith('/operations/signals') &&
            response.status === 503
          )
        )
          errors.push(
            [
              req.method(),
              u.pathname,
              response.status,
              JSON.stringify(response.json),
            ].join(' '),
          )
        if (req.method() === 'POST' && response.status === 201)
          created = response.json.data
        return route.fulfill({ status: response.status, json: response.json })
      }
      return route.fulfill({
        json: { data: u.pathname.endsWith('/auth/me') ? user : [] },
      })
    })
    const url =
      (process.env.FE_URL || 'http://127.0.0.1:3000') +
      '/dashboard?section=process'
    page.setDefaultTimeout(15000)
    await page.goto(url)
    if (design) {
      fs.mkdirSync(output, { recursive: true })
      const { pathToFileURL } = require('node:url')
      const prototype = await browser.newPage({
        viewport: { width: 1440, height: 960 },
      })
      await prototype.goto(
        pathToFileURL(
          path.resolve(
            backend,
            '../docs/AI/recruitment-operations-prototype-v2.html',
          ),
        ).href,
      )
      await prototype.screenshot({
        path: path.join(output, '00-prototype.png'),
      })
      await prototype
        .getByRole('button', { name: 'Điều phối HR', exact: true })
        .click()
      await prototype.screenshot({
        path: path.join(output, '00-prototype-hr.png'),
      })
      await prototype.close()
      await page.getByRole('heading', { name: 'Tình trạng phiên' }).waitFor()
      await page
        .getByRole('button', { name: /Kỹ sư tích hợp.*Điểm nghẽn/ })
        .click()
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({
        path: path.join(output, '01-giam-sat.png'),
        fullPage: true,
      })
      await page
        .getByRole('button', { name: 'Điều phối HR', exact: true })
        .click()
      await page.getByRole('heading', { name: 'Danh sách HR' }).waitFor()
      await page.screenshot({
        path: path.join(output, '02-dieu-phoi-hr.png'),
        fullPage: true,
      })
      await page
        .getByRole('button', { name: 'Giám sát tuyển dụng', exact: true })
        .click()
    }
    if (phase2) {
      fs.mkdirSync(output, { recursive: true })
      await page
        .getByRole('button', { name: /Kỹ sư tích hợp.*Điểm nghẽn/ })
        .click()
      await page.getByText(/Tiếp nhận · Điểm nghẽn · chờ kéo dài/).waitFor()
      await page.screenshot({
        path: path.join(
          output,
          design ? '02a-chi-tiet.png' : '01-diem-nghen.png',
        ),
      })
      await page
        .getByRole('button', { name: 'Điều tra bằng AI', exact: true })
        .click()
      if (design) {
        await page.getByRole('dialog', { name: 'Điều tra bằng AI' }).waitFor()
        await page.screenshot({ path: path.join(output, '02-dieu-tra.png') })
        await page.keyboard.press('Escape')
      } else {
        await page.getByRole('button', { name: 'Bắt đầu điều tra' }).click()
        await page
          .getByRole('heading', { name: 'Kết luận kiểm chứng được' })
          .waitFor({ timeout: 90000 })
        await page
          .getByRole('heading', { name: 'Kết luận kiểm chứng được' })
          .evaluate((heading) =>
            heading.scrollIntoView({ block: 'start', behavior: 'instant' }),
          )
        await page.screenshot({ path: path.join(output, '02-dieu-tra.png') })
        await page
          .getByRole('button', { name: 'Xem phương án điều phối', exact: true })
          .click()
      }
      if (design)
        await page
          .getByRole('button', { name: 'Xem phương án bàn giao', exact: true })
          .click()
      await page.getByLabel('HR nhận phiên').waitFor()
      assert.equal(await page.getByLabel('HR nhận phiên').inputValue(), id(2))
      const confirm = page.getByRole('button', {
        name: 'Xác nhận phân công',
        exact: true,
      })
      assert.ok(await confirm.isDisabled())
      await page.getByRole('checkbox', { name: /Tôi đã rà soát/ }).check()
      await confirm.scrollIntoViewIfNeeded()
      await page.screenshot({ path: path.join(output, '03-ban-giao.png') })
      if (design) {
        await page.keyboard.press('Escape')
        await page
          .getByRole('dialog', { name: 'Xem phương án bàn giao' })
          .waitFor({ state: 'hidden' })
        await page.setViewportSize({ width: 390, height: 844 })
        await page.getByRole('heading', { name: 'Tình trạng phiên' }).waitFor()
        await page.evaluate(() => window.scrollTo(0, 0))
        await page.screenshot({
          path: path.join(output, '04-mobile.png'),
          fullPage: true,
        })
        assert.equal(
          await page.evaluate(() => document.documentElement.scrollWidth),
          390,
        )
        console.log(
          'PASS: prototype comparison, monitoring, HR workload, AI drawer, handoff preview and mobile.',
        )
        return
      }
      await confirm.click()
      await page
        .getByRole('status')
        .filter({ hasText: 'Đã cập nhật HR phụ trách phiên' })
        .waitFor()
      await page
        .getByRole('button', { name: /Kỹ sư tích hợp.*Thu Hà/ })
        .waitFor()
      assert.deepEqual(errors, [])
      console.log(
        'PASS: PostgreSQL Event Log → Gemini → preview → confirm → new session owner.',
      )
      return
    }
    await page
      .getByRole('button', { name: /Backend Developer.*Quá hạn tuyển/ })
      .click()
    await page.getByText('1 CV đã chấp nhận offer', { exact: true }).waitFor()
    fs.mkdirSync(output, { recursive: true })
    await page.screenshot({ path: path.join(output, '01-phien-can-chu-y.png') })
    await page
      .getByRole('button', { name: 'So sánh khối lượng công việc HR' })
      .click()
    await page.getByRole('button', { name: /Mai Anh/ }).click()
    await page.getByText(/2 CV chưa xác định công đoạn/).waitFor()
    await page.screenshot({ path: path.join(output, '02-dieu-phoi-hr.png') })
    await page.getByRole('link', { name: 'Chọn Thu Hà cho phiên mới' }).click()
    const hr = page.getByLabel('Phân công HR phụ trách phiên')
    await hr
      .locator('option:checked')
      .filter({ hasText: 'Thu Hà' })
      .waitFor({ state: 'attached' })
    assert.equal(await hr.inputValue(), id(2))
    await page.getByLabel(/Chọn Job Description/).selectOption(id(16))
    await page.screenshot({ path: path.join(output, '03-xac-nhan-hr.png') })
    const result = page.waitForResponse(
      (r) =>
        r.request().method() === 'POST' &&
        r.url().endsWith('/recruitment-sessions'),
    )
    await page.getByRole('button', { name: 'Xác nhận tạo phiên' }).click()
    assert.equal((await result).status(), 201)
    assert.equal(created.assigned_hr_id, id(2))
    await page.goto(url)
    await page
      .getByRole('button', { name: 'Điều phối HR', exact: true })
      .click()
    const row = page
      .getByRole('row')
      .filter({ has: page.getByRole('button', { name: /Thu Hà/ }) })
    assert.equal(await row.getByRole('cell').first().innerText(), '1')
    assert.deepEqual(errors, [])
    console.log(
      'PASS: alert → workload → selected HR → confirmed new session → workload refreshed.',
    )
  } finally {
    if (browser) await browser.close()
    if (!py.stdin.destroyed) py.stdin.end('{"stop":true}\n')
    await exit
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
