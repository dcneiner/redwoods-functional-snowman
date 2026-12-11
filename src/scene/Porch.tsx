import { RoundedBox } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { disco } from '../lib/disco.ts'
import { lantern } from '../lib/lantern.ts'
import { sound } from '../lib/sound.ts'
import { createSnowMaterial } from '../lib/snowMaterial.ts'

type V3 = [number, number, number]

/** Centre of the lantern's glass in hero space. */
export const LANTERN_POSITION: V3 = [-1.77, 3.6, 0.3]

/* ------------------------------------------------------------------ */
/* shared bits                                                         */
/* ------------------------------------------------------------------ */

const paintMat = new THREE.MeshStandardMaterial({ color: '#e9dfe6', roughness: 0.72 })
const snowMat = createSnowMaterial('#f4f4ff')
const wallMat = new THREE.MeshStandardMaterial({ color: '#5a6288', roughness: 0.85 })
const boardMat = new THREE.MeshStandardMaterial({ color: '#626b94', roughness: 0.82 })
const ironMat = new THREE.MeshStandardMaterial({ color: '#5a4238', roughness: 0.45, metalness: 0.6 })
const greyBoxMat = new THREE.MeshStandardMaterial({ color: '#8a8d99', roughness: 0.6 })
const greyLidMat = new THREE.MeshStandardMaterial({ color: '#70737f', roughness: 0.55 })
const plugMat = new THREE.MeshStandardMaterial({ color: '#5c5a64', roughness: 0.5 })
const rubberMat = new THREE.MeshStandardMaterial({ color: '#1c1c20', roughness: 0.8 })
const cordMat = new THREE.MeshStandardMaterial({ color: '#ff6a08', roughness: 0.5, emissive: '#5a1c00' })
const stepMat = new THREE.MeshStandardMaterial({ color: '#a58b80', roughness: 0.85 })
const glassMat = new THREE.MeshStandardMaterial({
  color: '#ffd98a',
  emissive: '#ffb347',
  emissiveIntensity: 2.2,
  transparent: true,
  opacity: 0.88,
  toneMapped: false,
})
const bulbMat = new THREE.MeshStandardMaterial({
  color: '#fff2c0',
  emissive: '#fff2c0',
  emissiveIntensity: 4,
  toneMapped: false,
})

/** Rounded painted/solid box that casts and receives shadows. */
function Block({
  size,
  position,
  rotation,
  material = paintMat,
  radius,
}: {
  size: V3
  position: V3
  rotation?: V3
  material?: THREE.Material
  radius?: number
}) {
  const r = radius ?? Math.min(0.03, Math.min(...size) * 0.3)
  return (
    <RoundedBox
      args={size}
      radius={r}
      smoothness={3}
      position={position}
      rotation={rotation}
      material={material}
      castShadow
      receiveShadow
    />
  )
}

/** Soft, uneven snow slab with slightly drooping edges. `position` is its centre. */
function SnowCap({ position, size, seed }: { position: V3; size: V3; seed: number }) {
  const geometry = useMemo(() => {
    const [w, h, d] = [size[0] + 0.05, size[1] * 2.1, size[2] + 0.05]
    const segments = (length: number) => Math.min(160, Math.max(8, Math.round(length * 22)))
    const box = new THREE.BoxGeometry(w, h, d, segments(w), 8, segments(d))
    box.deleteAttribute('uv')
    box.deleteAttribute('normal')
    const g = mergeVertices(box)
    const r = h * 0.48
    const inner = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r)
    const min = inner.clone().negate()
    const v = new THREE.Vector3()
    const core = new THREE.Vector3()
    const wave = (x: number, z: number) =>
      Math.sin(x * 7.3 + seed) * 0.5 + Math.sin(x * 15.1 + z * 6 + seed * 2) * 0.3 + Math.sin(z * 9.7 + seed * 3) * 0.4
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      core.copy(v).clamp(min, inner)
      const dir = v.clone().sub(core).normalize()
      v.copy(core).addScaledVector(dir, r)
      const n = wave(v.x, v.z)
      v.y += (v.y > 0 ? 0.28 : 0.3) * h * n
      v.addScaledVector(dir.setY(0), 0.18 * h * n)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
    return g
  }, [size, seed])
  return <mesh geometry={geometry} material={snowMat} position={position} castShadow receiveShadow />
}

