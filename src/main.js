import '@fontsource-variable/vazirmatn'
import './style.css'
import { heroes, fa, art, controls, chapters, shrines, bounds } from './data'
import { icon } from './icons'
import { brush, wind } from './decor'
import { initAudio, sfx } from './sound'

const $ = (id) => document.getElementById(id)
function read(k) {
  try {
    return JSON.parse(localStorage.getItem('kage-' + k))
  } catch {
    return null
  }
}
function save(k, value) {
  try {
    localStorage.setItem('kage-' + k, JSON.stringify(value))
  } catch {}
}
const settings = {
  audio: true,
  music: true,
  blood: true,
  shake: true,
  quality: 1,
  sensitivity: 1,
  difficulty: 1,
  ...read('options'),
}
let current = 0,
  focus = 0,
  game,
  screen = 'menu',
  panel = '',
  init = false,
  checkpoint = read('save'),
  menuItems
const tool = (id, title, ico) =>
  `<button class="round" data-act="${id}" aria-label="${title}" title="${title}">${icon(ico, 21)}</button>`
const action = (id, title, red = false) =>
  `<button data-act="${id}" class="action ${red ? 'ink' : ''}">${title}</button>`
const face = (i, keys = false) =>
  `<button aria-label="${heroes[i].name}" title="${heroes[i].name}، ${heroes[i].title}" data-hero="${i}" style="--element:${heroes[i].color};--art:url(${art(i)})"><span></span>${keys ? ' <kbd>' + (i + 1) + '</kbd>' : ''}</button>`
