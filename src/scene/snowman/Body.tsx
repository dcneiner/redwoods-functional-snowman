import { useMemo } from 'react'
import {
  BufferGeometry,
  IcosahedronGeometry,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Brush, Evaluator, SUBTRACTION } from 'three-bvh-csg'
import { TO_HAT } from './hatPlacement.ts'
import { createSnowMaterial } from '../../lib/snowMaterial.ts'
import {
  CAVITY_BACK,
  FACE_Z,
  OPENING,
  OPENING_HEIGHT,
  OPENING_WIDTH,
  OPENING_X,
  OPENING_Y,
} from '../fridge/dimensions.ts'

const LOWER = { y: 0.84, rx: 1.33, ry: 1.05, power: 2.25 }

/** Distance outside the fridge opening, in the plane of the door. */
function distanceToOpening(x: number, y: number) {
  const r = 0.25
  const dx = Math.abs(x - OPENING_X) - (OPENING_WIDTH / 2 + 0.04 - r)
  const dy = Math.abs(y - OPENING_Y) - (OPENING_HEIGHT / 2 + 0.03 - r)
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r
}

/** A snow ball, slightly boxy, with its front packed out to meet the fridge door. */
function createLowerBall() {
  const sphere = new SphereGeometry(1, 220, 160)
  sphere.deleteAttribute('uv')
  sphere.deleteAttribute('normal')
  const geometry = mergeVertices(sphere, 1e-5)
  const pos = geometry.attributes.position
  const { y: cy, rx, ry, power } = LOWER
  for (let i = 0; i < pos.count; i++) {
    const [dx, dy, dz] = [pos.getX(i), pos.getY(i), pos.getZ(i)]
    const r =
      (Math.abs(dx / rx) ** power + Math.abs(dy / ry) ** power + Math.abs(dz / rx) ** power) **
      (-1 / power)
    const x = dx * r
    const y = cy + dy * r
    let z = dz * r
    const near = 1 - MathUtils.smoothstep(distanceToOpening(x, y), 0, 0.3)
    const weight = near * MathUtils.smoothstep(z, 0, 0.35)
    // Smooth maximum of the ball and the packed face.
    const k = 0.08
    const h = Math.max(k - Math.abs(z - FACE_Z), 0) / k
    const packed = Math.max(z, FACE_Z) + h * h * k * 0.25
    z = MathUtils.lerp(z, packed, weight)
    pos.setXYZ(i, x, y, z)
  }
  geometry.computeVertexNormals()
  return geometry
}

function createHollowBall(): BufferGeometry {
  const depth = 1.7 - CAVITY_BACK
  const cavity = new Brush(
    new RoundedBoxGeometry(OPENING_WIDTH, OPENING_HEIGHT, depth, 8, OPENING.radius),
  )
  cavity.position.set(OPENING_X, OPENING_Y, CAVITY_BACK + depth / 2)
  cavity.updateMatrixWorld()
  const ball = new Brush(createLowerBall())
  ball.updateMatrixWorld()
  const evaluator = new Evaluator()
  evaluator.attributes = ['position', 'normal']
  evaluator.useGroups = true
  // Cut faces keep their own group, so the inside can be plastic, not snow.
  return (evaluator.evaluate(ball, cavity, SUBTRACTION) as unknown as Mesh).geometry
}

const HEAD_POSITION = new Vector3(0, 3.13, 0)
const HEAD_SCALE = new Vector3(0.74, 0.72, 0.74)

/** The head is wider than the hat's crown, so flatten its top inside the brim. */
function createHead(ball: BufferGeometry) {
  const inside = 0.02
  const toSnowman = TO_HAT.clone().invert()
  const head = ball.clone()
  const pos = head.attributes.position
  const v = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).multiply(HEAD_SCALE).add(HEAD_POSITION).applyMatrix4(TO_HAT)
    if (v.y <= inside) continue
    v.setY(inside).applyMatrix4(toSnowman).sub(HEAD_POSITION).divide(HEAD_SCALE)
    pos.setXYZ(i, v.x, v.y, v.z)
  }
  return head
}

export function Body({ interior }: { interior: MeshStandardMaterial }) {
  const snow = useMemo(() => createSnowMaterial(), [])
  const lower = useMemo(() => createHollowBall(), [])
  const ball = useMemo(() => mergeVertices(new IcosahedronGeometry(1, 40).deleteAttribute('uv')), [])
  const head = useMemo(() => createHead(ball), [ball])
  const materials: Material[] = [snow, interior]

  return (
    <>
      <mesh geometry={lower} material={materials} castShadow receiveShadow />
      <mesh
        geometry={ball}
        material={snow}
        position={[0, 2.05, 0]}
        scale={[1.03, 0.9, 1.03]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={head}
        material={snow}
        position={HEAD_POSITION}
        scale={HEAD_SCALE}
        castShadow
        receiveShadow
      />
    </>
  )
}
