import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { chapters, start } from '../src/data.js'

const server = await createServer({
  server: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
  optimizeDeps: { include: ['three', 'three/addons/utils/BufferGeometryUtils.js'] },
})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROME_BIN || '/usr/bin/google-chrome',
  args: ['--enable-gpu', '--use-angle=gl', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const key = (k) => page.keyboard.press(k)
  const click = (sel) => page.locator(sel).click()
  const wait = (sel) => page.locator(sel).waitFor({ timeout: 15000 })
  const shot = async (where) => {
    if (process.env.SCREENSHOTS) await page.screenshot({ path: '/tmp/kage-' + where + '.png' })
  }
  await page.goto(server.resolvedUrls.local[0])
  await wait('#menu button.ink')
  await page.waitForTimeout(700)
  await shot('title')
  await click('#cast button:nth-child(2)')
  await click('[data-act="heroes"]')
  await wait('#roster')
  assert.match(await page.locator('#bio').textContent(), /ققنوس/)
  await key('Escape')
  await click('[data-act="guide"]')
  await key('Escape')
  await click('[data-act="settings"]')
  await click('[data-setting="shake"]')
  await key('Escape')
  await key('1')
  // Drive real input in a deterministic fixed time step with the standard renderer.
  await page.evaluate(async () => {
    const { Game } = await import('/src/game.js')
    const f = Game.prototype.resume
    Game.prototype.resume = function () {
      f.call(this)
      window.game = this
      cancelAnimationFrame(this.raf)
    }
    window.advance = (duration, draw = true) => {
      const g = window.game
      for (let t = 0; t < duration - 1e-8 && !g.paused; t += 1 / 60) {
        g.step(1 / 60)
        g.fx.update(1 / 60)
      }
      if (draw) g.draw(0)
    }
  })
  await click('[data-act=new]')
  await wait('#game:not([hidden]) #field canvas')
  await page.waitForFunction(() => window.game && !game.paused)
  await page.waitForTimeout(450)
  const advance = (t) => page.evaluate((t) => window.advance(t), t)
  await advance(0.1)
  await shot('village')
  const pose = () =>
    page.evaluate(() => [game.player.draw, game.models[game.idx].bare.visible, !!game.player.atk])
  assert.deepEqual(await pose(), [0, false, false])
  await key('j')
  await advance(0.16)
  const drawing = await pose()
  assert.ok(drawing[0] > 0 && drawing[0] < 1 && drawing[1] && !drawing[2])
  await advance(0.22)
  assert.deepEqual(await pose(), [1, true, true])
  await advance(0.6)
  assert.deepEqual(await pose(), [1, true, false])
  await advance(2.48)
  const sheathing = await pose()
  assert.ok(sheathing[0] > 0 && sheathing[0] < 1)
  await advance(0.71)
  assert.deepEqual(await pose(), [0, false, false])
  const gripError = await page.evaluate(() => {
    const actor = game.models[0]
    let gap = 0
    // Exercise the same arm solver while still, sprinting and casting.
    for (let i = 0; i < 180; i++) {
      const u = (i % 30) / 30
      actor.animate(10 + i / 60, i % 2, u, Math.floor(i / 30) % 3, 0, 0, 0.8, 12, 0, 0, 0, 1, i >= 90)
      const a = actor.hand.localToWorld(actor.hand.position.clone().set(0, -0.059, 0))
      const b = actor.blade.getWorldPosition(a.clone())
      gap = Math.max(gap, a.distanceTo(b))
    }
    return gap
  })
  assert.ok(gripError < 0.001, 'Grip detached by ' + gripError)
  const blocked = await page.evaluate(
    (path) => {
      const b = []
      for (let i = 1; i < path.length; i++) {
        for (const obstacle of game.world.obstacles) {
          for (let j = 0; j <= 100; j++) {
            const x = path[i - 1].x + ((path[i].x - path[i - 1].x) * j) / 100,
              z = path[i - 1].z + ((path[i].z - path[i - 1].z) * j) / 100
            if (Math.abs(obstacle.x - x) < obstacle.w + 0.5 && Math.abs(obstacle.z - z) < obstacle.d + 0.5) {
              b.push({ i, ...obstacle })
              break
            }
          }
        }
      }
      return b
    },
    [start, ...chapters],
  )
  console.log('Path obstacles', blocked)
  console.log('Rendering', await page.evaluate(() => game.renderer.info.render))
  await key('m')
  await wait('.sheet.map')
  await shot('map')
  await key('Escape')
  await key('Escape')
  await wait('.sheet.pause')
  await key('Escape')
  await key('2')
  await advance(0.58)
  assert.equal(await page.evaluate(() => game.idx), 1)
  await key('q')
  await advance(0.57)
  await shot('fire')
  assert.ok(await page.evaluate(() => game.world.props.filter((a) => a.broken).length >= 2))
  await advance(0.55)
  await key('3')
  await advance(0.55)
  await key('q')
  await advance(0.52)
  await shot('storm')
  await advance(0.71)
  await key('1')
  await advance(0.54)
  await advance(2.65)
  assert.deepEqual(await pose(), [0, false, false])
  await page.keyboard.down('w')
  await advance(1.35)
  await page.keyboard.up('w')
  await key('Space')
  await advance(0.52)
  assert.deepEqual(await pose(), [1, true, false])
  assert.ok(await page.evaluate(() => game.player.z < 85))
  await key('q')
  await advance(0.63)
  await shot('wave')
  await advance(0.6)
  for (let stage = 0; stage < chapters.length; stage++) {
    const outcome = await page.evaluate(
      ({ stage, c }) => {
        const g = game,
          p = g.player
        if (g.stage !== stage) return { error: 'unexpected stage ' + g.stage }
        let last = { x: Infinity, z: Infinity },
          stuck = 0,
          shots = 0
        for (let i = 0; i < 1100 && !g.paused && g.stage === stage; i++) {
          const m = g.nearest()
          const dest = !g.active ? c : m
          const d = dest ? Math.hypot(dest.x - p.x, dest.z - p.z) : 0
          g.keys.clear()
          if (dest && d > 2) {
            g.yaw = Math.atan2(p.x - dest.x, p.z - dest.z)
            g.keys.add('KeyW')
            g.keys.add('ShiftLeft')
          }
          if (g.active && m) {
            if (d < 4) g.keys.add('KeyJ')
            if (d < 9 && p.energy >= 100) {
              g.press('KeyE')
              shots++
            } else if (d < 5 && p.cd[g.idx] <= 0) g.press('KeyQ')
            if (m.windup > 0 && m.windup < 0.2 && d < m.range && g.idx === 0) g.dodge()
          }
          if (!g.active && Math.hypot(last.x - p.x, last.z - p.z) < 0.025) {
            if (++stuck > 16) return { error: 'Stuck', x: p.x, z: p.z }
          } else stuck = 0
          last = { x: p.x, z: p.z }
          advance(0.06, false)
        }
        g.keys.clear()
        g.draw(0)
        return {
          stage: g.stage,
          seconds: g.time,
          shots,
          kills: g.kills,
          alive: g.enemies.filter((e) => !e.dead).length,
          hp: p.hp,
          ended: g.ended,
        }
      },
      { stage, c: chapters[stage] },
    )
    console.log('Chapter', stage + 1, outcome)
    if (outcome.error) await shot('error')
    assert.ok(!outcome.error)
    if (stage !== 4) {
      assert.equal(outcome.stage, stage + 1)
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kage-save')).stage), stage + 1)
      await advance(0.1)
      await shot('next' + stage)
    } else {
      assert.ok(outcome.ended)
      await wait('.sheet.won')
    }
  }
  await click('[data-act=home]')
  await wait('#title:not([hidden])')
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kage-save'))), null)
  await click('[data-act=new]')
  await page.waitForFunction(() => window.game && !game.paused)
  await page.keyboard.down('w')
  await advance(2.65)
  await page.keyboard.up('w')
  await advance(135)
  await wait('.sheet.dead')
  await click('[data-act=restart]')
  await page.waitForFunction(() => window.game && !game.paused)
  assert.equal(await page.evaluate(() => game.stage), 0)
  assert.ok(await page.evaluate(() => game.player.hp.every((hp) => hp > 0)))
  await key('Escape')
  await click('[data-act=home]')
  await wait('[data-act=continue]')
  assert.deepEqual(errors, [])
  assert.equal(blocked.length, 0)
  console.log('Campaign and controls passed')
} finally {
  await browser.close()
  await server.close()
}