function tools() {
  $('tools').innerHTML =
    tool('audio', settings.audio ? 'قطع صدا' : 'وصل صدا', settings.audio ? 'sound' : 'mute') +
    (document.fullscreenEnabled
      ? tool('full', 'تمام‌صفحه', document.fullscreenElement ? 'small' : 'full')
      : '') +
    (screen === 'game' ? tool('map', 'نقشه (M)', 'map') + tool('pause', 'توقف (Esc)', 'pause') : '')
}
function buildMenu() {
  menuItems = [
    ['new', 'شروع بازی', 'swords'],
    ['heroes', 'قهرمانان', 'people'],
    ['guide', 'راهنمای بازی', 'book'],
    ['settings', 'تنظیمات', 'settings'],
  ]
  if (checkpoint) menuItems.unshift(['continue', 'ادامهٔ بازی', 'play'])
  $('menu').innerHTML = menuItems
    .map(([id, label, ic], i) => `<button data-act="${id}" data-index="${i}">${icon(ic)}${label}</button>`)
    .join('')
  $('menu').classList.toggle('more', !!checkpoint)
  highlight(0)
}
function highlight(i) {
  focus = (i + menuItems.length) % menuItems.length
  Array.from($('menu').children).forEach((el, j) => el.classList.toggle('ink', j === focus))
}
function select(i) {
  current = (i + 3) % 3
  const h = heroes[current]
  Array.from($('covers').children).forEach((im, j) => im.classList.toggle('show', current === j))
  document
    .querySelectorAll('#cast button,#roster button')
    .forEach((b) => b.classList.toggle('chosen', Number(b.dataset.hero) === current))
  $('identity').innerHTML =
    `<b>${h.name}</b><i></i>${h.title} <em style="color:${h.color}">${icon(h.icon, 21)}</em>`
  if (panel === 'heroes') roster()
}
function roster() {
  const h = heroes[current]
  $('bio').innerHTML =
    `<div class="heroName" style="color:${h.color}">${icon(h.icon)} ${h.name}، ${h.title}</div>
    <p>${h.lore}</p><div class="stats">جان ${fa(h.health)}　 •　 ضربه ${fa(h.attack)}　 •　 سرعت ${fa(h.speed)}</div>
    <h3><kbd>Q</kbd> ${h.skill}</h3><p>${h.action}</p><h3><kbd>E</kbd> ${h.ult}</h3><p>${h.finisher}</p>`
}
function settingsBody() {
  const options = {
    sensitivity: ['کم', 'متوسط', 'زیاد'],
    difficulty: ['داستانی', 'عادی', 'دشوار'],
    quality: ['سبک', 'متعادل', 'بالا'],
  }
  return Object.entries({
    difficulty: 'درجهٔ سختی',
    quality: 'کیفیت تصویر',
    sensitivity: 'حساسیت موس',
    audio: 'صدای بازی',
    music: 'موسیقی',
    blood: 'نمایش خون',
    shake: 'لرزش دوربین',
  })
    .map(
      ([id, label]) =>
        `<button class="option" data-setting="${id}">${label}<span class="${settings[id] === false ? 'off' : ''}">${options[id]?.[settings[id]] ?? (settings[id] ? 'روشن' : 'خاموش')}</span></button>`,
    )
    .join('')
}
function mapBody() {
  const pos = ({ x, z }) => `left:${50 + (x * 50) / bounds[0]}%;top:${50 + (z * 50) / bounds[1]}%`
  const { player, stage, used } = game
  return `<div class="map"><svg viewBox="-105 -132 210 264"><path d="M0 124 ${chapters.map((c) => 'L' + c.x + ' ' + c.z).join(' ')}" fill="none" stroke="#b49a67" stroke-dasharray="2 2"/></svg>
    ${chapters.map((c, i) => `<div class="pin ${i === stage ? 'active' : ''}" style="${pos(c)}"><small>${i < stage ? '✓' : fa(i + 1)}</small><b>${c.name}</b></div>`).join('')}
    ${shrines.map(([x, z], i) => (used.has(i) ? '' : `<div class="heart" style="${pos({ x, z })}">${icon('heart', 16)}</div>`)).join('')}
    <div class="you" style="${pos(player)}"></div></div>
    <div class="legend"><span>● شما</span>　<span>◆ مقصد</span>　<span>♡ زیارتگاه شفا</span></div>`
}
function dialog(page, title, body, closable = true) {
  panel = page
  const el = $('overlay')
  el.hidden = false
  el.innerHTML = `<section class="sheet ${page}" role="dialog" aria-modal="true" aria-label="${title}">
    ${closable ? tool('close', 'بازگشت', 'close') : ''}<h2>${title}</h2>${body}</section>`
  el.querySelector('.action,.option,.round')?.focus({ preventScroll: true })
}
function open(page) {
  game?.pause()
  if (page === 'pause')
    dialog(
      page,
      'توقف بازی',
      `<div class="center muted">${chapters[game.stage].name}</div>${action('resume', 'ادامهٔ بازی', true) + action('restart', 'تکرار مرحله') + action('guide', 'راهنمای بازی') + action('settings', 'تنظیمات') + action('home', 'منوی اصلی')}`,
    )
  if (page === 'new')
    dialog(
      page,
      'سفر تازه',
      `<p class="center">با شروع سفر تازه، پیشرفت ذخیره‌شده جایگزین می‌شود.</p>${action('confirm', 'شروع بازی', true)}${action('close', 'بازگشت')}`,
    )
  if (page === 'heroes') {
    dialog(
      page,
      'قهرمانان',
      `<div class="faces" id="roster" dir="ltr">${heroes.map((_, i) => face(i)).join('')}</div><article id="bio"></article>${action('close', 'انتخاب قهرمان', true)}`,
    )
    select(current)
  }
  if (page === 'guide')
    dialog(
      page,
      'راهنمای بازی',
      `<p>نشان طلایی را دنبال کن. حمله با نگه داشتن دکمه تکرار می‌شود و خودکار نزدیک‌ترین دشمن را هدف می‌گیرد. از دایرهٔ قرمز بیرون بپر.</p>
    <div class="keys">${controls.map(([key, name]) => `<div>${name}<kbd>${key}</kbd></div>`).join('')}</div>
    <p>با نزدیک شدن به دشمن یا حمله، شمشیر خودکار از قلاف بیرون می‌آید. بعد از مبارزه دوباره به قلاف برمی‌گردد. با ضربه زدن انرژی بگیر. با جاخالی از حصارها عبور کن. برای احیای گروه به زیارتگاه‌های سبز برو. بازی در آغاز هر مرحله ذخیره می‌شود.</p><p class="mobileHelp">در نمایشگر لمسی از اهرم سمت چپ و دکمه‌های سمت راست استفاده کن. برای چرخاندن دوربین روی تصویر بکش.</p>`,
    )
  if (page === 'settings') dialog(page, 'تنظیمات', `<div id="options">${settingsBody()}</div>`)
  if (page === 'map') dialog(page, 'درهٔ ماه', mapBody())
  if (page === 'dead')
    dialog(
      page,
      'سقوط شمشیرزنان',
      `<p class="center">هر سه قهرمان از پا افتادند. از آغاز همین مرحله دوباره تلاش کن.</p>${action('restart', 'تلاش دوباره', true) + action('home', 'منوی اصلی')}`,
      false,
    )
  if (page === 'won')
    dialog(
      page,
      'طلوع در دره',
      `<p>با شکست کورو، مه از دامنهٔ کوه کنار رفت. فانوس‌بان‌ها به خانه برگشتند و نخستین پرتو صبح به سقف معبد رسید.</p><p class="stats">۵ مرحله　 •　 ${fa(game.kills)} دشمن شکست خورد</p>${action('confirm', 'سفر دوباره', true) + action('home', 'منوی اصلی')}`,
      false,
    )
}
function close() {
  if (['dead', 'won', 'loading'].includes(panel)) return
  if (screen === 'game' && ['settings', 'guide'].includes(panel)) return open('pause')
  panel = ''
  $('overlay').hidden = true
  game?.resume()
}
function home() {
  game?.dispose()
  game = null
  screen = 'menu'
  $('title').hidden = false
  $('game').hidden = true
  panel = ''
  $('overlay').hidden = true
  tools()
  buildMenu()
  wind($('wind'))
}
async function launch(stage) {
  if (init) return
  init = true
  game?.dispose()
  game = null
  dialog('loading', 'درهٔ ماه', `<div class="loading"></div>`, false)
  try {
    const { Game, prepareMaterials } = await import('./game')
    await prepareMaterials()
    $('game').hidden = false
    game = new Game(settings, current, stage, {
      face,
      tool,
      dialog: open,
      hero: (i) => select(i),
      save: (stage) => {
        checkpoint = stage == null ? null : { stage }
        save('save', checkpoint)
      },
    })
    screen = 'game'
    $('title').hidden = true
    panel = ''
    tools()
    close()
  } catch (e) {
    console.error(e)
    screen = 'menu'
    $('game').hidden = true
    $('title').hidden = false
    dialog(
      'error',
      'خطا در اجرای بازی',
      '<p>بارگذاری صحنه ممکن نشد. دسترسی به WebGL 2 و شتاب‌دهی سخت‌افزاری مرورگر را بررسی کن.</p>',
    )
  } finally {
    init = false
  }
}
function setting(id) {
  settings[id] = typeof settings[id] === 'boolean' ? !settings[id] : (settings[id] + 1) % 3
  save('options', settings)
  initAudio(settings)
  if (panel === 'settings') $('options').innerHTML = settingsBody()
  tools()
}
function act(id) {
  sfx('select')
  switch (id) {
    case 'full':
      ;(document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen()
      ).catch(() => {})
      break
    case 'audio':
      setting('audio')
      break
    case 'close':
    case 'resume':
      close()
      break
    case 'home':
      home()
      break
    case 'new':
      checkpoint ? open('new') : launch(0)
      break
    case 'confirm':
      launch(0)
      break
    case 'continue':
      launch(checkpoint.stage)
      break
    case 'restart':
      launch(game.stage)
      break
    default:
      open(id)
  }
}
document.addEventListener('pointerdown', () => initAudio(settings), { passive: true })
document.addEventListener('click', (e) => {
  if (e.target === $('overlay')) return close()
  const b = e.target.closest('button')
  if (!b) return
  const { act: id, hero, setting: opt } = b.dataset
  if (id) act(id)
  if (opt) {
    setting(opt)
    sfx('nav')
    $('options')
      .querySelector('[data-setting="' + opt + '"]')
      .focus()
  }
  if (hero != null) {
    if (screen === 'game') game.switchTo(+hero)
    else {
      select(+hero)
      sfx('change', +hero)
    }
  }
})
document.addEventListener('fullscreenchange', tools)
$('menu').addEventListener('pointerover', (e) => {
  const b = e.target.closest('button')
  if (b && +b.dataset.index !== focus) {
    highlight(+b.dataset.index)
    sfx('nav')
  }
})
window.addEventListener('keydown', (e) => {
  initAudio(settings)
  const k = e.code
  if (e.repeat || init) return
  if (panel) {
    if (k === 'Escape' || (k === 'KeyM' && panel === 'map')) {
      e.preventDefault()
      close()
    }
    if (panel === 'heroes' && ['ArrowLeft', 'ArrowRight'].includes(k))
      select(current + (k === 'ArrowRight' ? 1 : -1))
    if (k === 'Tab' || ['ArrowUp', 'ArrowDown'].includes(k)) {
      const buttons = Array.from($('overlay').querySelectorAll('button'))
      const dir = k === 'ArrowUp' || e.shiftKey ? -1 : 1
      e.preventDefault()
      buttons[(buttons.indexOf(document.activeElement) + dir + buttons.length) % buttons.length]?.focus()
    }
  } else if (screen === 'menu') {
    if (k === 'Enter') {
      e.preventDefault()
      act(menuItems[focus][0])
      return
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      highlight(focus + (k === 'ArrowDown' ? 1 : -1))
      sfx('nav')
    }
    if (k === 'ArrowLeft' || k === 'ArrowRight') {
      select(current + (k === 'ArrowLeft' ? -1 : 1))
      sfx('change', current)
    }
    if (/Digit[123]/.test(k)) select(+k.at(-1) - 1)
  } else if (k === 'Escape' || k === 'KeyM') open(k === 'Escape' ? 'pause' : 'map')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && game && !panel) open('pause')
})
brush()
$('covers').innerHTML = heroes.map((h, i) => `<img src="${art(i)}" draggable="false" alt="" />`).join('')
$('cast').innerHTML = heroes.map((_, i) => face(i)).join('')
select(0)
home()
