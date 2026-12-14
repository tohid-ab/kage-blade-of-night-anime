import * as T from 'three'
import { texture, random, PI, cos, sin } from './mesh'

// A repeating print on the displaced water surface. The crest, inside
// curves and spray all flow at a different rate from the radial swell.
export function waveInk() {
  const tile = texture(1024, 512, (g) => {
    const r = random(37)
    const fill = (c, d) => {
      g.fillStyle = c
      g.fill(new Path2D(d))
    }
    const ink = '#0a1d59',
      teal = '#01b2db',
      cream = '#fffcee'
    for (let x = -1024; x < 2048; x += 1024) {
      g.save()
      g.translate(x, 0)
      fill(ink, 'M-16 301 C235 299 251 63 513 69 C685 73 816 201 1024 301 L1052 512H-16Z')
      fill('#1547bc', 'M-16 322 C256 311 308 41 616 101 C433 135 432 337 760 380 Q865 403 1040 380V512H-16Z')
      fill(
        teal,
        'M-16 351 C291 297 287 128 498 121 C348 180 316 433 792 411 C530 466 366 356 352 307 Q210 431 -16 422Z',
      )
      fill('#95f6ff', 'M-16 376 Q203 363 314 234 C218 385 138 395 -16 400Z')
      fill('#0f2879', 'M-16 420 C220 426 270 316 333 260 Q344 382 533 426 Q733 492 1040 415V512H-16Z')
      fill('#3795ee', 'M-16 444 Q163 468 284 394 Q465 541 1040 439V488Q426 553 288 432Q143 504 -16 478Z')
      fill('#efffff', 'M-16 461Q130 469 233 431Q124 493 -16 465ZM391 349Q509 430 670 427Q472 449 391 349Z')
      fill(
        cream,
        'M-16 302C220 325 239 80 492 56C678 37 785 187 728 274Q715 214 676 177Q712 270 617 308Q643 278 646 253Q592 282 560 230Q603 244 613 197Q581 220 551 202Q605 150 540 142Q575 171 517 203Q531 159 482 153Q428 152 399 223Q403 180 421 155Q375 171 362 241Q343 232 347 208Q309 226 299 288Q276 277 285 255Q250 304 178 320Q235 294 217 282Q138 329 -16 319Z',
      )
      fill(
        '#8ddffa',
        'M537 79Q676 55 706 199Q643 91 601 133Q621 150 611 173Q580 110 537 79ZM315 187Q427 70 512 96Q399 103 315 187Z',
      )
      fill(ink, 'M448 139Q515 110 537 148Q470 125 421 198Q425 161 448 139Z')
      for (let j = 0; j < 45; j++) {
        const a = r() * PI * 1.23 - 0.33
        const x = 525 + cos(a) * (238 + 100 * r()),
          y = 236 - sin(a) * (146 + 78 * r())
        g.beginPath()
        g.ellipse(x, y, 2 + r() * 10, 1 + r() * 7, -a, 0, PI * 2)
        g.fillStyle = cream
        g.fill()
      }
      g.restore()
    }
  })
  tile.wrapS = T.RepeatWrapping
  tile.anisotropy = 4
  return tile
}
