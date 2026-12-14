import { composite } from './composite'
import { Trail } from './trail'
export { prepareMaterials } from './surfaces'
import * as T from 'three'
import { heroes, chapters, fa, ranks, start, bounds, art } from './data'
import { Assets, distance, PI, TAU, cos, sin, hypot, atan2, abs, min, max, clamp, group } from './mesh'
import { createWorld } from './world'
import { makeActor } from './actor'
import { Effects } from './effects'
import { icon } from './icons'
import { sfx } from './sound'
import './hud.css'

const $ = (id) => document.getElementById(id)
const pct = (a, b) => clamp((100 * a) / b, 0, 100) + '%'
const v = new T.Vector3()
const cooldown = [5, 4.8, 4.2]
const angle = (a, b) => atan2(a.x - b.x, a.z - b.z)
const copy = (p) => ({ x: p.x, z: p.z })
const total = (c) => c.enemies.length + (c.reinforcements?.length || 0)
const zero = () => ({ x: 0, z: 0 })
function timer(obj, dt, names) {
  for (const key of names) obj[key] = max(0, obj[key] - dt)
}
function label(html, cls) {
  const dom = document.createElement('div')
  dom.className = cls
  dom.innerHTML = html
  $('markers').append(dom)
  return dom
}
export class Game {
  constructor(settings, index, stage, hooks) {
    this.settings = settings
    this.hooks = hooks
    this.stage = stage
    this.idx = index
    this.kills = chapters.slice(0, stage).reduce((sum, c) => sum + total(c), 0)
    this.keys = new Set()
    this.used = new Set()
    this.time = 0
    this.cinematic = 0
    this.shake = 0
    this.slow = 0
    this.flash = 0
    this.look = 0.177
    this.boom = 5.7
    this.zoom = 1
    this.framing = 1
    this.paused = true
    this.ended = false
    this.enemies = []
    this.projectiles = []
    this.events = []
    this.numbers = []
    this.pool = []
    this.touch = zero()
    this.drag = null
    const goal = chapters[stage],
      prev = stage === 0 ? start : chapters[stage - 1]
    this.yaw = angle(prev, goal)
    this.player = {
      x: goal.x + sin(this.yaw) * 23,
      z: goal.z + cos(this.yaw) * 23,
      dir: this.yaw,
      hp: heroes.map((h) => h.health),
      cd: [0, 0, 0],
      energy: 35,
      inv: 0,
      dash: 0,
      dashCD: 0,
      atk: 0,
      draw: 0,
      armed: 0,
      pending: false,
      magic: false,
      queued: 0,
      combo: 0,
      chain: 0,
      stun: 0,
      hits: 0,
      hitTime: 0,
      cast: 0,
      switchCD: 0,
    }
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(59, 1, 0.08, 340)
    this.renderer = new T.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
      alpha: false,
    })
    this.composite = composite(this.renderer)
    this.renderer.setClearColor(0x142741)
    $('field').replaceChildren(this.renderer.domElement)
    this.scene.fog = new T.FogExp2(0x383872, 0.028)
    const hemi = new T.HemisphereLight(0x91afff, 0x60578e, 1.08)
    const moon = new T.DirectionalLight(0x7dbaff, 2.45)
    this.moon = moon
    this.scene.add(moon.target)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    moon.castShadow = true
    moon.shadow.mapSize.setScalar(settings.quality === 2 ? 2048 : 1024)
    Object.assign(moon.shadow.camera, { left: -16, right: 16, bottom: -16, top: 16, near: 0.5, far: 95 })
    moon.shadow.camera.updateProjectionMatrix()
    moon.shadow.bias = -0.00038
    moon.shadow.normalBias = 0.03
    moon.shadow.radius = 2.2
    const fill = new T.DirectionalLight(0xb9c1fe, 0.37)
    fill.position.set(-14, 12, 10)
    this.scene.add(hemi, moon, fill)
    this.light = new T.PointLight(0x65caff, 10, 6, 1.6)
    this.scene.add(this.light)
    this.assets = new Assets()
    this.world = createWorld(this.scene, this.assets)
    this.fx = new Effects(this.scene, this.assets, settings)
    this.trail = new Trail(this.scene)
    this.models = heroes.map((_, i) => makeActor(this.assets, this.scene, i))
    this.controller = new AbortController()
    this.inputs()
    this.resize()
    this.hud()
    this.spawn()
    this.draw(0)
  }
  resize() {
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = w / h
    this.camera.fov = w / h < 0.97 ? 69 : 58
    this.camera.updateProjectionMatrix()
    this.renderer.shadowMap.enabled = this.settings.quality !== 0
    const ceiling = [0.74, 1.18, 1.8][this.settings.quality]
    this.renderer.setPixelRatio(min(ceiling, devicePixelRatio))
    this.renderer.setSize(w, h, false)
    this.composite.resize(this.settings.quality)
  }
  inputs() {
    const bind = (el, ev, cb) => el.addEventListener(ev, cb, { signal: this.controller.signal })
    bind(window, 'resize', () => this.resize())
    bind(window, 'blur', () => this.resetInputs())
    bind(window, 'keydown', (e) => {
      if (this.paused || e.repeat) return
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
      this.press(e.code)
    })
    bind(window, 'keyup', (e) => this.keys.delete(e.code))
    const field = $('game')
    const canvas = this.renderer.domElement
    field.addEventListener(
      'wheel',
      (e) => {
        if (this.paused || e.ctrlKey) return
        e.preventDefault()
        const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 600 : 1
        this.zoom = clamp(this.zoom * Math.exp(clamp(e.deltaY * units, -160, 160) * 0.0016), 0.204, 1.44)
      },
      { signal: this.controller.signal, passive: false },
    )
    const rotate = (dx, dy, touch = false) => {
      if ((!dx && !dy) || this.paused) return
      this.focusTarget = null
      const rate = touch ? 0.0058 : [0.0022, 0.0038, 0.006][this.settings.sensitivity]
      this.yaw -= dx * rate
      this.look = clamp(this.look + dy * rate * 0.74, -0.155, 1.14)
    }
    // Use native relative movement for unlimited rotation. Hover still works if the
    // browser or an embedded preview denies pointer lock.
    bind(document, 'mousemove', (e) => {
      if (this.paused || this.freeCursor || e.altKey || !matchMedia('(any-pointer:fine)').matches) return
      if (document.pointerLockElement === canvas || e.target === canvas || e.target === field)
        rotate(e.movementX, e.movementY)
    })
    bind(document, 'pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas
      if (locked && this.paused) {
        document.exitPointerLock()
        return
      }
      if (this.locked && !locked && !this.paused && !this.freeCursor) this.hooks.dialog('pause')
      this.locked = locked
    })
    bind(window, 'keydown', (e) => {
      if (this.paused || e.repeat || e.code !== 'KeyV') return
      this.freeCursor = !this.freeCursor
      if (this.freeCursor && document.pointerLockElement === canvas) document.exitPointerLock()
      this.notice(this.freeCursor ? 'موس آزاد شد • برای چرخش دوباره V را بزن' : 'چرخش با موس فعال شد', 1.5)
    })
    bind(field, 'contextmenu', (e) => e.preventDefault())
    bind(field, 'pointerdown', (e) => {
      if (this.paused) return
      const key = e.target.closest('[data-key]')?.dataset.key
      if (key) {
        e.target.closest('button').setPointerCapture(e.pointerId)
        this.press(key)
        return
      }
      if (e.target.closest('button')) return
      if (e.target.closest('#stick')) {
        this.stickId = e.pointerId
        $('stick').setPointerCapture(e.pointerId)
        this.joystick(e)
        return
      }
      if (e.pointerType === 'mouse') {
        if (!this.freeCursor && !document.pointerLockElement && canvas.requestPointerLock) {
          try {
            canvas.requestPointerLock()?.catch(() => {})
          } catch {
            /* Hover fallback. */
          }
        }
        if (e.button === 0) this.press('KeyJ')
        if (e.button === 2) this.press('KeyQ')
      } else {
        this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
        field.setPointerCapture(e.pointerId)
      }
    })
    bind(field, 'pointermove', (e) => {
      if (this.paused) return
      if (this.stickId === e.pointerId) {
        this.joystick(e)
        return
      }
      if (this.drag?.id !== e.pointerId) return
      rotate(e.clientX - this.drag.x, e.clientY - this.drag.y, true)
      this.drag.x = e.clientX
      this.drag.y = e.clientY
    })
    const release = (e) => {
      if (this.stickId === e.pointerId) {
        this.stickId = null
        this.touch = zero()
        $('stick').firstChild.style.transform = ''
      }
      if (this.drag?.id === e.pointerId) this.drag = null
      const k = e.target.closest('[data-key]')?.dataset.key
      if (k) this.keys.delete(k)
      if (e.pointerType === 'mouse') this.keys.delete('KeyJ')
    }
    bind(window, 'pointerup', release)
    bind(window, 'pointercancel', release)
  }
  joystick(e) {
    const { left, top, width } = $('stick').getBoundingClientRect()
    const x = e.clientX - left - width / 2,
      z = e.clientY - top - width / 2,
      n = max(width * 0.35, hypot(x, z))
    this.touch = { x: x / n, z: z / n }
    $('stick').firstChild.style.transform =
      `translate(${(x / n) * width * 0.31}px,${(z / n) * width * 0.31}px)`
  }
  resetInputs() {
    this.player.pending = false
    this.player.queued = 0
    this.keys.clear()
    this.touch = zero()
    this.drag = null
    this.stickId = null
    $('stick').firstChild.style.transform = ''
  }
  press(k) {
    this.keys.add(k)
    if (k === 'KeyR') {
      this.look = 0.177
      this.zoom = 1
    }
    if (k === 'KeyR')
      this.focusTarget = this.active ? this.nearest() || chapters[this.stage] : chapters[this.stage]
    if (k === 'Space') this.dodge()
    if (k === 'KeyQ' || k === 'KeyE') this.spell(k === 'KeyE')
    if (k === 'KeyJ') this.strike(true)
    if (/^Digit[123]$/.test(k)) this.switchTo(Number(k.at(-1)) - 1)
  }
  hud() {
    $('markers').innerHTML = ''
    this.beacon = label('', 'beacon')
    $('squad').innerHTML = heroes.map((_, i) => this.hooks.face(i, true)).join('')
    $('boss').hidden = true
    $('story').innerHTML = ''
    $('alert').textContent = ''
    $('hint').innerHTML =
      '<kbd>W A S D</kbd> حرکت　 <kbd>Shift</kbd> دویدن　 <kbd>M</kbd> نقشه　 <kbd>V</kbd> موس آزاد'
    this.refresh()
  }
  refresh() {
    const i = this.idx,
      h = heroes[i]
    $('game').style.setProperty('--power', h.color)
    $('status').innerHTML =
      `<div class="frame"><div id="activeFace" style="--art:url(${art(i)})"></div></div><div class="meter"><div><strong>${h.name}</strong><small id="hp"></small></div><div class="bar"><i id="life"></i></div><div class="bar"><i id="energy"></i></div></div>`
    for (const b of $('squad').children) b.classList.toggle('chosen', +b.dataset.hero === i)
    $('skills').innerHTML = [
      ['Space', 'dash', 'جاخالی'],
      ['KeyQ', h.icon, h.skill],
      ['KeyE', 'crest', h.ult],
      ['KeyJ', 'swords', 'ضربه'],
    ]
      .map(
        ([key, ic, word], j) =>
          `<button aria-label="${word}" data-key="${key}"><div>${icon(ic, j === 3 ? 36 : 27)}<strong></strong></div><kbd>${key.replace('Key', '')}</kbd><small>${word}</small></button>`,
      )
      .join('')
    this.light.color.set(h.color)
  }
  notice(text, duration = 2) {
    $('alert').textContent = text
    this.noticeEnd = this.time + duration
  }
  spawn() {
    const c = chapters[this.stage]
    this.transition = false
    this.active = false
    this.hooks.save(this.stage)
    this.secondWave = false
    this.focusTarget = c
    this.light.intensity = 5
    this.storyEnd = this.time + 6
    $('story').innerHTML =
      `<small>فصل ${['اول', 'دوم', 'سوم', 'چهارم', 'پنجم'][this.stage]}</small><h2>${c.name}</h2><p>${c.story}</p>`
    $('quest').innerHTML =
      `<strong>${icon('gate', 19)} ${c.name}</strong><span>${c.mission}</span><div id="tally"></div>`
    this.summon(c.enemies)
  }
  summon(ranksToSpawn) {
    const c = chapters[this.stage]
    ranksToSpawn.forEach((rank, i) => {
      const a = ((i + (this.secondWave ? 0.5 : 0)) * TAU) / ranksToSpawn.length,
        spec = ranks[rank]
      let entry = this.pool.find((m) => m.rank === rank && !m.busy)
      if (!entry) {
        const actor = makeActor(this.assets, this.scene, rank, true)
        const warning = group(this.scene)
        const circle = this.assets.shape(
          warning,
          'ring',
          this.fx.shine(0xff202c, null, false),
          0,
          0,
          0,
          1,
          1,
          1,
        )
        const area = this.assets.shape(
          warning,
          'spot',
          this.fx.shine(0xff202c, null, false),
          0,
          -0.012,
          0,
          1,
          1,
          1,
        )
        circle.rotation.x = area.rotation.x = -PI * 0.5
        entry = { rank, actor, warning, circle, area }
        this.pool.push(entry)
      }
      entry.busy = true
      entry.actor.root.visible = true
      entry.warning.visible = false
      const boss = rank === 4,
        r = boss ? 0 : this.secondWave ? 7 : 4.5
      const m = {
        ...spec,
        rank,
        x: c.x + sin(a) * r,
        z: c.z + cos(a) * r,
        dir: PI,
        life: spec.hp,
        entry,
        cooldown: 0.65 + i * 0.26,
        windup: 0,
        stun: 0,
        burn: 0,
        burnTick: 0,
        hit: 0,
        attack: 0,
        angry: false,
        age: i,
        dead: 0,
        run: 0,
        tag: label(`<span>${spec.name}</span><div><i></i></div>`, 'enemy'),
      }
      this.enemies.push(m)
      if (this.secondWave) {
        this.fx.ring(m, spec.color, 1.6, 0.68)
        this.fx.burst(m, spec.color, 18, 2.4, 0.48)
      }
      if (boss) $('boss').innerHTML = `${spec.name}<div class="bar"><i></i></div>`
    })
  }
  pause() {
    this.paused = true
    this.locked = false
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock()
    cancelAnimationFrame(this.raf)
    this.resetInputs()
  }
  resume() {
    if (!this.paused || this.ended) return
    this.resize()
    this.paused = false
    this.last = performance.now()
    this.raf = requestAnimationFrame((t) => this.loop(t))
  }
  dispose() {
    this.pause()
    $('cutin')
      .getAnimations()
      .forEach((a) => a.cancel())
    this.controller.abort()
    this.fx.dispose()
    this.moon.shadow.dispose()
    this.assets.dispose(this.scene)
    this.composite.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
    $('field').replaceChildren()
  }
  loop(t) {
    if (this.paused) return
    const dt = min(0.094, max(0.001, (t - this.last) * 0.001))
    this.last = t
    let delta = dt
    if (this.slow > 0) {
      this.slow -= dt
      delta *= 0.48
    }
    let remaining = delta
    while (remaining > 0.00001 && !this.paused) {
      const n = min(0.022, remaining)
      this.step(n)
      remaining -= n
    }
    this.draw(delta)
    if (!this.paused) this.raf = requestAnimationFrame((now) => this.loop(now))
  }
  after(delay, fn) {
    this.events.push({ when: this.time + delay, fn })
  }
  move(o, dx, dz, r = 0.39) {
    const x = o.x,
      z = o.z
    o.x = clamp(x + dx, -bounds[0] + 1, bounds[0] - 1)
    o.z = clamp(z + dz, -bounds[1] + 1, bounds[1] - 1)
    for (const b of this.world.obstacles) {
      if (abs(o.x - b.x) > b.w + r || abs(o.z - b.z) > b.d + r) continue
      // When a diagonal step crosses both faces at a corner, let the
      // unobstructed axis slide past instead of undoing the same step forever.
      if (abs(x - b.x) >= b.w + r - 0.001 && abs(z - b.z) >= b.d + r - 0.001) {
        if (abs(o.x - b.x) - b.w > abs(o.z - b.z) - b.d) o.x = b.x + Math.sign(x - b.x) * (b.w + r + 0.001)
        else o.z = b.z + Math.sign(z - b.z) * (b.d + r + 0.001)
      } else if (abs(x - b.x) >= b.w + r - 0.001) o.x = x
      else if (abs(z - b.z) >= b.d + r - 0.001) o.z = z
      else if (abs(o.x - b.x) - b.w > abs(o.z - b.z) - b.d)
        o.x = b.x + (Math.sign(o.x - b.x) || 1) * (b.w + r + 0.001)
      else o.z = b.z + (Math.sign(o.z - b.z) || 1) * (b.d + r + 0.001)
    }
  }
  direction() {
    const k = this.keys,
      x = +k.has('KeyD') - k.has('KeyA') + this.touch.x,
      z = +k.has('KeyS') - k.has('KeyW') + this.touch.z
    const n = max(1, hypot(x, z))
    return { x: (x * cos(this.yaw) + z * sin(this.yaw)) / n, z: (-x * sin(this.yaw) + z * cos(this.yaw)) / n }
  }
  nearest(range = Infinity) {
    let found = null
    for (const e of this.enemies) {
      const d = distance(this.player, e)
      if (!e.dead && d < range) {
        found = e
        range = d
      }
    }
    return found
  }
  switchTo(i, auto = false) {
    const p = this.player
    if (this.paused || i === this.idx || (!auto && p.switchCD > 0)) return
    if (!p.hp[i]) {
      this.notice('برای بازگشت این قهرمان به زیارتگاه برو')
      return
    }
    this.idx = i
    this.hooks.hero(i)
    this.refresh()
    p.atk = p.queued = p.cast = 0
    p.pending = false
    p.rush = null
    p.swing = null
    p.inv = auto ? 1.8 : 0.36
    p.switchCD = 0.48
    p.stun = 0
    const h = heroes[i]
    this.notice(h.name + ' • ' + h.title, 1.25)
    this.fx.ring(p, h.color, 3)
    this.fx.burst(p, h.color, 24, 4, 0.24)
    sfx('change', i)
  }
  dodge() {
    const p = this.player
    if (p.dashCD > 0 || p.stun > 0) return
    const d = this.direction()
    p.dashDir = hypot(d.x, d.z) > 0.05 ? atan2(d.x, d.z) : p.dir
    p.dir = p.dashDir
    p.inv = 0.39
    p.dash = 0.215
    p.dashCD = 0.88
    p.atk = p.queued = p.cast = 0
    p.pending = false
    p.rush = null
    p.swing = null
    this.fx.ring(p, heroes[this.idx].color, 1.6)
    sfx('swing')
  }
  updateGrip(dt) {
    const p = this.player
    if (p.atk || p.pending || this.nearest(12)) p.armed = 2.4
    const prev = p.draw
    p.draw = clamp(prev + (p.armed ? dt / (p.cast ? 0.17 : p.pending ? 0.32 : 0.465) : -dt / 0.71), 0, 1)
    if (prev < 0.29 && p.draw >= 0.29) sfx('draw')
    if (prev > 0.27 && p.draw <= 0.27) sfx('sheathe')
    if (p.draw === 1 && (p.pending || p.queued) && !p.atk) this.strike()
  }
  strike(press = false) {
    const p = this.player
    if (p.dash || p.stun || p.cast) return
    if (p.atk) {
      if (press && p.atk < 0.205) p.queued = 0.235
      return
    }
    p.armed = 2.4
    if (p.draw < 1) {
      p.pending = true
      return
    }
    p.magic = p.pending = false
    p.queued = 0
    const target = this.nearest(5.5),
      i = this.idx,
      h = heroes[i]
    if (target) p.dir = angle(p, target)
    p.combo = p.chain > 0 ? (p.combo + 1) % 3 : 0
    p.chain = 1.08
    p.atk = p.attackLength = [0.43, 0.41, 0.57][p.combo]
    const last = p.combo === 2
    const r = last ? 4 : 3.42
    const advance = target ? clamp(distance(p, target) - 1.57, 0, 1.25) : 0.27
    p.swing = { advance, dir: p.dir, hero: h, r, last, hit: false }
  }
  followSwing(dt) {
    const p = this.player
    const { advance, dir, hero: h, r, last } = p.swing
    const t = 1 - p.atk / p.attackLength
    const step =
      advance *
      (T.MathUtils.smoothstep(t, 0.025, 0.44) - T.MathUtils.smoothstep(t - dt / p.attackLength, 0.025, 0.44))
    if (step > 0) this.move(p, -sin(dir) * step, -cos(dir) * step)
    if (t < 0.43 || p.swing.hit) return
    p.swing.hit = true
    if (!last) this.fx.slash(copy(p), h.color, dir, p.combo, r * 0.77, 1.21, p.attackLength * 0.46, 0.39)
    else this.fx.burst(p, h.color, 14, 5, 0.17, 'spark', dir + PI)
    sfx('swing')
    for (const e of this.enemies) {
      const d = distance(p, e)
      if (e.dead || d > r + e.size * 0.36 || (!last && cos(angle(p, e) - p.dir) < -0.42)) continue
      this.damage(e, Math.round(h.attack * (last ? 1.66 : 1)), last ? 0.83 : 0.24)
      p.energy = min(100, p.energy + (last ? 14 : 9))
    }
    this.destroy(p, r)
  }
  destroy(p, r) {
    for (const b of this.world.props) {
      if (b.broken || distance(b, p) > r) continue
      b.broken = true
      b.g.visible = false
      this.fx.frags.split(b, p)
      this.fx.burst(b, 0xb66e39, 14, 4.7, 0.54, 'wood')
      this.fx.burst(b, 0xffc078, 12, 4, 0.82, 'wood')
      this.player.energy = min(100, this.player.energy + 8)
      sfx('break')
      this.shake = 0.075
    }
  }
  spell(ultimate) {
    const p = this.player,
      i = this.idx,
      h = heroes[i]
    if (p.stun > 0 || p.cast > 0 || p.dash > 0) return
    if (ultimate ? p.energy < 100 : p.cd[i] > 0) {
      this.notice(ultimate ? 'انرژی را با ضربه زدن کامل کن' : 'قدرت ویژه هنوز آماده نیست', 1)
      return
    }
    if (ultimate) {
      p.energy = 0
      this.cinematic = 1
      const cut = $('cutin')
      cut.style.setProperty('--art', 'url(' + art(i) + ')')
      cut.textContent = h.ult
      cut.getAnimations().forEach((a) => a.cancel())
      cut.animate(
        [
          { opacity: 0, transform: 'translateX(-55%)' },
          { opacity: 1, transform: 'translateX(0)', offset: 0.19 },
          { opacity: 1, transform: 'translateX(0)', offset: 0.71 },
          { opacity: 0, transform: 'translateX(26%)' },
        ],
        { duration: 900 },
      )
    } else p.cd[i] = cooldown[i]
    p.swing = null
    p.pending = false
    p.queued = 0
    p.magic = true
    p.armed = 2.4
    p.atk = p.attackLength = ultimate ? 1.015 : 0.674
    p.cast = ultimate ? 0.835 : 0.54
    p.combo = 2
    p.inv = ultimate ? 1.26 : 0.44
    const target = this.nearest(11)
    if (target) p.dir = angle(p, target)
    const lead = ultimate ? 0.419 : 0.285
    if (i === 2 && target) {
      p.rush = { dir: p.dir, len: max(0, distance(target, p) - 1.36), age: 0, lead }
    }
    let old
    const r = ultimate ? 13 : [7, 6.8, 8.6][i]
    this.notice(ultimate ? '' : h.skill, 1.48)
    sfx('cast', i)
    if (i === 0)
      p.hp = p.hp.map((hp, j) => (hp ? min(heroes[j].health, hp + (ultimate ? 39 : i === j ? 22 : 0)) : 0))
    let phase = p.dir
    const hit = () => {
      old ??= copy(p)
      this.fx.spell(old, i, r, ultimate, phase)
      phase += 2.3
      this.shake = ultimate ? 0.25 : 0.14
      this.destroy(old, r)
      for (const e of this.enemies) {
        if (e.dead || distance(old, e) > r) continue
        if (i === 0 && !ultimate) {
          const a = angle(e, old),
            d = max(0, distance(e, old) - 1.8) * 0.61
          this.move(e, -sin(a) * d, -cos(a) * d)
        }
        if (i === 1) {
          e.burn = 3.6
          e.burnTick = 0.34
        }
        if (i === 2) {
          this.fx.lightning(copy(e), h.color)
          e.stun = e.rank === 4 ? 0.51 : 1.72
          e.windup = 0
        }
        this.damage(e, ultimate ? [42, 52, 46][i] : [51, 61, 56][i], ultimate ? 0.68 : 0.17, h.color)
      }
    }
    this.after(lead, hit)
    if (ultimate) {
      this.after(0.747, hit)
      this.after(1.125, hit)
    }
  }
  damage(m, amount, knock, color = '#ffdf99') {
    if (m.dead) return
    m.life -= amount
    m.hit = 0.2
    const p = this.player
    p.hits = p.hitTime > 0 ? p.hits + 1 : 1
    p.hitTime = 2.15
    const a = angle(m, p)
    if (!m.windup) this.move(m, sin(a) * knock, cos(a) * knock)
    const death = m.life <= 0
    this.fx.wound(m, death, a)
    this.fx.burst(m, color, 11, 3.6)
    this.number(m, amount, color)
    sfx('hit')
    this.shake = max(this.shake, death ? 0.12 : 0.07)
    if (death) {
      m.dead = 0.0001
      m.tag.hidden = true
      this.kills++
      m.entry.warning.visible = false
      this.slow = 0.1
      p.energy = min(100, p.energy + 8)
      if (this.enemies.every((e) => e.dead)) this.wonStage()
    }
  }
  number(p, n, color) {
    const dom = label(fa(n), 'damage')
    dom.style.color = color
    this.numbers.push({ ...copy(p), x: p.x + Math.random() - 0.5, y: 1.8 * (p.size || 1), t: 0, dom })
  }
  wonStage() {
    this.transition = true
    this.slow = 0.42
    for (const b of this.projectiles) this.scene.remove(b.mesh)
    this.projectiles = []
    const reserve = chapters[this.stage].reinforcements
    if (reserve && !this.secondWave) {
      this.notice('موج دوم در راه است', 2)
      this.after(1.96, () => {
        for (const m of this.enemies) m.tag.remove()
        this.enemies = []
        this.transition = false
        this.secondWave = true
        this.summon(reserve)
        sfx('danger')
      })
      return
    }
    this.notice('منطقه پاک‌سازی شد', 2.2)
    sfx('win')
    $('boss').hidden = true
    this.after(1.65, () => {
      if (this.stage === chapters.length - 1) {
        this.ended = true
        this.hooks.save(null)
        this.hooks.dialog('won')
        return
      }
      this.stage++
      this.player.hp = heroes.map((h) => h.health)
      this.player.cd = [0, 0, 0]
      for (const m of this.enemies) m.tag.remove()
      this.enemies = []
      this.spawn()
    })
  }
  hurt(amount) {
    const p = this.player,
      i = this.idx
    if (this.transition || p.inv > 0 || this.ended) return
    const loss = Math.round(amount * [0.54, 1, 1.45][this.settings.difficulty])
    p.hp[i] = max(0, p.hp[i] - loss)
    p.inv = 0.64
    p.stun = 0.17
    p.atk = p.queued = p.cast = 0
    p.pending = false
    p.rush = null
    p.swing = null
    this.fx.wound(p, false, p.dir)
    this.number(p, loss, '#ff5364')
    this.flash = 0.77
    this.shake = 0.16
    sfx('hurt')
    if (!p.hp[i]) {
      const next = p.hp.findIndex((v) => v > 0)
      if (next < 0) {
        this.ended = true
        this.hooks.dialog('dead')
      } else this.switchTo(next, true)
    }
  }
  shoot(m, angle, speed) {
    const mesh = this.assets.shape(this.scene, 'ball', m.color, m.x, 1.1, m.z, 0.27, 0.27, 0.27, true)
    this.projectiles.push({
      x: m.x,
      z: m.z,
      vx: sin(angle) * speed,
      vz: cos(angle) * speed,
      mesh,
      t: 0,
      power: m.damage,
    })
  }
  enemy(m, dt) {
    const p = this.player,
      near = distance(m, p),
      boss = m.rank === 4,
      mage = m.rank === 2
    m.age += dt
    m.run = 0
    timer(m, dt, ['hit', 'cooldown', 'stun', 'attack', 'burn', 'burnTick'])
    if (m.burn > 0 && m.burnTick <= 0) {
      m.burnTick = 0.57
      this.damage(m, 5, 0, '#ff9149')
      this.fx.burst(m, 0xff7824, 10, 2.2)
    }
    if (!this.active || m.stun || m.dead) return
    if (boss && !m.angry && m.life <= m.hp * 0.5) {
      m.angry = true
      m.speed *= 1.4
      m.wind *= 0.81
      this.fx.ring(m, 0xff1647, 8, 1)
      this.notice('خشم کورو • از موج‌های سرخ جاخالی بده', 2.6)
    }
    if (m.windup > 0) {
      m.windup = max(0, m.windup - dt)
      if (!m.windup) {
        m.attack = 0.38
        m.cooldown = boss ? (m.angry ? 0.8 : 1.35) : mage ? 2.3 : 1.52
        if (!mage) {
          this.fx.slash(copy(m), m.color, m.dir, 0, m.range, 0.94, 0.43, 0.1)
          this.fx.ring(m, m.color, m.range)
          if (near <= m.range) this.hurt(m.damage)
        }
        if (mage) this.shoot(m, m.dir + PI, 7.8)
        if (boss) {
          const count = m.angry ? 14 : 8
          for (let i = 0; i < count; i++) this.shoot(m, m.dir + (i * TAU) / count, m.angry ? 7.6 : 5.7)
        }
      }
      return
    }
    m.dir = angle(m, p)
    if (near < m.range * 0.89 && m.cooldown <= 0) {
      m.windup = m.wind
      sfx('danger')
    } else if (near > (mage ? 8 : 1.43 * m.size)) {
      const dx = -sin(m.dir) * dt * m.speed,
        dz = -cos(m.dir) * dt * m.speed
      const x = m.x,
        z = m.z
      this.move(m, dx, dz)
      if (abs(m.x - x) + abs(m.z - z) < dt * m.speed * 0.5) this.move(m, -dz, dx)
      m.run = 1
    }
    if (near < 1.12 * m.size) this.move(m, sin(m.dir) * dt * 2.4, cos(m.dir) * dt * 2.4)
    for (const other of this.enemies) {
      if (other === m || other.dead) continue
      const d = distance(m, other)
      if (d < 1.21 * m.size) {
        const a = angle(m, other)
        this.move(m, sin(a) * dt * 2, cos(a) * dt * 2)
      }
    }
  }
  step(dt) {
    this.time += dt
    const p = this.player,
      k = this.keys
    for (let i = this.events.length - 1; i >= 0; i--) {
      if (this.events[i].when <= this.time) this.events.splice(i, 1)[0].fn()
    }
    timer(p, dt, [
      'atk',
      'chain',
      'hitTime',
      'inv',
      'dash',
      'dashCD',
      'cast',
      'stun',
      'switchCD',
      'armed',
      'queued',
    ])
    this.updateGrip(dt)
    for (let j = 0; j < 3; j++) p.cd[j] = max(0, p.cd[j] - dt)
    if (p.atk <= 0) p.swing = null
    if (p.swing) this.followSwing(dt)
    const turn = +k.has('ArrowLeft') - k.has('ArrowRight')
    if (turn) this.focusTarget = null
    if (this.focusTarget) {
      const a = angle(p, this.focusTarget) - this.yaw
      this.yaw += Math.atan2(sin(a), cos(a)) * min(1, dt * 6)
      if (abs(sin(a)) < 0.006 && cos(a) > 0) this.focusTarget = null
    }
    this.yaw += turn * dt * 2.45
    const d = this.direction(),
      jog = k.has('ShiftLeft') || k.has('ShiftRight') || hypot(this.touch.x, this.touch.z) > 0.91
    const speed = heroes[this.idx].speed * (jog ? 1.62 : 1) * (p.atk > 0 ? 0.64 : 1)
    p.run = hypot(d.x, d.z)
    p.speed = speed * p.run
    if (p.rush) {
      const rush = p.rush
      const start = rush.lead * 0.29,
        end = rush.lead - 0.026
      const fraction = (t) => T.MathUtils.smoothstep(t, start, end)
      let travel = rush.len * (fraction(rush.age + dt) - fraction(rush.age))
      rush.age += dt
      while (travel > 0) {
        const part = min(travel, 0.23)
        this.move(p, -sin(rush.dir) * part, -cos(rush.dir) * part)
        this.fx.burst(p, heroes[2].color, 3, 1.7, 0.9)
        travel -= part
      }
      if (rush.age >= end) p.rush = null
    } else if (p.dash) {
      this.move(p, -sin(p.dashDir) * dt * 24, -cos(p.dashDir) * dt * 24)
      this.fx.burst(p, heroes[this.idx].color, 2, 1.6, 0.65)
    } else if (!p.stun) {
      if (p.run > 0.04 && p.atk === 0) p.dir = atan2(-d.x, -d.z)
      this.move(p, d.x * speed * dt, d.z * speed * dt)
      if (k.has('KeyJ')) this.strike()
    }
    if (!this.active && (distance(p, chapters[this.stage]) < 16 || this.enemies.some((m) => m.life < m.hp))) {
      this.active = true
      this.storyEnd = min(this.time + 0.85, this.storyEnd)
    }
    for (const b of this.world.props) {
      if (b.broken || distance(b, p) > 1.46) continue
      if (p.dash) {
        this.destroy(p, 1.56)
        break
      }
      const rx = b.fence ? 0.47 : 1,
        rz = b.fence ? 1.42 : 1
      const dx = p.x - b.x,
        dz = p.z - b.z
      if (abs(dx) < rx && abs(dz) < rz) {
        if (rx - abs(dx) < rz - abs(dz)) p.x = b.x + (Math.sign(dx) || 1) * rx
        else p.z = b.z + (Math.sign(dz) || 1) * rz
      }
    }
    this.world.altars.forEach((a, i) => {
      if (this.used.has(i) || distance(a, p) > 2.45) return
      this.used.add(i)
      p.hp = heroes.map((h) => h.health)
      p.energy = 100
      this.fx.ring(a, 0x38ffbf, 6)
      this.notice('زیارتگاه • جان و انرژی کامل شد')
      sfx('win')
    })
    for (const m of this.enemies) {
      if (m.dead) {
        m.dead += dt
        if (m.dead >= 1.14) {
          m.entry.actor.root.visible = false
          m.entry.busy = false
        }
        continue
      }
      this.enemy(m, dt)
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const b = this.projectiles[i]
      b.x += b.vx * dt
      b.z += b.vz * dt
      b.t += dt
      b.mesh.position.set(b.x, 1, b.z)
      if (Math.random() < 0.5) this.fx.burst(b, 0xff3069, 1, 0.85)
      if (b.t > 3.25 || distance(b, p) < 0.78) {
        if (b.t <= 3.25) this.hurt(b.power * 0.78)
        this.scene.remove(b.mesh)
        this.projectiles.splice(i, 1)
      }
    }
  }
  project(point, y, dom, guide = false) {
    v.set(point.x, y, point.z).project(this.camera)
    const off = v.z > 1 || v.z < -1 || abs(v.x) > 0.97 || abs(v.y) > 0.98
    dom.hidden = off && !guide
    if (off && !guide) return
    let x = 50 * (1 + v.x),
      screenY = 50 * (1 - v.y)
    if (guide) {
      if (off) {
        x = sin(angle(this.player, point) - this.yaw) < 0 ? 94 : 6
        screenY = 46
      }
      x = clamp(x, 7, 93)
      screenY = clamp(screenY, 21, 71)
      dom.classList.toggle('edge', off)
      dom.style.setProperty('--angle', (x > 50 ? 90 : -90) + 'deg')
    }
    dom.style.left = x + '%'
    dom.style.top = screenY + '%'
  }
  draw(dt) {
    const p = this.player,
      t = this.time,
      i = this.idx,
      c = chapters[this.stage],
      h = heroes[i]
    this.shake = max(0, this.shake - dt * 0.93)
    this.flash = max(0, this.flash - dt * 1.8)
    const shake = this.settings.shake ? this.shake : 0
    const camera = this.camera
    this.cinematic = max(0, this.cinematic - dt * 0.86)
    this.framing += (this.zoom - this.framing) * (1 - Math.exp(-14 * dt))
    const dd = (innerWidth > innerHeight ? 4.865 : 5.75) * this.framing + sin(this.cinematic * PI) * 1.45
    const dx = sin(this.yaw) * cos(this.look),
      dz = cos(this.yaw) * cos(this.look)
    let dist = dd
    for (const b of this.world.obstacles) {
      if (abs(p.x - b.x) > dd + b.w || abs(p.z - b.z) > dd + b.d) continue
      for (let z = 0.56; z < dist; z += 0.18) {
        if (abs(p.x + dx * z - b.x) < b.w + 0.23 && abs(p.z + dz * z - b.z) < b.d + 0.23) {
          dist = max(0.94, z - 0.3)
          break
        }
      }
    }
    this.boom = min(dist, this.boom + (dist - this.boom) * (1 - Math.exp(-9 * dt)))
    const boom = this.boom
    const pivot = 1.32 + 0.67 * max(0, 1 - boom / 3)
    camera.position.set(
      p.x + dx * boom + (Math.random() - 0.5) * shake,
      pivot + boom * sin(this.look) + (Math.random() - 0.5) * shake,
      p.z + dz * boom,
    )
    camera.lookAt(p.x, pivot + boom * 0.121, p.z)
    camera.updateMatrixWorld()
    this.moon.position.set(p.x - 15, 32, p.z - 23)
    this.moon.target.position.set(p.x, 0, p.z)
    this.light.position.set(p.x + cos(p.dir) * 1.45, 1.16, p.z - sin(p.dir) * 1.45)
    this.light.intensity =
      2.4 +
      (p.cast && p.atk
        ? (i === 2 ? 17 + 10 * cos(t * 58) : 18) * Math.sin(PI * (1 - p.atk / p.attackLength)) ** 2
        : 0)
    this.world.update(p, t, camera, this.used, dt)
    this.models.forEach((m, j) => (m.root.visible = j === i))
    const actor = this.models[i]
    actor.root.position.set(p.x, 0, p.z)
    actor.animate(
      t,
      p.run || 0,
      p.atk ? 1 - p.atk / p.attackLength : -1,
      p.combo,
      p.dash,
      p.stun,
      p.dir,
      p.speed,
      0,
      p.cast,
      0,
      p.draw,
      p.magic && p.atk > 0,
    )
    const progress = p.atk ? 1 - p.atk / p.attackLength : 0
    this.trail.update(t, actor, p.draw === 1 && progress > 0.19 && progress < 0.73, h.color)
    let alive = 0
    for (const m of this.enemies) {
      const { actor: a, warning, area, circle } = m.entry
      if (m.dead >= 1.14) continue
      a.root.position.set(m.x, -Math.max(0, m.dead - 0.72) * 2, m.z)
      a.root.rotation.set(m.dead ? -1.47 * T.MathUtils.smoothstep(m.dead, 0.17, 0.75) : 0, m.dir, 0, 'YXZ')
      a.animate(
        m.age,
        m.run || 0,
        m.attack ? 1 - m.attack / 0.38 : -1,
        0,
        0,
        m.hit,
        m.dir,
        m.speed,
        m.windup / m.wind,
        0,
        m.dead,
      )
      if (m.dead) continue
      alive++
      warning.visible = !!m.windup
      if (m.windup) {
        warning.position.set(m.x, 0.064, m.z)
        const r = m.rank === 2 ? 1.76 : m.range
        circle.scale.setScalar(r)
        area.scale.setScalar(r * (1 - m.windup / m.wind))
        area.material.opacity = 0.45
        circle.material.opacity = 0.8
      }
      if (m.rank === 4 && this.active) {
        $('boss').hidden = false
        $('boss').querySelector('i').style.width = pct(m.life, m.hp)
      }
      m.tag.hidden = true
      if (this.active && distance(p, m) < 27 && (m.rank !== 4 || !this.active)) {
        this.project(m, 2.8 * m.size, m.tag)
        m.tag.querySelector('i').style.width = pct(m.life, m.hp)
        m.tag.classList.toggle('attack', !!m.windup)
      }
    }
    this.fx.update(dt)
    const dest = this.active ? this.nearest() || c : c,
      meters = Math.round(distance(dest, p))
    if (!this.transition && meters > 5) {
      this.project(dest, this.active ? 3.86 : 3.42, this.beacon, true)
      this.beacon.innerHTML = `<b>◆</b>${fa(meters)} متر`
    } else this.beacon.hidden = true
    for (let j = this.numbers.length - 1; j >= 0; j--) {
      const a = this.numbers[j]
      a.t += dt
      this.project(a, a.y + 1.75 * a.t, a.dom)
      a.dom.style.opacity = clamp(1.4 - a.t * 1.8, 0, 1)
      if (a.t > 0.8) {
        a.dom.remove()
        this.numbers.splice(j, 1)
      }
    }
    $('flash').style.opacity = this.flash
    $('story').style.opacity = t < this.storyEnd ? 1 : 0
    $('hint').style.opacity = t < 10 && !this.active ? 1 : 0
    $('alert').style.opacity = t < this.noticeEnd ? 1 : 0
    $('combo').textContent = p.hits > 1 && p.hitTime > 0 ? fa(p.hits) + ' ضربه' : ''
    const defeated = (this.secondWave ? total(c) : c.enemies.length) - alive
    $('tally').textContent =
      (c.reinforcements ? (this.secondWave ? 'موج دوم' : 'موج اول') + '  •  ' : '') +
      'شکست‌خورده ' +
      fa(defeated) +
      ' از ' +
      fa(total(c))
    $('hp').textContent = fa(p.hp[i] + ' / ' + h.health)
    $('life').style.width = pct(p.hp[i], h.health)
    $('energy').style.width = p.energy + '%'
    for (let j = 0; j < 3; j++) {
      const b = $('skills').children[j],
        amount = [p.dashCD, p.cd[i], 100 - p.energy][j]
      b.classList.toggle('waiting', amount > 0.001)
      b.querySelector('strong').textContent =
        amount > 0 ? (j === 2 ? fa(p.energy) + '٪' : fa(Math.ceil(amount))) : ''
      const portrait = $('squad').children[j]
      portrait.classList.toggle('out', p.hp[j] <= 0)
      portrait.style.setProperty('--health', pct(p.hp[j], heroes[j].health))
    }
    const release = p.atk ? Math.max(0, 1 - Math.abs(progress - 0.45) * (p.magic ? 3.2 : 7)) : 0
    const impact = this.settings.shake ? Math.max(release * (p.magic ? 1 : 0.58), p.dash * 4) : 0
    this.composite.render(this.scene, camera, boom, impact, t, h.color)
  }
}
