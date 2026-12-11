import { useMemo } from 'react'
import {
  BufferGeometry,
  CanvasTexture,
  CapsuleGeometry,
  CatmullRomCurve3,
  DoubleSide,
  Float32BufferAttribute,
  RepeatWrapping,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from 'three'

// ---------------------------------------------------------------- seeded rng
function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ------------------------------------------------------------ body ellipsoids
interface Ell {
  cy: number
  a: number
  b: number
}
const LOWER: Ell = { cy: 0.8, a: 1.33, b: 1.05 }
const MIDDLE: Ell = { cy: 2.05, a: 1.03, b: 0.9 }
const HEAD: Ell = { cy: 3.13, a: 0.74, b: 0.72 }

/** Radius of the ellipsoid's horizontal cross-section at height y (0 if outside). */
function ellR(e: Ell, y: number) {
  const k = 1 - ((y - e.cy) / e.b) ** 2
  return k > 0 ? e.a * Math.sqrt(k) : 0
}
function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

// ------------------------------------------------------------------ textures
const RED = '#c8203f'
const RED_DARK = '#86152e'
const CREAM = '#f3e4dc'
const CREAM_DARK = '#b99f93'

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('2d canvas unavailable')
  return { c, ctx }
}

/** V-stitch columns running along +x (the length of the scarf). */
function drawStitches(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  fg: string,
  bg: string | null,
  hl: string | null,
) {
  const cw = 32
  const ch = 32
  if (bg) {
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (let j = 0; j < h / ch; j++) {
    for (let i = 0; i < w / cw; i++) {
      const x = i * cw
      const y = j * ch
      const path = () => {
        ctx.beginPath()
        ctx.moveTo(x + 4, y + 3)
        ctx.lineTo(x + 27, y + 16)
        ctx.lineTo(x + 4, y + 29)
      }
      ctx.strokeStyle = fg
      ctx.lineWidth = 10
      path()
      ctx.stroke()
      if (hl) {
        ctx.strokeStyle = hl
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.moveTo(x + 5, y + 1)
        ctx.lineTo(x + 25, y + 13)
        ctx.stroke()
      }
    }
  }
}

function drawStitchBump(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  drawStitches(ctx, w, h, '#fff', null, null)
}

function finishTex(c: HTMLCanvasElement, color: boolean, repeat: boolean) {
  const t = new CanvasTexture(c)
  if (color) t.colorSpace = SRGBColorSpace
  if (repeat) {
    t.wrapS = RepeatWrapping
    t.wrapT = RepeatWrapping
  }
  t.anisotropy = 8
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

function tileTextures() {
  const col = makeCanvas(128, 128)
  drawStitches(col.ctx, 128, 128, RED, RED_DARK, '#e0405c')
  const bump = makeCanvas(128, 128)
  drawStitchBump(bump.ctx, 128, 128)
  const t = finishTex(col.c, true, true)
  return { map: t, bump: finishTex(bump.c, false, true) }
}

function snowflakePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, lw: number) {
  ctx.lineCap = 'round'
  ctx.lineWidth = lw
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3 + Math.PI / 2
    const dx = Math.cos(a)
    const dy = Math.sin(a)
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + dx * r, cy + dy * r)
    ctx.stroke()
    for (const f of [0.45, 0.72]) {
      const bx = cx + dx * r * f
      const by = cy + dy * r * f
      const bl = r * (f === 0.45 ? 0.38 : 0.26)
      for (const s of [-1, 1]) {
        const ba = a + s * 0.75
        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl)
        ctx.stroke()
      }
    }
  }
  ctx.beginPath()
  ctx.arc(cx, cy, lw * 0.9, 0, Math.PI * 2)
  ctx.fill()
}

/** Build a stitched canvas, then paint cream motifs (also stitched) over it. */
function motifTextures(
  w: number,
  h: number,
  motif: (ctx: CanvasRenderingContext2D) => void,
) {
  const base = makeCanvas(w, h)
  drawStitches(base.ctx, w, h, RED, RED_DARK, '#e0405c')

  const cream = makeCanvas(w, h)
  drawStitches(cream.ctx, w, h, CREAM, CREAM_DARK, '#ffffff')

  const mask = makeCanvas(w, h)
  mask.ctx.fillStyle = '#fff'
  mask.ctx.strokeStyle = '#fff'
  motif(mask.ctx)

  cream.ctx.globalCompositeOperation = 'destination-in'
  cream.ctx.drawImage(mask.c, 0, 0)
  base.ctx.drawImage(cream.c, 0, 0)

  const bump = makeCanvas(w, h)
  drawStitchBump(bump.ctx, w, h)
  return { map: finishTex(base.c, true, true), bump: finishTex(bump.c, false, true) }
}

