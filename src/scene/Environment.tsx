import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { fromHero } from '../lib/heroSpace.ts'
import { night } from '../lib/night.ts'
import { wind } from '../lib/wind.ts'
import { createSnowMaterial } from '../lib/snowMaterial.ts'

/* ------------------------------------------------------------------ */
/* helpers                                                             */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed | 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** smoothstep that also works with a > b (descending edge) */
function ss(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function hash2(ix: number, iz: number) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}

function vnoise(x: number, z: number) {
  const ix = Math.floor(x)
  const iz = Math.floor(z)
  const fx = x - ix
  const fz = z - iz
  const u = fx * fx * (3 - 2 * fx)
  const v = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz)
  const b = hash2(ix + 1, iz)
  const c = hash2(ix, iz + 1)
  const d = hash2(ix + 1, iz + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

function fbm(x: number, z: number) {
  let amp = 0.5
  let sum = 0
  let f = 1
  for (let i = 0; i < 4; i++) {
    sum += amp * vnoise(x * f, z * f)
    f *= 2.03
    amp *= 0.5
  }
  return sum / 0.9375
}

/** Terrain height in hero space. Flat near the snowman and the porch, drifts behind. */
function groundHeight(x: number, z: number) {
  const r = Math.hypot(x, z)
  const n = fbm(x * 0.09 + 13.7, z * 0.09 + 4.1) * 2 - 1
  const n2 = fbm(x * 0.33 + 3.3, z * 0.33 + 8.9) * 2 - 1
  const amp = 0.02 + 0.12 * ss(4, 13, r) + 0.2 * ss(13, 30, r)
  const behind = ss(11, 20, r) * clamp01(-z / 8)
  let h = amp * (0.7 * n + 0.3 * n2) + behind * 1.9 * (0.35 + 0.65 * (n * 0.5 + 0.5))
  const lumps = fbm(x * 0.9 + 1.7, z * 0.9 + 5.2)
  h += 0.22 * (lumps - 0.45) * ss(1.6, 2.6, r) * ss(20, 8, r)
  const porch = ss(-1.2, -2.6, x) * ss(5, 3, Math.abs(z)) * ss(-14, -8, x)
  h *= ss(1.4, 3, r) * (1 - porch)
  // Snow banked up around the snowman, low enough to clear the fridge door
  h += 0.15 * Math.exp(-(((r - 1.2) / 0.38) ** 2)) * (0.45 + 0.7 * fbm(x * 1.6, z * 1.6 + 9))
  return h
}

/* ------------------------------------------------------------------ */
/* Sky                                                                 */
/* ------------------------------------------------------------------ */

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vDir = wp.xyz - cameraPosition;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`

const SKY_FRAG = /* glsl */ `
uniform float uTime;
uniform float uNight;
uniform vec3 uMoon;
uniform float uMoonlight;
uniform vec3 uPeach;
uniform vec3 uPink;
uniform vec3 uLilac;
uniform vec3 uPeri;
uniform vec3 uTop;
uniform vec3 uFar;
uniform vec3 uDeep;
uniform vec3 uCloudA;
uniform vec3 uCloudB;
varying vec3 vDir;

float h3(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float n3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float a = 0.5;
  float s = 0.0;
  for (int i = 0; i < 5; i++) {
    s += a * n3(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    a *= 0.5;
  }
  return s;
}

void main() {
  vec3 d = normalize(vDir);
  float el = degrees(asin(clamp(d.y, -1.0, 1.0)));

  // warmer glow towards the hero's right/back, cooler elsewhere
  float warm = 0.55 + 0.45 * dot(normalize(d.xz + vec2(1e-5)), normalize(vec2(0.55, -0.83)));
  vec3 peach = mix(uPink, uPeach, warm);
  vec3 pink = mix(uLilac, uPink, 0.4 + 0.6 * warm);

  vec3 up = mix(peach, pink, smoothstep(0.0, 4.5, el));
  up = mix(up, uLilac, smoothstep(3.5, 10.0, el));
  up = mix(up, uPeri, smoothstep(6.0, 12.5, el));
  up = mix(up, uTop, smoothstep(11.0, 60.0, el));

  vec3 down = mix(peach, uFar, smoothstep(0.0, 2.5, -el));
  down = mix(down, uDeep, smoothstep(2.0, 40.0, -el));

  vec3 col = mix(down, up, step(0.0, el));

  // wispy streaky clouds, stretched horizontally
  vec3 q = vec3(d.x * 5.0, d.y * 26.0, d.z * 5.0) + vec3(uTime * 0.01, 0.0, 0.0);
  float w = fbm(q * 0.5 + vec3(3.0, 1.0, 7.0));
  float n = fbm(q + w * 1.5);
  float band = smoothstep(1.0, 4.0, el) * (1.0 - smoothstep(15.0, 28.0, el));
  float c = smoothstep(0.48, 0.85, n) * band * 0.8;
  vec3 cc = mix(uCloudA, uCloudB, fbm(q * 0.6 + 9.0));
  col = mix(col, cc, c);

  if (max(uNight, uMoonlight) > 0.001) {
    // stars: one per random cell, hidden by clouds and the haze low down
    vec3 cell = d * 110.0;
    vec3 id = floor(cell);
    float pick = h3(id + 11.3);
    vec3 offset = 0.5 + 0.3 * (vec3(h3(id + 1.7), h3(id + 5.1), h3(id + 8.9)) - 0.5);
    float size = 0.16 + 0.2 * h3(id + 3.3);
    float star = step(0.9, pick) * (1.0 - smoothstep(0.0, size, length(fract(cell) - offset)));
    float twinkle = 0.75 + 0.25 * sin(uTime * (1.0 + 3.0 * h3(id + 2.2)) + pick * 400.0);
    col += uNight * vec3(0.85, 0.9, 1.0) * star * twinkle * 2.2 * smoothstep(0.5, 5.0, el) * (1.0 - c);

    // moon: a lit disc with faint seas and a soft halo
    float away = degrees(acos(clamp(dot(d, uMoon), -1.0, 1.0)));
    col += uMoonlight * (0.3 + 0.7 * uNight) * vec3(0.45, 0.55, 0.9) * 0.5 * exp(-max(away - 0.9, 0.0) * 0.8);
    if (away < 1.0) {
      float seas = 0.45 + 0.55 * smoothstep(0.3, 0.6, fbm(d * 75.0));
      col = mix(col, vec3(0.95, 0.93, 0.86) * seas, uMoonlight * (1.0 - smoothstep(0.94, 1.0, away)));
    }
  }

  col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0;

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`

const MOON_TRAVEL = 1.8 // seconds to rise or set
/** Degrees. Up, it sits in the open sky to the right of the hat in the opening view. */
const MOON = { across: 9.2, up: 8.2, down: -7, drift: 4.5 }

/** Moves the moon along its arc: up from the left, down to the right. */
function moveMoon(direction: THREE.Vector3, moon: { risen: number; side: number }, delta: number) {
  // It only changes sides at either end, so reversing midway doesn't make it jump.
  if (moon.risen === 0) moon.side = -1
  else if (moon.risen === 1) moon.side = 1
  const step = Math.min(delta, 0.1) / MOON_TRAVEL
  moon.risen = THREE.MathUtils.clamp(moon.risen + (night.on ? step : -step), 0, 1)

  const height = Math.sin((moon.risen * Math.PI) / 2)
  const up = THREE.MathUtils.lerp(MOON.down, MOON.up, height)
  const across = THREE.MathUtils.degToRad(MOON.across + moon.side * MOON.drift * (1 - moon.risen))
  direction
    .copy(
      fromHero(Math.sin(across), Math.tan(THREE.MathUtils.degToRad(up)), -Math.cos(across)),
    )
    .normalize()
  // Fades only once it is down behind the horizon
  return THREE.MathUtils.smoothstep(up, -6.5, -4)
}

/** Each sky colour at dusk and at night. */
const SKY_COLORS = Object.entries({
  uPeach: ['#ff9a70', '#33457f'],
  uPink: ['#d28ea8', '#28386f'],
  uLilac: ['#8672c4', '#18245a'],
  uPeri: ['#626cc4', '#0f1845'],
  uTop: ['#5f6dc0', '#070c2a'],
  uFar: ['#8f86c4', '#1d2856'],
  uDeep: ['#7580c0', '#121a40'],
  uCloudA: ['#e592b0', '#2c3a72'],
  uCloudB: ['#9a80cc', '#202c62'],
}).map(([name, [dusk, dark]]) => ({
  name,
  dusk: new THREE.Color(dusk),
  dark: new THREE.Color(dark),
}))

/** Toggles night, but only if nothing solid is in front of the sky. */
function onSkyClick(event: ThreeEvent<MouseEvent>, scene: THREE.Scene) {
  if (event.delta > 5) return // an orbit drag
  const solid: THREE.Object3D[] = []
  scene.traverseVisible((object) => {
    if ((object as THREE.Mesh).isMesh) solid.push(object)
  })
  const raycaster = new THREE.Raycaster(event.ray.origin, event.ray.direction)
  const [nearest] = raycaster.intersectObjects(solid, false)
  if (nearest?.object === event.eventObject) night.on = !night.on
}

function Sky() {
  const scene = useThree((state) => state.scene)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: SKY_VERT,
        fragmentShader: SKY_FRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        uniforms: {
          uTime: { value: 0 },
          uNight: { value: 0 },
          uMoon: { value: new THREE.Vector3(0, -1, 0) },
          uMoonlight: { value: 0 },
          ...Object.fromEntries(
            SKY_COLORS.map(({ name, dusk }) => [name, { value: dusk.clone() }]),
          ),
        },
      }),
    [],
  )
  const moon = useRef({ risen: 0, side: -1 })
  useFrame((state, delta) => {
    const { uTime, uNight, uMoon, uMoonlight } = material.uniforms
    uTime.value = state.clock.elapsedTime
    uNight.value = night.level
    uMoonlight.value = moveMoon(uMoon.value, moon.current, delta)
    for (const { name, dusk, dark } of SKY_COLORS) {
      material.uniforms[name].value.lerpColors(dusk, dark, night.level)
    }
  })
  // Drawn after the solid objects, so the shader skips the pixels they cover.
  return (
    <mesh renderOrder={1000} frustumCulled={false} onClick={(event) => onSkyClick(event, scene)}>
      <sphereGeometry args={[60, 48, 32]} />
      <primitive object={material} attach="material" />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */
/* Ground + mounds                                                     */
/* ------------------------------------------------------------------ */

function Ground() {
  const geometry = useMemo(() => {
    const rings = 180
    const segs = 240
    const maxR = 45
    const positions: number[] = []
    const normals: number[] = []
    const indices: number[] = []
    const e = 0.06
    for (let i = 0; i <= rings; i++) {
      const r = maxR * Math.pow(i / rings, 2)
      for (let j = 0; j <= segs; j++) {
        const a = (j / segs) * Math.PI * 2
        const x = Math.cos(a) * r
        const z = Math.sin(a) * r
        const y = groundHeight(x, z)
        positions.push(x, y, z)
        const dx = (groundHeight(x + e, z) - groundHeight(x - e, z)) / (2 * e)
        const dz = (groundHeight(x, z + e) - groundHeight(x, z - e)) / (2 * e)
        const l = Math.hypot(dx, 1, dz)
        normals.push(-dx / l, 1 / l, -dz / l)
      }
    }
    const row = segs + 1
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j < segs; j++) {
        const a = i * row + j
        const b = a + row
        // wound so the top faces up
        indices.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    g.setIndex(indices)
    g.computeBoundingSphere()
    return g
  }, [])
  const material = useMemo(() => createSnowMaterial('#e2e7ff'), [])

  return (
    <mesh geometry={geometry} material={material} receiveShadow />
  )
}

/* ------------------------------------------------------------------ */
/* Pine trees                                                          */
/* ------------------------------------------------------------------ */

/** Unit-height scalloped, snow laden pine with vertex colours. */
function buildPine(tiers: number, seg: number, seed: number, flatCol?: boolean) {
  const rnd = mulberry32(seed)
  const pos: number[] = []
  const col: number[] = []
  const idx: number[] = []
  const c = new THREE.Color()
  const push = (x: number, y: number, z: number, hex: string) => {
    c.set(hex)
    pos.push(x, y, z)
    col.push(c.r, c.g, c.b)
    return pos.length / 3 - 1
  }

  // trunk
  {
    const rows: number[][] = []
    for (const [y, r] of [
      [0.14, 0.022],
      [0, 0.03],
    ] as const) {
      const ring: number[] = []
      for (let j = 0; j < 6; j++) {
        const a = (j / 6) * Math.PI * 2
        ring.push(push(Math.cos(a) * r, y, Math.sin(a) * r, '#3a2c36'))
      }
      rows.push(ring)
    }
    for (let j = 0; j < 6; j++) {
      const k = (j + 1) % 6
      idx.push(rows[0][j], rows[0][k], rows[1][j], rows[0][k], rows[1][k], rows[1][j])
    }
  }

  const lobeBase = Math.max(5, Math.round(seg / 4))
  for (let i = 0; i < tiers; i++) {
    const t = tiers > 1 ? i / (tiers - 1) : 0
    const baseY = 0.09 + 0.62 * t
    const apexY = baseY + 0.29 + (i === tiers - 1 ? 0.0 : 0.0)
    const R = 0.27 * (1 - 0.8 * t) + 0.03
    const lobes = lobeBase + (i % 2)
    const phase = rnd() * Math.PI * 2
    const droop = 0.055 * (R / 0.3)

    const apex = push(0, apexY, 0, flatCol ? '#e6e8fa' : '#f1f2ff')
    const mid: number[] = []
    const rim: number[] = []
    const under: number[] = []
    const underCenter = push(0, baseY + 0.045, 0, '#1d2f3d')
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2
      const lobe = 0.5 + 0.5 * Math.cos(lobes * a + phase)
      const rr = R * (0.9 + 0.17 * lobe + (rnd() - 0.5) * 0.08)
      const ry = baseY - droop * lobe + (rnd() - 0.5) * 0.012
      const ca = Math.cos(a)
      const sa = Math.sin(a)
      const my = apexY + (ry - apexY) * 0.55 + 0.035 * (R / 0.3)
      mid.push(push(ca * rr * 0.55, my, sa * rr * 0.55, flatCol ? '#dcdff5' : '#e8eafc'))
      rim.push(push(ca * rr, ry, sa * rr, flatCol ? '#c6cbea' : '#cfd5f2'))
      under.push(push(ca * rr, ry, sa * rr, '#2c4859'))
    }
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg
      idx.push(apex, mid[k], mid[j])
      idx.push(mid[j], mid[k], rim[j], mid[k], rim[k], rim[j])
      idx.push(underCenter, under[j], under[k])
    }
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

function FeaturedTree({ x, z, height, rot }: { x: number; z: number; height: number; rot: number }) {
  const geometry = useMemo(() => buildPine(7, 40, 11 + Math.round(height * 10)), [height])
  const y = groundHeight(x, z) - 0.1
  return (
    <mesh
      geometry={geometry}
      position={[x, y, z]}
      rotation={[0, rot, 0]}
      scale={[height * 1.05, height, height * 1.05]}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial vertexColors color="#b9c6f5" roughness={0.95} />
    </mesh>
  )
}

const FEATURED: { x: number; z: number; height: number; rot: number }[] = [
  { x: 6.1, z: -20, height: 4.1, rot: 0.4 },
  { x: 4.75, z: -24, height: 3.3, rot: 1.9 },
]

function Treeline() {
  const ref = useRef<THREE.InstancedMesh>(null)
  const geometry = useMemo(() => buildPine(6, 20, 5, true), [])
  const material = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), [])
  const items = useMemo(() => {
    const rnd = mulberry32(4242)
    const out: { x: number; y: number; z: number; w: number; h: number; rot: number; tone: number }[] = []
    const ring = (count: number, r0: number, r1: number, h0: number, h1: number) => {
      for (let i = 0; i < count; i++) {
        const a = ((i + rnd() * 0.9) / count) * Math.PI * 2
        const r = r0 + rnd() * (r1 - r0)
        const x = Math.cos(a) * r
        const z = Math.sin(a) * r
        // Keep the opening view of the featured trees clear
        const slope = x / (11.3 - z)
        if (z < 0 && r < 30 && slope > 0.1 && slope < 0.3) continue
        const h = h0 + rnd() * (h1 - h0)
        out.push({
          x,
          z,
          y: groundHeight(x, z) - 0.15,
          h,
          w: h * (0.9 + rnd() * 0.3),
          rot: rnd() * Math.PI * 2,
          tone: rnd(),
        })
      }
    }
    ring(60, 18, 27, 2, 3.4)
    ring(130, 27, 42, 2.6, 4.8)
    return out
  }, [])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const e = new THREE.Euler()
    const col = new THREE.Color()
    const dark = new THREE.Color('#7f86c4')
    const light = new THREE.Color('#a9a6dc')
    items.forEach((it, i) => {
      e.set(0, it.rot, 0)
      q.setFromEuler(e)
      m.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.w, it.h, it.w))
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, col.copy(dark).lerp(light, it.tone))
    })
    mesh.count = items.length
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [items])

  return (
    <instancedMesh ref={ref} args={[geometry, material, items.length]} frustumCulled={false} />
  )
}

/* ------------------------------------------------------------------ */
/* Snowfall                                                            */
/* ------------------------------------------------------------------ */

const SNOW_VERT = /* glsl */ `
attribute float aSize;
attribute float aRank;
uniform float uScale;
uniform float uAmount;
uniform vec3 uVelocity;
varying float vA;
varying vec2 vStreak;
varying float vStretch;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = max(-mv.z, 0.1);
  // Motion blur: stretch each flake along the way it is moving on screen
  vec2 travel = (modelViewMatrix * vec4(uVelocity, 0.0)).xy;
  float speed = length(travel);
  vStretch = 1.0 + min(speed * 0.45, 2.2);
  vStreak = speed > 0.001 ? travel / speed : vec2(1.0, 0.0);
  gl_PointSize = clamp(aSize * uScale / d, 1.5, 36.0) * vStretch;
  // Harder wind brings more flakes into the air
  vA = smoothstep(0.6, 3.0, d) * (1.0 - smoothstep(uAmount - 0.1, uAmount, aRank));
}
`
const SNOW_FRAG = /* glsl */ `
uniform sampler2D uMap;
varying float vA;
varying vec2 vStreak;
varying float vStretch;
void main() {
  vec2 p = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y);
  vec2 q = vec2(dot(p, vStreak), dot(p, vec2(-vStreak.y, vStreak.x)) * vStretch);
  if (abs(q.y) > 0.5) discard;
  vec4 t = texture2D(uMap, q + 0.5);
  gl_FragColor = vec4(0.97, 0.96, 1.0, t.a * vA * 0.9);
}
`

function Snowfall() {
  const COUNT = 2600
  const W = 26
  const H = 10
  const data = useMemo(() => {
    const rnd = mulberry32(2024)
    const base = new Float32Array(COUNT * 3)
    const speed = new Float32Array(COUNT)
    const phase = new Float32Array(COUNT)
    const size = new Float32Array(COUNT)
    const rank = new Float32Array(COUNT)
    for (let i = 0; i < COUNT; i++) {
      base[i * 3] = (rnd() - 0.5) * W
      base[i * 3 + 1] = rnd() * H
      base[i * 3 + 2] = (rnd() - 0.5) * W
      rank[i] = i / COUNT
      speed[i] = 0.22 + rnd() * 0.35
      phase[i] = rnd() * Math.PI * 2
      size[i] = 0.035 + Math.pow(rnd(), 2.2) * 0.075
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(base), 3))
    geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    geometry.setAttribute('aRank', new THREE.BufferAttribute(rank, 1))
    return { base, speed, phase, geometry }
  }, [])

  const material = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
      g.addColorStop(0, 'rgba(255,255,255,1)')
      g.addColorStop(0.35, 'rgba(255,255,255,0.85)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, 64, 64)
    }
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    return new THREE.ShaderMaterial({
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
      uniforms: { uMap: { value: map }, uScale: { value: 800 }, uAmount: { value: 0.4 }, uVelocity: { value: new THREE.Vector3() } },
    })
  }, [])

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const cam = state.camera as THREE.PerspectiveCamera
    material.uniforms.uScale.value =
      (state.size.height * state.gl.getPixelRatio()) / (2 * Math.tan((cam.fov * Math.PI) / 360))
    const attr = data.geometry.getAttribute('position') as THREE.BufferAttribute
    const arr = attr.array as Float32Array
    const b = data.base
    const s = wind.strength
    const blow = 0.1 + 6.5 * s ** 2
    const lift = 1 + 1.2 * s
    const flutter = 1 - 0.6 * s
    material.uniforms.uAmount.value = 0.1 + 0.95 * s ** 1.6
    material.uniforms.uVelocity.value.set(blow, -0.4 * lift, 0)
    for (let i = 0; i < COUNT; i++) {
      // Everything streams the same way, lighter flakes a little faster
      b[i * 3] += blow * (0.7 + data.speed[i]) * dt
      if (b[i * 3] > W / 2) b[i * 3] -= W
      b[i * 3 + 1] -= data.speed[i] * lift * dt
      if (b[i * 3 + 1] < 0) b[i * 3 + 1] += H
      const p = data.phase[i]
      arr[i * 3] = b[i * 3] + Math.sin(t * 0.35 + p) * 0.5 * flutter
      // Gusts toss the flakes up and down as they go by
      arr[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 2.3 + p * 3) * 0.22 * s
      arr[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 0.27 + p * 1.7) * 0.4
    }
    attr.needsUpdate = true
  })

  return <points geometry={data.geometry} material={material} frustumCulled={false} renderOrder={5} />
}

/* ------------------------------------------------------------------ */

export function Environment() {
  return (
    <group>
      <fog attach="fog" args={['#7d82cc', 13, 60]} />
      <Sky />
      <Ground />
      {FEATURED.map((f, i) => (
        <FeaturedTree key={i} {...f} />
      ))}
      <Treeline />
      <Snowfall />
    </group>
  )
}
