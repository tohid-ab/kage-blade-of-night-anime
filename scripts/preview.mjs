// Capture a reproducible, HUD-free reel with the real game renderer.
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, writeFileSync } from 'node:fs'

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-angle=gl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
mkdirSync('preview', { recursive: true })
const encode = spawn(
  'ffmpeg',
  [
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-framerate',
    '30',
    '-i',
    'pipe:0',
    '-an',
    '-c:v',
    'libx264',
    '-threads',
    '4',
    '-crf',
    '22',
    '-preset',
    'fast',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'preview/KAGE-anime.mp4',
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  page.on('pageerror', console.error)
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForSelector('#menu button.ink')
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.js')
    const resume = Game.prototype.resume
    Game.prototype.resume = function () {
      resume.call(this)
      window.game = this
      cancelAnimationFrame(this.raf)
    }
  })
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => window.game?.renderer && !game.paused)
  await page.exposeFunction('frame', async (url, index) => {
    const data = Buffer.from(url.split(',')[1], 'base64')
    const key = { 19: 'ren', 134: 'obi', 246: 'water', 305: 'aya', 388: 'flame', 441: 'ryo', 518: 'bolt' }[
      index
    ]
    if (key) writeFileSync('preview/' + key + '-anime.jpg', data)
    if (!encode.stdin.write(data)) await once(encode.stdin, 'drain')
  })
  await page.evaluate(async () => {
    const g = window.game
    g.settings.shake = false
    for (let n = 0; n < 80; n++) g.step(1 / 60)
    const ease = (x) => (x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x))
    const shot = (a, d, v = 0.201) => {
      g.yaw = a
      g.look = v
      g.zoom = g.framing = d
      g.boom = 4.865 * d
    }
    for (let i = 0; i < 558; i++) {
      if (i < 75) {
        const t = ease((i - 25) / 49)
        shot(3.58 - 0.011 * i - 0.65 * t, 0.247 + 0.446 * t, 0.153 + 0.077 * t)
      } else if (i < 203) {
        shot(2.105 - 1.84 * ease((i - 72) / 124), 0.691 - 0.172 * ease((i - 131) / 55), 0.174)
      } else if (i < 283) {
        const t = ease((i - 203) / 34)
        shot(0.27 - 0.73 * ease((i - 203) / 80), 0.519 + 0.647 * t, 0.21 + 0.073 * t)
      } else {
        const n = i >= 421 ? i - 421 : i - 283
        const t = ease((n - 27) / 50)
        shot(3.51 - 0.014 * Math.min(42, n) - 0.37 * t, n < 72 ? 0.245 + 0.57 * t : 0.827, 0.146 + 0.129 * t)
        if (n >= 72) shot(0.353 - 0.78 * ease((n - 72) / 72), 1.035, 0.325)
      }
      if (i === 283 || i === 421) g.switchTo(i === 283 ? 1 : 2)
      if (i === 75) g.press('KeyJ')
      if (i === 115) g.keys.delete('KeyJ')
      if (i === 226 || i === 366 || i === 502) {
        g.press('KeyQ')
        g.keys.delete('KeyQ')
      }
      g.step(1 / 60)
      g.step(1 / 60)
      g.draw(1 / 30)
      await window.frame(g.renderer.domElement.toDataURL('image/jpeg', 0.945), i)
    }
  })
} catch (err) {
  console.error(err)
  throw err
} finally {
  encode.stdin.end()
  const [exit] = await once(encode, 'close')
  await browser.close()
  await server.close()
  if (exit) throw new Error('Capture failed')
}