// Tail texture: x runs up from the tail's end, y runs across it.
const TAIL_PX = 640

function tailTextures(length: number, width: number) {
  const w = Math.ceil((length * TAIL_PX) / 32) * 32
  const h = Math.ceil((width * TAIL_PX) / 32) * 32
  return motifTextures(w, h, (ctx) => {
    for (const x of [64, 400]) {
      ctx.fillRect(x, 0, 22, h)
      ctx.lineWidth = 10
      ctx.beginPath()
      for (let y = -16, i = 0; y <= h + 16; y += 16, i++) {
        const side = x === 64 ? 1 : -1
        const px = x + 11 + side * (i % 2 ? 22 : 8)
        if (i === 0) ctx.moveTo(px, y)
        else ctx.lineTo(px, y)
      }
      ctx.stroke()
    }
    snowflakePath(ctx, 243, h / 2, Math.min(112, h * 0.43), 17)
  })
}

function backPatchTexture() {
  const S = 256
  const t = makeCanvas(S, S)
  const base = makeCanvas(S, S)
  drawStitches(base.ctx, S, S, CREAM, CREAM_DARK, '#ffffff')
  const mask = makeCanvas(S, S)
  mask.ctx.fillStyle = '#fff'
  mask.ctx.strokeStyle = '#fff'
  snowflakePath(mask.ctx, S / 2, S / 2, S * 0.42, 14)
  base.ctx.globalCompositeOperation = 'destination-in'
  base.ctx.drawImage(mask.c, 0, 0)
  t.ctx.drawImage(base.c, 0, 0)
  return finishTex(t.c, true, false)
}

// ----------------------------------------------------------------- geometry
function scaleUV(g: BufferGeometry, su: number, sv: number) {
  const uv = g.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv)
  uv.needsUpdate = true
  return g
}

function rollGeometry(y0: number, radius: number, r: number, phase: number) {
  const pts: Vector3[] = []
  const n = 72
  for (let i = 0; i < n; i++) {
    const th = (i / n) * Math.PI * 2
    const y = y0 + 0.016 * Math.sin(2 * th + phase) + 0.008 * Math.sin(3 * th + phase * 2)
    const R = radius + 0.012 * Math.sin(5 * th + phase)
    pts.push(new Vector3(R * Math.sin(th), y, R * Math.cos(th)))
  }
  const curve = new CatmullRomCurve3(pts, true, 'catmullrom', 0.5)
  const g = new TubeGeometry(curve, 220, r, 18, true)
  return scaleUV(g, Math.round(curve.getLength() / 0.2), Math.round((2 * Math.PI * r) / 0.2))
}

interface TailSpec {
  /** Angle around the body from the front, radians; negative is the viewer's left. */
  topAngle: number
  endAngle: number
  topY: number
  endY: number
  width: number
  /** Distance outside the body at the top and the bottom. */
  offTop: number
  offEnd: number
}

const HALF_THICK = 0.05
const STEPS = 60
const AROUND = 40

