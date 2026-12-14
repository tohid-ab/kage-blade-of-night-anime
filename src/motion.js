import { swordPose } from './poses'
import * as T from 'three'
import { sin, cos, clamp, PI, TAU } from './mesh'
const mix = T.MathUtils.lerp
const smooth = T.MathUtils.smoothstep
const follow = (old, target, speed, dt) => mix(old, target, 1 - Math.exp(-speed * dt))
const delta = (a) => Math.atan2(sin(a), cos(a))

// One stride is two footfalls. Solve the two leg links for a planted ankle
// during support and a raised ankle during recovery.
function stride(leg, cycle, run, sprint, drop, lunge, dodge, fallen) {
  const { hip, knee, foot, s } = leg
  const u = (cycle / TAU + (s > 0 ? 0.5 : 0)) % 1
  const support = 0.43 - 0.12 * sprint
  const lift = u > support ? sin((PI * (u - support)) / (1 - support)) : 0
  const zPhase = u < support ? (2 * u) / support - 1 : cos((PI * (u - support)) / (1 - support))
  const forward =
    run * zPhase * (0.327 + 0.055 * sprint) + (1 - run) * s * 0.105 + lunge * s * 0.18 + dodge * s * 0.24
  const vertical = clamp(0.958 - drop - lift * run * (0.245 + 0.09 * sprint) - fallen * 0.32, 0.32, 0.958)
  const c = clamp((vertical ** 2 + forward ** 2 - 0.492 ** 2 - 0.474 ** 2) / (2 * 0.492 * 0.474), -1, 1)
  const bend = -Math.acos(c)
  const angle = Math.atan2(-forward, vertical) - Math.atan2(0.474 * sin(bend), 0.492 + 0.474 * c)
  hip.rotation.set(angle, s * 0.07, s * (0.055 + 0.098 * (1 - run) + lunge * 0.1 + fallen * 0.25), 'ZXY')
  knee.rotation.x = bend
  foot.rotation.x = -angle - bend - 0.42 * lift * run
}

