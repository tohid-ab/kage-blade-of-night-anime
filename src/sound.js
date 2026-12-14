// Synthesized ambience, plucked strings, drums and transient combat effects.
let ctx,
  master,
  music,
  hiss,
  beat = 0,
  muted = false
function tone(freq, duration, amp, shape = 'sine', end = freq, to = master, delay = 0) {
  if (!ctx || muted) return
  const now = ctx.currentTime + delay,
    o = ctx.createOscillator(),
    a = ctx.createGain()
  o.type = shape
  o.frequency.setValueAtTime(freq, now)
  o.frequency.exponentialRampToValueAtTime(end, now + duration)
  a.gain.setValueAtTime(0, now)
  a.gain.linearRampToValueAtTime(amp, now + Math.min(0.018, duration * 0.15))
  a.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  o.connect(a).connect(to)
  o.start(now)
  o.stop(now + duration)
}
function noise(freq, duration, gain) {
  const b = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    a = ctx.createGain(),
    now = ctx.currentTime
  b.buffer = hiss
  f.type = 'bandpass'
  f.frequency.setValueAtTime(freq, now)
  f.frequency.exponentialRampToValueAtTime(freq * 0.14, now + duration)
  a.gain.setValueAtTime(gain, now)
  a.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  b.connect(f).connect(a).connect(master)
  b.start()
  b.stop(now + duration)
}
function score() {
  if (muted || document.hidden) return
  const notes = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46]
  const index = [
    0, 2, 3, -1, 5, 6, 5, -1, 3, 2, 1, -1, 0, -1, -1, 2, 3, -1, 4, 3, 2, 1, 0, -1, 2, -1, 1, 0, -1, -1, -1,
    -1,
  ][beat % 32]
  if (beat % 4 === 0) {
    tone(92, 0.95, 0.27, 'sine', 42, music)
    tone(notes[[0, 1, 3, 2][(beat >> 3) % 4]] / 4, 4, 0.13, 'triangle', 73, music)
  }
  if (index !== -1) {
    const n = notes[index]
    tone(n, 1.6, 0.067, 'triangle', n * 0.997, music)
    tone(n * 2, 0.24, 0.025, 'sine', n * 2, music)
    tone(n, 1.2, 0.023, 'sine', n, music, 0.31)
  }
  beat++
}
export function initAudio(settings) {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.connect(ctx.destination)
    music = ctx.createGain()
    music.connect(master)
    hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const raw = hiss.getChannelData(0)
    for (let i = 0; i < raw.length; i++) raw[i] = Math.random() * 2 - 1
    setInterval(score, 480)
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  muted = !settings.audio
  master.gain.setTargetAtTime(muted ? 0 : 0.6, ctx.currentTime, 0.025)
  music.gain.setTargetAtTime(settings.music ? 0.66 : 0, ctx.currentTime, 0.05)
}
export function sfx(type, idx = 0) {
  if (!ctx || muted) return
  switch (type) {
    case 'nav':
      tone(530, 0.15, 0.075, 'sine', 350)
      break
    case 'select':
      tone(440, 0.5, 0.19)
      tone(660, 0.65, 0.09, 'sine', 660, master, 0.08)
      break
    case 'change':
      noise(4500, 0.45, 0.23)
      tone(400 + idx * 70, 0.6, 0.19, 'sine', 800)
      break
    case 'draw':
      noise(6140, 0.28, 0.24)
      tone(2010, 0.54, 0.047, 'sine', 2380)
      tone(3470, 0.4, 0.02, 'sine', 3530, master, 0.058)
      break
    case 'sheathe':
      noise(3300, 0.19, 0.155)
      tone(371, 0.12, 0.105, 'triangle', 94)
      tone(1471, 0.28, 0.037, 'sine', 1432)
      break
    case 'swing':
      noise(3100, 0.32, 0.42)
      tone(200, 0.21, 0.16, 'triangle', 46)
      break
    case 'hit':
      noise(1700, 0.2, 0.63)
      tone(150, 0.22, 0.45, 'sine', 35)
      tone(1150, 0.17, 0.055, 'triangle', 820)
      break
    case 'hurt':
      tone(170, 0.32, 0.25, 'sawtooth', 31)
      noise(610, 0.28, 0.65)
      break
    case 'break':
      noise(900, 0.43, 0.8)
      tone(190, 0.18, 0.16, 'triangle', 60)
      break
    case 'cast':
      noise([3900, 940, 7200][idx], 1.35, 0.85)
      tone(165, 0.64, 0.46, 'sine', 36)
      tone([610, 215, 950][idx], 0.78, 0.16, 'triangle', 125)
      break
    case 'danger':
      tone(80, 0.48, 0.22, 'triangle', 135)
      break
    case 'win':
      for (const [i, f] of [294, 392, 440, 587, 880].entries())
        tone(f, 1.8, 0.19, 'triangle', f, master, i * 0.15)
      break
  }
}
