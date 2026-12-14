import * as T from 'three'
import { clamp, sin, cos, PI } from './mesh'
const { smoothstep: smooth, lerp: mix } = T.MathUtils
const down = new T.Vector3(0, -1, 0)

// Coordinates here are in the moving pelvis frame. A single animated grip
// drives both hands, including while the hilt is still seated at the hip.
export function swordPose({ torso, arms, blade, bare, socket, id }) {
  const target = new T.Vector3(),
    pole = new T.Vector3(),
    upper = new T.Vector3(),
    fore = new T.Vector3()
  const local = new T.Quaternion(),
    a = new T.Quaternion(),
    b = new T.Quaternion(),
    rot = new T.Euler()
  const palm = new T.Vector3(),
    support = new T.Vector3(),
    ready = new T.Vector3(),
    held = new T.Quaternion()
  function place({ arm, elbow, s }, point, weight) {
    if (!weight) return
    local.copy(torso.quaternion).invert()
    target.copy(point).sub(torso.position).applyQuaternion(local).divide(torso.scale).sub(arm.position)
    const lengthToPalm = target.length()
    const d = clamp(lengthToPalm, 0.085, 0.7479)
    // Keep the prop in the palm at the limit of reach, even during a
    // running attack, where the chest is leaning into the stride.
    if (s === 1 && lengthToPalm > d && weight === 1) {
      point
        .copy(target)
        .multiplyScalar(d / lengthToPalm)
        .add(arm.position)
        .multiply(torso.scale)
        .applyQuaternion(torso.quaternion)
        .add(torso.position)
    }
    target.normalize()
    pole.set(s * 0.79, -1, 0.54)
    pole.addScaledVector(target, -target.dot(pole)).normalize()
    const length = (0.352 ** 2 + d * d - 0.396 ** 2) / (2 * d)
    upper
      .copy(target)
      .multiplyScalar(length)
      .addScaledVector(pole, Math.sqrt(Math.max(0, 0.352 ** 2 - length * length)))
    fore.copy(target).multiplyScalar(d).sub(upper)
    a.setFromUnitVectors(down, upper.normalize())
    b.setFromUnitVectors(down, fore.normalize()).premultiply(local.copy(a).invert())
    arm.quaternion.slerp(a, weight)
    elbow.quaternion.slerp(b, weight)
  }
  return ({ t, draw, run, cycle, u, combo, magic, reach, strike, whip, slash, dodging }) => {
    const grip = smooth(draw, 0, 0.24),
      pull = smooth(draw, 0.23, 0.59),
      unsheathe = smooth(draw, 0.47, 0.995)
    const sway = sin(t * 2.85),
      step = sin(cycle) * run
    socket.position.set(-0.177, 1.172 + 0.019 * step, -0.349)
    socket.rotation.set(
      -0.32 + 0.11 * run - 0.11 * pull * (1 - unsheathe),
      -3.55 - 0.045 * step - 0.086 * slash,
      0.06,
      'YXZ',
    )
    palm
      .set(0, 0, 0.386 * pull)
      .applyQuaternion(socket.quaternion)
      .add(socket.position)
    support.set(0, 0, -0.31).applyQuaternion(socket.quaternion).add(socket.position)
    // The three attacks have separate lead, contact and recovery paths.
    // Blade rotation follows the shoulder with a small delay.
    const right = combo === 1 ? -1 : 1
    const cut = smooth(u, 0.245, 0.665)
    let yaw = -1.19 - 0.67 * run,
      pitch = -0.265 + 0.044 * sway - 0.093 * step,
      roll = -0.18
    ready.set(0.348 + 0.056 * run, 1.236 + 0.019 * sway + 0.056 * step, -0.394 - 0.076 * run)
    let twoHands = 0
    if (reach > 0) {
      let sweep = right * mix(-1.52, 1.62, cut),
        bank = right * 0.64 * (1 - 2 * cut) + 0.085
      let x = right * (0.36 - 0.64 * strike),
        y = 1.64 - 0.45 * strike,
        z = -0.45 - 0.248 * whip
      if (combo === 1) {
        y = 1.22 + 0.392 * strike
        bank = -0.57 + 1.11 * cut
      }
      if (combo === 2) {
        twoHands = reach
        x = 0.164 - 0.229 * strike
        y = 1.98 - 0.78 * strike
        z = -0.328 - 0.36 * whip
        bank = 1.73 - 2.28 * cut
        sweep = -0.36 + 0.84 * cut
      }
      if (magic) {
        twoHands = id === 2 ? reach : 0
        if (id === 0) {
          x = 0.45 - 0.71 * strike
          y = 1.175 + 0.285 * strike + 0.09 * whip
          z = -0.34 - 0.405 * whip
          sweep = -2.36 + 4.54 * cut
          bank = -0.43 + 0.84 * cut
        } else if (id === 1) {
          x = -0.14 + 0.563 * strike
          y = 1.11 + 0.809 * strike
          z = -0.444 - 0.235 * whip
          sweep = 1.03 - 2.19 * cut
          bank = -0.69 + 2.41 * cut
        } else {
          bank = 1.92 - 2.56 * cut
          sweep = -0.62 + 1.36 * cut
        }
      }
      ready.lerp(target.set(x, y, z), reach)
      pitch = mix(pitch, bank, reach)
      yaw = mix(yaw, sweep, reach)
      roll += right * (1.53 * cut - 0.6) * reach
    }
    ready.y -= dodging * 0.14
    ready.z -= dodging * 0.203
    held.setFromEuler(rot.set(pitch, yaw, roll, 'YXZ'))
    blade.position.copy(palm).lerp(ready, unsheathe)
    blade.position.y += 0.19 * sin(PI * unsheathe)
    blade.position.z -= 0.098 * sin(PI * unsheathe)
    blade.quaternion.copy(socket.quaternion).slerp(held, unsheathe)
    const visible = mix(0.285 * pull, 1, smooth(draw, 0.52, 0.79))
    const flare = bare.userData.flare
    const energy = magic ? sin(u * PI) ** 2 : whip * 0.36
    flare.visible = energy > 0.018
    flare.scale.setScalar((0.26 + energy * 1.92) * visible)
    flare.material.opacity = energy
    bare.visible = visible > 0.001
    bare.scale.set(1, Math.max(0.001, visible), Math.max(0.001, visible))
    bare.position.z = -0.255 * (1 - visible)
    place(arms[1], blade.position, grip)
    const brace = grip * (1 - unsheathe)
    const balance = reach * (1 - twoHands)
    support.lerp(target.set(-0.466, 1.37 + 0.16 * whip, 0.192 * strike - 0.103), unsheathe)
    support.lerp(target.set(0, 0, 0.157).applyQuaternion(blade.quaternion).add(blade.position), twoHands)
    place(arms[0], support, Math.max(brace, unsheathe * (twoHands + balance * 0.82)))
  }
}
