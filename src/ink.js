import * as T from 'three'
import { texture, PI, TAU, sin, cos } from './mesh'

// A limited set of painted values, with the key light defined in camera
// coordinates so that faces and small folds read through a full orbit.
export function inkCharacter(root, enemy) {
  const converted = new Map()
  root.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.material.isMeshBasicMaterial) return
    const old = o.material
    if (converted.has(old)) {
      o.material = converted.get(old)
      return
    }
    const locks = !!old.userData.hair
    const m = new T.MeshBasicMaterial({
      color: old.color,
      map: old.map,
      vertexColors: old.vertexColors,
      side: old.side,
    })
    m.onBeforeCompile = (s) => {
      s.vertexShader =
        'varying vec3 N;varying vec3 V;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        N=normalMatrix*normal;
        V=-mvPosition.xyz;
      `,
        )
      s.fragmentShader =
        'varying vec3 N;varying vec3 V;\n' +
        s.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        float key=dot(n,normalize(vec3(-.48,.74,.57)));
        float light=smoothstep(.03,.095,key);
        vec3 moon=mix(vec3(.36,.365,.565),vec3(.94,.95,1.04),light);
        moon*=mix(vec3(.66,.65,.79),vec3(1.),smoothstep(-.61,-.56,key));
        float edge=1.-abs(dot(n,normalize(V)));
        float rim=smoothstep(.62,.79,edge)*smoothstep(-.15,.42,n.y-n.x*.42);
        outgoingLight=outgoingLight*moon;
        ${
          locks
            ? `
          float sheen=smoothstep(.46,.55,key)*(1.-smoothstep(.63,.74,key));
          outgoingLight+=sheen*(.071+outgoingLight*.21)*vec3(.93,.85,1.1);
          outgoingLight*=1.-.62*smoothstep(.7,.91,edge);
        `
            : ''
        }
        outgoingLight+=rim*vec3(.19,.26,.39)*${enemy ? '.32' : '.76'};
        #include <opaque_fragment>
      `,
        )
    }
    m.customProgramCacheKey = () => `ink:${enemy}:${locks}`
    o.material = m
    converted.set(old, m)
  })
}

// Large dyed motifs remain legible at normal gameplay distance. Smaller
// interlocking patterns sit along the hem and underneath the larger strokes.
export function haori(id) {
  const map = texture(1024, 768, (g) => {
    const [base, half, light, paper] = [
      ['#0c2349', '#0e5185', '#1eb6cc', '#d4fff1'],
      ['#510c28', '#ac1729', '#f64b19', '#ffdc80'],
      ['#221546', '#422280', '#9660e8', '#fff4d9'],
    ][id]
    const fill = (c, d) => {
      g.fillStyle = c
      g.fill(new Path2D(d))
    }
    const stroke = (c, t, d) => {
      g.strokeStyle = c
      g.lineWidth = t
      g.stroke(new Path2D(d))
    }
    g.fillStyle = base
    g.fillRect(0, 0, 1024, 768)
    for (let j = 0; j < 9; j++)
      for (let i = -1; i <= 7; i++) {
        const x = 158 * i + (j % 2) * 79,
          y = j * 88 + 3
        g.save()
        g.translate(x, y)
        if (id === 0) {
          for (let k = 0; k < 4; k++) {
            g.beginPath()
            g.arc(0, 0, 72 - 14 * k, -PI, 0)
            g.strokeStyle = '#2772a58e'
            g.lineWidth = 5
            g.stroke()
          }
        } else if (id === 1) {
          for (let k = 0; k < 5; k++) {
            g.rotate(TAU / 5)
            fill('#be254b88', 'M0 0Q-29 -19 -7 -38L0 -32L7 -38Q24 -18 0 0Z')
          }
        } else {
          stroke(
            '#895cbb88',
            4,
            'M0 -61L53 -30V30L0 61L-53 30V-30ZM0 -61V61M53 30L-53 -30M-53 30L53 -30M0 0L-32 -17L0 -61L32 -17L0 0L0 32L-53 30M0 32L53 30',
          )
        }
        g.restore()
      }
    for (let i = -1; i <= 2; i++) {
      g.save()
      g.translate(i * 512, 0)
      if (id === 0) {
        fill(half, 'M0 576Q103 558 183 356Q253 167 425 207Q314 221 294 327Q238 477 518 559L528 770H0Z')
        fill(light, 'M0 518C190 548 132 261 357 224C204 283 336 468 512 518V731H0Z')
        fill(base, 'M0 617C127 578 120 521 205 452C195 537 265 608 512 617V767H0Z')
        fill(
          paper,
          'M97 511C200 360 166 140 394 182Q466 202 454 263Q412 196 363 228Q406 218 404 270Q361 229 337 257Q377 263 357 314Q332 277 318 293Q345 324 311 357Q314 319 286 327Q272 354 272 392Q238 332 267 268Q198 325 197 395Q195 362 181 360Q171 461 97 511',
        )
        for (let k = 0; k < 3; k++)
          stroke(
            k === 0 ? paper : light,
            10 - 2 * k,
            `M0 ${626 + k * 36}Q149 ${538 + k * 38} 236 ${591 + k * 41}T512 ${626 + k * 36}`,
          )
        for (let j = 0; j < 18; j++) {
          g.fillStyle = paper
          g.beginPath()
          g.arc(284 + sin(j * 8.11) * 207, 267 + cos(j * 0.83) * 138, 4 + (j % 5) * 2, 0, TAU)
          g.fill()
        }
      } else if (id === 1) {
        fill(half, 'M0 626C262 458 125 225 379 95C271 221 464 346 358 516L498 399L524 581V776H-12Z')
        fill(
          light,
          'M0 729C123 591 84 424 176 341Q171 468 234 484Q330 420 269 231C471 518 296 496 336 636L475 484Q448 631 512 729V768H0Z',
        )
        fill(
          paper,
          'M0 701C94 697 186 556 147 472Q259 533 212 626Q324 612 299 411Q363 565 269 671Q421 618 386 521Q514 658 400 710L512 701V768H0Z',
        )
        fill('#ffd465', 'M233 306Q192 247 260 192Q236 233 233 306M439 356Q394 313 467 232Q433 292 439 356')
      } else {
        fill(half, 'M-16 736L204 541L113 518L407 159L345 417L449 436L271 737Z')
        fill(light, 'M0 735L271 453L147 498L444 100L280 395L427 332L168 735Z')
        fill(paper, 'M40 732L295 441L237 458L375 241L284 423L360 393L87 732Z')
        stroke('#e6b678', 7, 'M234 711L461 408L409 425L519 224')
      }
      g.restore()
    }
    for (const [y, h, c] of [
      [699, 69, '#101329'],
      [704, 7, '#ffd688'],
      [749, 7, '#ffd688'],
    ]) {
      g.fillStyle = c
      g.fillRect(0, y, 1024, h)
    }
    for (let x = 0; x < 1024; x += 40) fill('#ffd688', `M${x} 732l13 -9 13 9-13 9Z`)
  })
  map.anisotropy = 8
  return new T.MeshStandardMaterial({ map, side: T.DoubleSide })
}
