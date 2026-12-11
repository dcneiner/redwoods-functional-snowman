import { useMemo } from 'react'
import { BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, LatheGeometry, Quaternion, Vector2, Vector3 } from 'three'

/** Slightly irregular tapered tube along a curve (rounded ends are added as spheres). */
function branchGeometry(points: [number, number, number][], r0: number, r1: number, seed: number) {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, 'catmullrom', 0.5)
  const segs = 28
  const radial = 10
  const frames = curve.computeFrenetFrames(segs, false)
  const pos: number[] = []
  const nor: number[] = []
  const idx: number[] = []
  const c = new Vector3()
  for (let i = 0; i <= segs; i++) {
    const t = i / segs
    curve.getPointAt(t, c)
    const r = (r0 + (r1 - r0) * t) * (1 + 0.1 * Math.sin(t * 11 + seed) + 0.05 * Math.sin(t * 27 + seed * 2))
    const N = frames.normals[i]
    const B = frames.binormals[i]
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2
      const sx = Math.cos(a)
      const sy = Math.sin(a)
      const nx = N.x * sx + B.x * sy
      const ny = N.y * sx + B.y * sy
      const nz = N.z * sx + B.z * sy
      pos.push(c.x + nx * r, c.y + ny * r, c.z + nz * r)
      nor.push(nx, ny, nz)
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j
      const b = (i + 1) * (radial + 1) + j
      idx.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3))
  g.setIndex(idx)
  return g
}

type V3 = [number, number, number]
interface Branch {
  pts: V3[]
  r0: number
  r1: number
  seed: number
}

function makeArm(side: 1 | -1): Branch[] {
  const s = side
  const m = (x: number, y: number, z: number): V3 => [x * s, y, z]
  // left (side -1) from hero study; right is slightly different, not an exact mirror
  if (s === -1) {
    return [
      { pts: [m(0.85, 2.3, 0), m(1.05, 2.5, 0.01), m(1.27, 2.78, 0.02)], r0: 0.093, r1: 0.079, seed: 1 },
      { pts: [m(1.27, 2.78, 0.02), m(1.45, 2.87, 0.03), m(1.63, 2.94, 0.03)], r0: 0.068, r1: 0.042, seed: 2 },
      { pts: [m(1.27, 2.78, 0.02), m(1.31, 2.96, 0.0), m(1.39, 3.15, -0.01)], r0: 0.063, r1: 0.038, seed: 3 },
    ]
  }
  return [
    { pts: [m(0.9, 2.3, 0), m(1.07, 2.52, 0.01), m(1.23, 2.76, 0.02)], r0: 0.093, r1: 0.077, seed: 4 },
    { pts: [m(1.23, 2.76, 0.02), m(1.43, 2.88, 0.03), m(1.63, 2.98, 0.02)], r0: 0.066, r1: 0.042, seed: 5 },
    { pts: [m(1.23, 2.76, 0.02), m(1.29, 2.92, 0.0), m(1.36, 3.1, -0.01)], r0: 0.060, r1: 0.037, seed: 6 },
  ]
}

const MID = { cy: 2.05, a: 1.03, b: 0.9 }
const Y_AXIS = new Vector3(0, 1, 0)

function buttonProfile() {
  const r = 0.11
  const h = 0.055
  const rr = 0.02
  const pts: Vector2[] = [new Vector2(0.001, 0), new Vector2(r - rr, 0)]
  for (let i = 1; i <= 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * (Math.PI / 2)
    pts.push(new Vector2(r - rr + rr * Math.cos(a), rr + rr * Math.sin(a)))
  }
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2)
    pts.push(new Vector2(r - rr + rr * Math.cos(a), h - rr + rr * Math.sin(a)))
  }
  pts.push(new Vector2(r - rr, h), new Vector2(0.001, h))
  return pts
}

export function Arms() {
  const arms = useMemo(
    () =>
      ([-1, 1] as const).map((side) =>
        makeArm(side).map((b) => ({
          geo: branchGeometry(b.pts, b.r0, b.r1, b.seed),
          start: b.pts[0],
          end: b.pts[b.pts.length - 1],
          r0: b.r0,
          r1: b.r1,
          isTrunk: b.seed === 1 || b.seed === 4,
        })),
      ),
    [],
  )

  const discGeo = useMemo(() => new LatheGeometry(buttonProfile(), 40), [])
  const buttons = useMemo(
    () =>
      [2.32, 1.98].map((y) => {
        const { cy, a, b } = MID
        const k = 1 - ((y - cy) / b) ** 2
        const z = a * Math.sqrt(k)
        const n = new Vector3(0, (y - cy) / (b * b), z / (a * a)).normalize()
        const p = new Vector3(0, y, z).addScaledVector(n, -0.012)
        // lathe axis is +Y, map it to the surface normal
        const q = new Quaternion().setFromUnitVectors(Y_AXIS, n)
        return { p, q }
      }),
    [],
  )

  return (
    <group>
      {arms.flat().map((a, i) => (
        <group key={i}>
          <mesh geometry={a.geo} castShadow receiveShadow>
            <meshStandardMaterial color="#9c6549" roughness={0.85} side={DoubleSide} />
          </mesh>
          {!a.isTrunk && (
            <mesh position={a.end} castShadow receiveShadow>
              <sphereGeometry args={[a.r1 * 1.02, 12, 10]} />
              <meshStandardMaterial color="#9c6549" roughness={0.85} side={DoubleSide} />
            </mesh>
          )}
          {a.isTrunk && (
            <mesh position={a.start} castShadow receiveShadow>
              <sphereGeometry args={[a.r0, 12, 10]} />
              <meshStandardMaterial color="#9c6549" roughness={0.85} side={DoubleSide} />
            </mesh>
          )}
        </group>
      ))}

      {buttons.map((b, i) => (
        <mesh key={i} geometry={discGeo} position={b.p} quaternion={b.q} castShadow receiveShadow>
          <meshStandardMaterial color="#22252e" roughness={0.45} metalness={0.05} />
        </mesh>
      ))}
    </group>
  )
}