/** Thin cylinder between two points. */
function Strut({ a, b, r, material = ironMat }: { a: V3; b: V3; r: number; material?: THREE.Material }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new THREE.Vector3(...a)
    const vb = new THREE.Vector3(...b)
    const dir = vb.clone().sub(va)
    const l = dir.length()
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
    return { pos: va.add(vb).multiplyScalar(0.5), quat: q, len: l }
  }, [a, b])
  return (
    <mesh position={pos} quaternion={quat} material={material}>
      <cylinderGeometry args={[r, r, len, 6]} />
    </mesh>
  )
}

/* ------------------------------------------------------------------ */
/* Post                                                                */
/* ------------------------------------------------------------------ */

const POST_X = -2.24
const POST_Z = -0.45

function Post() {
  const cx = POST_X
  const cz = POST_Z
  return (
    <group>
      {/* pedestal */}
      <Block size={[0.86, 0.76, 0.86]} position={[cx, 0.38, cz]} radius={0.04} />
      {/* lower trim + snow */}
      <Block size={[1.0, 0.13, 1.0]} position={[cx, 0.815, cz]} radius={0.04} />
      <SnowCap position={[cx, 0.9, cz]} size={[1.0, 0.06, 1.0]} seed={3} />
      {/* shaft */}
      <Block size={[0.72, 5.3, 0.72]} position={[cx, 3.5, cz]} radius={0.05} />
      {/* upper trim + snow */}
      <Block size={[1.0, 0.26, 1.0]} position={[cx, 2.14, cz]} radius={0.05} />
      <Block size={[0.78, 0.06, 0.78]} position={[cx, 2.0, cz]} radius={0.02} />
      <SnowCap position={[cx, 2.31, cz]} size={[1.0, 0.07, 1.0]} seed={9} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* House wall + roof                                                   */
/* ------------------------------------------------------------------ */

function HouseWall() {
  const boards = useMemo(() => {
    const parts: THREE.BufferGeometry[] = []
    for (let i = 0; i < 33; i++) {
      const g = new THREE.BoxGeometry(14, 0.3, 0.1)
      g.rotateX(0.07)
      g.translate(-9.8, i * 0.28 + 0.15, -0.9)
      parts.push(g)
    }
    const merged = mergeGeometries(parts)
    parts.forEach((p) => p.dispose())
    return merged
  }, [])
  return (
    <group>
      <mesh position={[-9.8, 4.5, -1.15]} material={wallMat} castShadow receiveShadow>
        <boxGeometry args={[14, 9, 0.5]} />
      </mesh>
      <mesh geometry={boards} material={boardMat} castShadow receiveShadow />
    </group>
  )
}

function Roof() {
  return (
    <group position={[0, 0.28, 0]}>
      {/* main roof slab behind the post, running along the house */}
      <Block size={[15.25, 0.45, 2.4]} position={[-8.375, 4.175, -2.0]} radius={0.05} />
      {/* eave stub projecting past the post, seen from below in the hero */}
      <Block size={[1.15, 0.45, 0.8]} position={[-1.325, 4.175, -0.4]} radius={0.05} />
      <Block size={[1.25, 0.12, 0.1]} position={[-1.3, 3.97, 0.02]} radius={0.03} />
      <SnowCap position={[-8.375, 4.45, -2.0]} size={[15.25, 0.1, 2.4]} seed={21} />
      <SnowCap position={[-1.325, 4.45, -0.4]} size={[1.15, 0.1, 0.8]} seed={22} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Railing + step                                                      */
/* ------------------------------------------------------------------ */

function Railing() {
  const z = POST_Z
  const xs = [-1.76, -1.54, -1.32, -1.12]
  return (
    <group>
      <Block size={[0.8, 0.13, 0.2]} position={[-1.5, 1.93, z]} radius={0.04} />
      <SnowCap position={[-1.5, 2.035, z]} size={[0.8, 0.08, 0.22]} seed={31} />
      <Block size={[0.8, 0.14, 0.16]} position={[-1.5, 0.7, z]} radius={0.04} />
      {xs.map((x) => (
        <Block key={x} size={[0.09, 1.1, 0.09]} position={[x, 1.32, z]} radius={0.03} />
      ))}
    </group>
  )
}

function Step() {
  return (
    <group>
      <Block size={[3.05, 0.22, 0.95]} position={[-3.325, 0.11, 0.425]} material={stepMat} radius={0.03} />
      <SnowCap position={[-3.325, 0.255, 0.42]} size={[3.0, 0.08, 0.95]} seed={41} />
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Lantern                                                             */
/* ------------------------------------------------------------------ */

function Lantern() {
  const bulb = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    // For the disco, the bulb makes way for the mirror ball and the glass clears
    const plain = 1 - disco.level
    glassMat.emissiveIntensity = 2.2 * lantern.level * plain
    glassMat.opacity = 0.1 + 0.78 * plain
    glassMat.depthWrite = disco.level < 0.5
    bulbMat.emissiveIntensity = 4 * lantern.level
    bulb.current.scale.setScalar(Math.max(0.001, plain))
  })

  const toggle = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    // A drag that happens to start and end here is an orbit, not a click.
    if (event.delta > 5) return
    // With the disco going, a click just brings the ordinary lantern back
    if (disco.on) disco.on = false
    else lantern.on = !lantern.on
    sound.lanternClick(lantern.on)
  }

  const arm = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-2.1, 3.7, -0.05),
        new THREE.Vector3(-2.1, 4.02, -0.05),
        new THREE.Vector3(-2.05, 4.2, -0.03),
        new THREE.Vector3(-1.92, 4.3, 0.05),
        new THREE.Vector3(-1.8, 4.26, 0.2),
        new THREE.Vector3(-1.77, 4.17, 0.3),
      ],
      false,
      'centripetal',
    )
    return new THREE.TubeGeometry(curve, 48, 0.022, 8, false)
  }, [])

  const [lx, ly, lz] = LANTERN_POSITION
  const hwTop = 0.2
  const hwBot = 0.15
  const yTop = 0.21
  const yBot = -0.21
  const corners: [V3, V3][] = [
    [
      [hwTop, yTop, hwTop],
      [hwBot, yBot, hwBot],
    ],
    [
      [-hwTop, yTop, hwTop],
      [-hwBot, yBot, hwBot],
    ],
    [
      [hwTop, yTop, -hwTop],
      [hwBot, yBot, -hwBot],
    ],
    [
      [-hwTop, yTop, -hwTop],
      [-hwBot, yBot, -hwBot],
    ],
  ]

  return (
    <group>
      {/* bracket */}
      <mesh geometry={arm} material={ironMat} />
      <RoundedBox args={[0.09, 0.52, 0.04]} radius={0.015} smoothness={2} position={[-2.1, 3.9, -0.07]} material={ironMat} />
      <mesh position={[-2.1, 3.68, -0.04]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
        <cylinderGeometry args={[0.03, 0.03, 0.03, 10]} />
      </mesh>
      <mesh position={[-2.1, 4.1, -0.04]} rotation={[Math.PI / 2, 0, 0]} material={ironMat}>
        <cylinderGeometry args={[0.03, 0.03, 0.03, 10]} />
      </mesh>

      {/* lantern body */}
      <group position={[lx, ly, lz]}>
        {/* Generous invisible click area */}
        <mesh
          visible={false}
          position={[0, 0.03, 0]}
          onClick={toggle}
          onPointerOver={(event) => {
            event.stopPropagation()
            document.body.style.cursor = 'pointer'
          }}
          onPointerOut={() => {
            document.body.style.cursor = ''
          }}
        >
          <boxGeometry args={[0.6, 1, 0.6]} />
        </mesh>
        <mesh rotation={[0, Math.PI / 4, 0]} material={glassMat}>
          <cylinderGeometry args={[hwTop * 1.414 * 0.97, hwBot * 1.414 * 0.97, 0.42, 4]} />
        </mesh>
        <mesh ref={bulb} material={bulbMat}>
          <sphereGeometry args={[0.085, 16, 12]} />
        </mesh>
        {corners.map(([a, b], i) => (
          <Strut key={i} a={a} b={b} r={0.016} />
        ))}
        {/* mid cross band */}
        <mesh rotation={[0, Math.PI / 4, 0]} material={ironMat}>
          <cylinderGeometry args={[0.2 * 1.414 * 0.88, 0.2 * 1.414 * 0.88 * 0.9, 0.02, 4]} />
        </mesh>
        {/* top ring + roof cap */}
        <RoundedBox args={[0.46, 0.04, 0.46]} radius={0.015} smoothness={2} position={[0, 0.225, 0]} material={ironMat} />
        <mesh position={[0, 0.32, 0]} rotation={[0, Math.PI / 4, 0]} material={ironMat}>
          <cylinderGeometry args={[0.05, 0.34, 0.16, 4]} />
        </mesh>
        <mesh position={[0, 0.41, 0]} material={ironMat}>
          <sphereGeometry args={[0.04, 10, 8]} />
        </mesh>
        <mesh position={[0, 0.47, 0]} material={ironMat}>
          <torusGeometry args={[0.045, 0.012, 6, 14]} />
        </mesh>
        {/* base */}
        <RoundedBox args={[0.34, 0.05, 0.34]} radius={0.015} smoothness={2} position={[0, -0.235, 0]} material={ironMat} />
        <mesh position={[0, -0.31, 0]} rotation={[0, Math.PI / 4, 0]} material={ironMat}>
          <cylinderGeometry args={[0.2, 0.07, 0.1, 4]} />
        </mesh>
        <mesh position={[0, -0.375, 0]} material={ironMat}>
          <sphereGeometry args={[0.03, 8, 8]} />
        </mesh>
      </group>
    </group>
  )
}

