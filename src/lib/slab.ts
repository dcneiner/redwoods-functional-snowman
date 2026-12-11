import { BufferGeometry, Float32BufferAttribute, Vector2 } from 'three'

const CORNER_STEPS = 10
const EDGE_STEPS = 8

/** Points around a rounded rectangle, counter-clockwise, always the same count. */
export function roundedRect(width: number, height: number, radius: number) {
  const r = Math.max(0.001, radius)
  const cx = width / 2 - r
  const cy = height / 2 - r
  const points: Vector2[] = []
  const centres = [
    [cx, cy],
    [-cx, cy],
    [-cx, -cy],
    [cx, -cy],
  ]
  centres.forEach(([x, y], corner) => {
    for (let i = 0; i <= CORNER_STEPS; i++) {
      const a = (corner + i / CORNER_STEPS) * (Math.PI / 2)
      points.push(new Vector2(x + r * Math.cos(a), y + r * Math.sin(a)))
    }
    const from = points[points.length - 1]
    const [nx, ny] = centres[(corner + 1) % 4]
    const a = (corner + 1) * (Math.PI / 2)
    const to = new Vector2(nx + r * Math.cos(a), ny + r * Math.sin(a))
    for (let i = 1; i < EDGE_STEPS; i++) points.push(from.clone().lerp(to, i / EDGE_STEPS))
  })
  return points
}

interface Slab {
  width: number
  height: number
  depth: number
  /** Corner radius seen from the front. */
  radius: number
  /** Rounding of the front and back edges. */
  bevel: number
  /** How far the middle of the front bulges out. */
  dome?: number
}

/** A soft-edged panel, back face at z = 0, front at z = depth, centred in x and y. */
export function createSlab({ width, height, depth, radius, bevel, dome = 0 }: Slab) {
  // Rings from the middle of the front, over the edge, to the middle of the back.
  const rings: { inset: number; scale: number; z: number; dome?: number }[] = []
  const bulge = (x: number, y: number) =>
    Math.max(0, 1 - (x / (width / 2 - bevel)) ** 2) *
    Math.max(0, 1 - (y / (height / 2 - bevel)) ** 2)
  const front = [0.02, 0.2, 0.4, 0.6, 0.75, 0.88, 0.96]
  for (const s of front) rings.push({ inset: bevel, scale: s, z: depth, dome })
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    rings.push({ inset: bevel * (1 - Math.sin(a)), scale: 1, z: depth - bevel * (1 - Math.cos(a)) })
  }
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    rings.push({ inset: bevel * (1 - Math.cos(a)), scale: 1, z: bevel * (1 - Math.sin(a)) })
  }
  rings.push({ inset: bevel, scale: 0.02, z: 0 })

  const positions: number[] = []
  let count = 0
  for (const ring of rings) {
    const outline = roundedRect(
      width - 2 * ring.inset,
      height - 2 * ring.inset,
      radius - ring.inset,
    )
    count = outline.length
    for (const p of outline) {
      const x = p.x * ring.scale
      const y = p.y * ring.scale
      positions.push(x, y, ring.z + (ring.dome ?? 0) * bulge(x, y))
    }
  }
  const index: number[] = []
  for (let r = 0; r < rings.length - 1; r++) {
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count
      const a = r * count + i
      const b = r * count + j
      index.push(a, a + count, b, b, a + count, b + count)
    }
  }
  const last = (rings.length - 1) * count
  for (let i = 1; i < count - 1; i++) {
    index.push(0, i, i + 1)
    index.push(last, last + i + 1, last + i)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}
