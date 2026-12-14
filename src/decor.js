// A rough ink stroke with individual dry bristles, used for the menu highlight.
export function brush() {
  const c = document.createElement('canvas'),
    g = c.getContext('2d')
  c.width = 980
  c.height = 190
  const fill = g.createLinearGradient(0, 0, c.width, 0)
  fill.addColorStop(0, '#ac0513')
  fill.addColorStop(0.43, '#ed1c29')
  fill.addColorStop(1, '#b60316')
  g.fillStyle = g.strokeStyle = fill
  for (let i = 0; i < 760; i++) {
    const t = Math.random(),
      y = 21 + t * 148,
      edge = Math.abs(t - 0.5) * 2
    const l = 16 + Math.random() ** 1.7 * 123 + edge * 70 + (1 - t) * 25
    const r = 953 - Math.random() ** 2 * 105 - edge * 55 - t * 50
    g.globalAlpha = 0.25 + Math.random() * 0.7
    g.lineWidth = 1 + Math.random() * (4 - edge * 3)
    g.beginPath()
    g.moveTo(l, y + Math.random() * 7)
    g.quadraticCurveTo(500, y + 10 * Math.sin(t * 7), r, y - 7 + Math.random() * 9)
    g.stroke()
  }
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 155
    g.fillRect(
      Math.random() < 0.5 ? x : 980 - x,
      Math.random() * 151 + 14,
      1 + Math.random() * 6,
      Math.random() * 4,
    )
  }
  document.documentElement.style.setProperty('--ink', 'url(' + c.toDataURL() + ')')
}
export function wind(canvas) {
  const g = canvas.getContext('2d')
  const leaves = Array.from({ length: 78 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    p: Math.random() * 6,
    r: i < 12 ? Math.random() * 9 + 5 : Math.random() * 1.8 + 0.4,
  }))
  let t0 = 0
  function frame(t) {
    if (canvas.parentNode.hidden) return
    requestAnimationFrame(frame)
    if (t - t0 < 32) return
    const dt = Math.min(0.05, (t - t0) / 1000)
    t0 = t
    if (canvas.width !== innerWidth || canvas.height !== innerHeight) {
      canvas.width = innerWidth
      canvas.height = innerHeight
    }
    g.clearRect(0, 0, innerWidth, innerHeight)
    for (const p of leaves) {
      const leaf = p.r > 4
      p.p += dt * (leaf ? 1.55 : 2.2)
      p.x -= dt * (0.018 + 0.002 * p.r)
      p.y += dt * (leaf ? 0.046 + 0.02 * Math.sin(p.p) : -0.033)
      if (p.x < -0.03) p.x = 1.03
      if (p.y > 1.03) p.y = -0.03
      if (p.y < -0.04) p.y = 1.03
      g.save()
      g.translate(p.x * innerWidth + Math.cos(p.p) * 13, p.y * innerHeight)
      g.globalAlpha = 0.52 + Math.sin(p.p) * 0.32
      g.fillStyle = leaf ? '#e1281e' : '#ffb460'
      if (leaf) {
        g.rotate(p.p)
        g.scale(p.r, p.r * Math.cos(p.p))
        g.beginPath()
        g.moveTo(-1, 0)
        g.quadraticCurveTo(-0.3, -0.7, 1, 0)
        g.quadraticCurveTo(0.36, 0.6, -1, 0)
        g.fill()
      } else {
        g.shadowColor = '#ff6a29'
        g.shadowBlur = 7
        g.fillRect(0, 0, p.r * 1.9, p.r)
      }
      g.restore()
    }
  }
  requestAnimationFrame(frame)
}