export function motion({
  root,
  body,
  head,
  eyes,
  torso,
  legs,
  arms,
  tails,
  flags,
  pony,
  blade,
  bare,
  socket,
  profile,
  enemy,
  id,
}) {
  let cycle = 0,
    run = 0,
    sprint = 0,
    previousTime = 0,
    heading = 0,
    twist = 0,
    lean = 0,
    fall = 0,
    wind = 0

  const pose = enemy ? null : swordPose({ torso, arms, blade, bare, socket, id })
  return function animate(
    t,
    targetRun,
    attack = -1,
    combo = 0,
    dash = 0,
    hit = 0,
    dir = 0,
    speed = 0,
    charging = 0,
    cast = 0,
    dead = 0,
    draw = 0,
    magic = false,
  ) {
    const dt = clamp(t - previousTime, 0, 0.09)
    if (t - previousTime > 0.23 || previousTime === 0) heading = dir
    previousTime = t
    const turn = delta(dir - heading)
    heading += turn * (1 - Math.exp(-dt * (attack >= 0 || dash ? 32 : 15)))
    root.rotation.y = heading
    twist = follow(twist, clamp(turn, -1, 1), 9, dt)
    const dodging = dash > 0 ? sin(PI * clamp(dash / 0.215, 0, 1)) : 0
    run = follow(run, dead ? 0 : targetRun, 15, dt)
    sprint = follow(sprint, !enemy && speed > 10 ? 1 : 0, 10, dt)
    cycle = (cycle + dt * (enemy ? 8.9 : 12.6 + 3.8 * sprint) * (0.24 + 0.76 * run)) % TAU
    const breath = sin(2.85 * t)
    const u = clamp(attack, 0, 1)
    const strike = smooth(u, 0.19, 0.635)
    const reach = smooth(u, 0, 0.24) * (1 - smooth(u, 0.65, 1))
    const whip = sin(PI * strike)
    const hand = combo === 1 ? -1 : 1
    const turnToHip = !enemy ? 0.435 * smooth(draw, 0, 0.26) * (1 - smooth(draw, 0.46, 0.92)) : 0
    const slash =
      hand * reach * (strike * 2 - 1) * (enemy ? 1 : magic ? [1, -0.83, 0.52][id] : combo === 2 ? 0.42 : 0.77)
    const weight = reach * (0.49 + 0.51 * whip)
    const loss = clamp(hit * 5.1, 0, 1)
    const brace = charging ? sin((PI / 2) * clamp(1 - charging, 0, 1)) : 0
    fall = dead ? smooth(dead, 0.03, 0.82) : 0
    const bob = 0.08 * run * (0.68 + 0.32 * cos(cycle * 2))
    const drop =
      0.025 + bob + 0.012 * (1 + breath) + 0.155 * weight + 0.24 * dodging + 0.18 * fall + 0.05 * loss
    body.position.set(0.03 * run * sin(cycle) + 0.075 * slash, -drop, 0)
    body.rotation.z = twist * 0.091
    torso.position.y = 1.077 + 0.008 * breath
    lean = follow(lean, run * (0.225 + 0.11 * sprint) + dodging * 0.67, 16, dt)
    torso.rotation.set(
      -(enemy ? 0.165 : 0.042) - lean - 0.27 * weight + 0.35 * loss + 0.28 * brace + 0.5 * fall,
      0.144 * sin(cycle) * run + 0.95 * slash + turnToHip - 0.47 * brace,
      0.049 * run * cos(cycle) + twist * 0.14 + 0.15 * slash - 0.19 * loss,
      'YXZ',
    )
    head.rotation.set(
      -torso.rotation.x * 0.64 + 0.03 * breath,
      -0.59 * slash - 0.51 * turnToHip - 0.13 * run * sin(cycle) - twist * 0.33,
      -torso.rotation.z * 0.4,
    )
    eyes.scale.y = 0.99 - 0.934 * Math.pow(Math.max(0, cos(t * 1.49)), 386)
    if (profile) profile.lid.value = 1 - eyes.scale.y
    for (const leg of legs) stride(leg, cycle, run, sprint, drop, weight, dodging, fall)
    for (const { arm, elbow, s } of arms) {
      const dominant = s === 1 || enemy
      const swing = run * sin(cycle + 0.32) * s
      let pitch = -0.098 - 0.7 * swing + 0.062 * breath
      let spread = 0.22 + 0.125 * run + 0.045 * breath + 0.28 * dodging
      let curl = 0.37 + 0.64 * run + 0.23 * swing
      if (enemy) {
        pitch += 0.27 + brace * 1.43 + reach * (1.6 - 1.45 * strike)
        spread += 0.15 + brace * 0.5 + reach * 0.29
        curl += 0.16 + 0.65 * brace - 0.25 * whip
      } else if (dominant) {
        pitch += reach * (0.76 + 0.34 * whip) + 0.65 * (cast > 0 ? reach : 0)
        spread += 0.14 + reach * (0.52 - 0.37 * whip)
        curl += reach * (0.58 - 0.65 * whip)
      } else {
        pitch += reach * (0.39 - 0.85 * strike)
        spread += reach * 0.38
        curl += 0.52 * reach
      }
      arm.rotation.set(
        pitch - 0.14 * loss - 0.41 * fall,
        dominant ? -0.86 * slash : 0.28 * slash,
        s * spread,
        'YXZ',
      )
      elbow.rotation.set(curl, -s * 0.12, -s * 0.096)
    }
    if (pose) pose({ t, draw, run, cycle, u, combo, magic, reach, strike, whip, slash, dodging })
    for (const [n, tail] of tails.entries()) {
      const s = n === 0 ? -1 : 1
      tail.rotation.x =
        -0.08 - 0.38 * run - 0.18 * weight - 0.061 * sin(t * 4.6 + n) - 0.11 * sin(cycle + n * PI) * run
      tail.rotation.y = 0.091 * run * sin(cycle) + 0.27 * twist + 0.12 * slash
      tail.rotation.z = s * (0.033 + 0.076 * run + 0.087 * weight) + 0.05 * sin(t * 4 + n)
    }
    wind = follow(wind, run + 0.19 * dodging + 0.28 * weight, 6.5, dt)
    for (const flag of flags) flag.wave(t, wind, twist, slash)
    if (pony) {
      pony.rotation.x = -wind * 0.39 - 0.22 * weight + 0.136 * sin(t * 4) + 0.13 * run * cos(cycle * 2)
      pony.rotation.y = 0.15 * sin(t * 3.6) + twist * 0.46 + 0.61 * slash
    }
  }
}
