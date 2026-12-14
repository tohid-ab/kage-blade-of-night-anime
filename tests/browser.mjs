import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
const server = await createServer({
  server: { host: '127.0.0.1', port: 0 },
  optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js'] },
  logLevel: 'error',
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-angle=gl', '--enable-unsafe-swiftshader'],
})
try {
  for (const [width, height, mobile] of [
    [1440, 900, false],
    [390, 844, true],
    [844, 390, true],
  ]) {
    const p = await browser.newPage({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.goto(server.resolvedUrls.local[0])
    const shot = async (id) => {
      if (process.env.SCREENSHOTS) await p.screenshot({ path: '/tmp/kage-' + id + '-' + width + '.png' })
    }
    const click = (sel) => (mobile ? p.locator(sel).tap() : p.locator(sel).click())
    await p.waitForTimeout(770)
    await shot('home')
    if (!mobile) {
      await p.evaluate(() => localStorage.setItem('kage-save', '{"stage":4}'))
      await p.reload()
      await click('[data-act=continue]')
    } else await click('[data-act=new]')
    await p.waitForSelector('#game:not([hidden]) canvas')
    await p.waitForSelector('#overlay', { state: 'hidden' })
    await p.waitForTimeout(600)
    await shot('play')
    if (mobile) {
      await click('#squad button:nth-child(2)')
      await click('[data-key=KeyQ]')
      await p.waitForTimeout(135)
      await shot('special')
      const stick = await p.locator('#stick').boundingBox()
      const x = stick.x + stick.width / 2,
        y = stick.y + stick.height / 2
      await p.touchscreen.tap(x, y)
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x, y - 45)
      await p.waitForTimeout(650)
      await p.mouse.up()
      assert.match(await p.locator('#status').textContent(), /آیا/)
      await click('[data-act=map]')
      await p.waitForTimeout(350)
      await shot('map')
      await click('[data-act=close]')
    } else {
      assert.match(await p.locator('#quest').textContent(), /کورو/)
      const fps = await p.evaluate(async () => {
        const start = performance.now()
        let n = 0
        while (performance.now() < 1800 + start) {
          await new Promise((r) => requestAnimationFrame(r))
          n++
        }
        return Math.round((n * 1000) / (performance.now() - start))
      })
      console.log('Desktop FPS', fps)
      await p.keyboard.down('w')
      await p.waitForTimeout(1780)
      await p.keyboard.up('w')
      await p.waitForTimeout(780)
      await shot('boss')
      await click('[data-act=pause]')
      await click('[data-act=restart]')
      await p.waitForSelector('#overlay', { state: 'hidden' })
      await p.keyboard.press('Escape')
      await click('[data-act=home]')
      await click('[data-act=new]')
      await click('[data-act=confirm]')
      await p.waitForSelector('#overlay', { state: 'hidden' })
      assert.match(await p.locator('#quest').textContent(), /دهکده/)
    }
    assert.deepEqual(errors, [])
    console.log('Viewport passed', width, height)
    await p.close()
  }
} finally {
  await browser.close()
  await server.close()
}