/* ------------------------------------------------------------------ */
/* Outlet + cord                                                       */
/* ------------------------------------------------------------------ */

const CORD_END = new THREE.Vector3(0.25, 0.5, -1.26)

function Outlet() {
  const { cord, grommetPos, grommetQuat } = useMemo(() => {
    const inward = new THREE.Vector3(0, 0.75, 0).sub(CORD_END).normalize()
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-2.0, 1.06, 0.14),
        new THREE.Vector3(-1.9, 1.0, 0.22),
        new THREE.Vector3(-1.85, 0.72, 0.26),
        new THREE.Vector3(-1.79, 0.42, 0.28),
        new THREE.Vector3(-1.66, 0.16, 0.28),
        new THREE.Vector3(-1.5, 0.07, 0.2),
        new THREE.Vector3(-1.4, 0.1, -0.1),
        new THREE.Vector3(-1.36, 0.16, -0.6),
        new THREE.Vector3(-1.0, 0.2, -1.15),
        new THREE.Vector3(-0.5, 0.17, -1.55),
        new THREE.Vector3(-0.1, 0.19, -1.6),
        new THREE.Vector3(0.1, 0.36, -1.5),
        CORD_END.clone(),
        CORD_END.clone().addScaledVector(inward, 0.2),
      ],
      false,
      'centripetal',
    )
    const geo = new THREE.TubeGeometry(curve, 220, 0.045, 12, false)
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward.clone().negate())
    return {
      cord: geo,
      grommetPos: CORD_END.clone().addScaledVector(inward, 0.012),
      grommetQuat: q,
    }
  }, [])

  return (
    <group>
      <Block size={[0.29, 0.44, 0.14]} position={[-2.04, 1.12, -0.02]} material={greyBoxMat} radius={0.03} />
      <SnowCap position={[-2.04, 1.375, -0.02]} size={[0.32, 0.07, 0.18]} seed={51} />
      <Block size={[0.2, 0.26, 0.05]} position={[-2.04, 1.1, 0.07]} material={greyLidMat} radius={0.02} />
      <Block size={[0.1, 0.16, 0.09]} position={[-2.04, 1.12, 0.12]} rotation={[0, 0, 0.5]} material={plugMat} radius={0.025} />
      <mesh geometry={cord} material={cordMat} castShadow receiveShadow />
      <mesh position={grommetPos} quaternion={grommetQuat} material={rubberMat} castShadow receiveShadow>
        <cylinderGeometry args={[0.1, 0.11, 0.06, 24]} />
      </mesh>
    </group>
  )
}

/* ------------------------------------------------------------------ */

export function Porch() {
  return (
    <group>
      <HouseWall />
      <Roof />
      <Post />
      <Railing />
      <Step />
      <Lantern />
      <Outlet />
    </group>
  )
}