/** A thick ribbon draped down the front of the (round) body. */
function buildTail(spec: TailSpec) {
  // Cloth hangs: once it has been pushed out it bridges dips instead of following them in.
  const radii: number[] = []
  for (let i = 0; i <= STEPS; i++) {
    const t = i / STEPS
    const y = spec.topY + (spec.endY - spec.topY) * t
    const body = Math.max(ellR(MIDDLE, y), ellR(HEAD, y), Math.min(ellR(LOWER, y), 1.04))
    const r = body + spec.offTop + (spec.offEnd - spec.offTop) * Math.min(1, t * 2.2)
    radii.push(Math.max(r, t < 0.3 ? 0.9 + spec.offTop * 0.3 : radii[i - 1] - 0.004))
  }
  for (let pass = 0; pass < 8; pass++) {
    for (let i = 1; i < STEPS; i++) {
      radii[i] = 0.25 * radii[i - 1] + 0.5 * radii[i] + 0.25 * radii[i + 1]
    }
  }

  const at = (t: number, across: number, out: number) => {
    const y = spec.topY + (spec.endY - spec.topY) * t
    const f = Math.min(STEPS - 1, Math.floor(t * STEPS))
    const r = radii[f] + (radii[f + 1] - radii[f]) * (t * STEPS - f)
    const widen = 0.86 + 0.14 * smoothstep(0, 0.5, t)
    const ease = t ** 1.1
    const angle =
      spec.topAngle + (spec.endAngle - spec.topAngle) * ease + ((across * spec.width) / 2 / r) * widen
    return new Vector3((r + out) * Math.sin(angle), y, (r + out) * Math.cos(angle))
  }

  const pos: number[] = []
  const uv: number[] = []
  const idx: number[] = []
  const round = (v: number, p: number) => Math.sign(v) * Math.abs(v) ** p
  for (let i = 0; i <= STEPS; i++) {
    for (let k = 0; k <= AROUND; k++) {
      const a = (k / AROUND) * Math.PI * 2
      const across = round(Math.cos(a), 0.45)
      const out = round(Math.sin(a), 0.6) * HALF_THICK
      const p = at(i / STEPS, across, out)
      pos.push(p.x, p.y, p.z)
      uv.push(1 - i / STEPS, (across + 1) / 2)
    }
  }
  for (let i = 0; i < STEPS; i++) {
    for (let k = 0; k < AROUND; k++) {
      const a = i * (AROUND + 1) + k
      const b = a + AROUND + 1
      idx.push(a, a + 1, b, a + 1, b + 1, b)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()

  const rnd = mulberry(Math.round(spec.width * 1000))
  const tassels = [-0.8, -0.4, 0, 0.4, 0.8].map((across) => {
    const p = at(1, across, 0)
    return { pos: p.setY(p.y - 0.075 - rnd() * 0.025), lean: across * 0.08 }
  })
  return { geo, tassels, length: spec.topY - spec.endY, width: spec.width }
}

// -------------------------------------------------------------------- scarf
export function Scarf() {
  const tile = useMemo(() => tileTextures(), [])
  const patchTex = useMemo(() => backPatchTexture(), [])

  const rolls = useMemo(
    () => [rollGeometry(2.67, 0.72, 0.13, 0.4), rollGeometry(2.52, 0.79, 0.13, 2.1)],
    [],
  )
  const tails = useMemo(
    () =>
      [
        { topAngle: -0.2, endAngle: -0.34, topY: 2.6, endY: 1.86, width: 0.36, offTop: 0.1, offEnd: 0.12 },
        { topAngle: -0.34, endAngle: -0.72, topY: 2.74, endY: 1.72, width: 0.46, offTop: 0.14, offEnd: 0.24 },
      ].map((spec) => {
        const built = buildTail(spec)
        return { ...built, textures: tailTextures(built.length, built.width) }
      }),
    [],
  )
  const tasselGeo = useMemo(() => new CapsuleGeometry(0.036, 0.15, 6, 12), [])

  const knit = (
    <meshStandardMaterial map={tile.map} bumpMap={tile.bump} bumpScale={2.2} roughness={1} />
  )

  // Cream snowflake on the back of the wrap
  const patchAngle = Math.PI + 0.5

  return (
    <group>
      {rolls.map((g, i) => (
        <mesh key={i} geometry={g} castShadow receiveShadow>
          {knit}
        </mesh>
      ))}

      {tails.map(({ geo, tassels, textures }, i) => (
        <group key={i}>
          <mesh geometry={geo} castShadow receiveShadow>
            <meshStandardMaterial
              map={textures.map}
              bumpMap={textures.bump}
              bumpScale={2.2}
              roughness={1}
              side={DoubleSide}
            />
          </mesh>
          {tassels.map((t, j) => (
            <mesh
              key={j}
              geometry={tasselGeo}
              position={t.pos}
              rotation={[0, 0, t.lean]}
              castShadow
              receiveShadow
            >
              <meshStandardMaterial color="#b92536" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}

      <mesh
        position={[0.945 * Math.sin(patchAngle), 2.56, 0.945 * Math.cos(patchAngle)]}
        rotation={[0, patchAngle, 0]}
        receiveShadow
      >
        <planeGeometry args={[0.28, 0.28]} />
        <meshStandardMaterial map={patchTex} transparent alphaTest={0.4} roughness={1} />
      </mesh>
    </group>
  )
}
