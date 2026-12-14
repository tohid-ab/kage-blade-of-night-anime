import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-angle=gl', '--enable-unsafe-swiftshader'],
})
try {
  const p = await browser.newPage({ offline: true, viewport: { width: 1366, height: 768 } })
  const errors = []
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 500))
  })
  await p.goto(pathToFileURL(resolve('dist/KAGE.html')).href)
  await p.waitForTimeout(800)
  assert.deepEqual(errors, [])
  assert.equal(
    await p.evaluate(() => Array.from(document.images).every((img) => img.complete && img.naturalWidth > 0)),
    true,
  )
  await p.keyboard.press('Enter')
  await p.waitForSelector('#game:not([hidden]) canvas', { timeout: 10000 })
  await p.waitForSelector('#overlay', { state: 'hidden' })
  await p.waitForTimeout(530)
  await p.keyboard.press('3')
  await p.waitForTimeout(200)
  await p.keyboard.press('q')
  await p.waitForTimeout(230)
  assert.match(await p.locator('#status').textContent(), /ریو/)
  assert.deepEqual(errors, [])
  console.log('Offline file loaded without network access')
} finally {
  await browser.close()
}
