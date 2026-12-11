import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { LatheGeometry, MathUtils, Quaternion, Vector2, Vector3, type Group } from 'three'
import { hearNote } from '../../lib/disco.ts'
import { sound } from '../../lib/sound.ts'

const HEAD = { cy: 3.13, a: 0.74, b: 0.72 }
const Z_AXIS = new Vector3(0, 0, 1)

/** Point on the head ellipsoid at (x, y) pushed `off` along the surface normal. */
function onHead(x: number, y: number, off: number) {
  const { cy, a, b } = HEAD
  const k = 1 - (x / a) ** 2 - ((y - cy) / b) ** 2
  const z = a * Math.sqrt(Math.max(k, 0))
  const n = new Vector3(x / (a * a), (y - cy) / (b * b), z / (a * a)).normalize()
  const p = new Vector3(x, y, z).addScaledVector(n, off)
  const q = new Quaternion().setFromUnitVectors(Z_AXIS, n)
  return { p, n, q }
}

function noseProfile() {
  const L = 0.5
  const rBase = 0.125
  const tipR = 0.024
  const pts: Vector2[] = [new Vector2(0.001, 0)]
  const N = 28
  const bodyEnd = L - tipR
  for (let i = 0; i <= N; i++) {
    const t = i / N
    const y = t * bodyEnd
    const taper = rBase + (tipR - rBase) * Math.pow(t, 0.92)
    const ridge = 1 + 0.035 * Math.sin(t * 34) * (1 - t * 0.6)
    pts.push(new Vector2(taper * ridge, y))
  }
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2)
    pts.push(new Vector2(Math.max(tipR * Math.cos(a), 0.001), bodyEnd + tipR * Math.sin(a)))
  }
  return pts
}

/** A piece of the smile. Press it and it rings, left to right C D E F G. */
function Coal({ note, position, quaternion }: { note: number; position: Vector3; quaternion: Quaternion }) {
  const group = useRef<Group>(null!)

  useFrame((_, delta) => {
    group.current.scale.setScalar(MathUtils.damp(group.current.scale.x, 1, 9, delta))
  })

  return (
    <group ref={group} position={position} quaternion={quaternion}>
      <mesh scale={[1, 1, 0.7]} castShadow receiveShadow>
        <sphereGeometry args={[0.05, 24, 18]} />
        <meshStandardMaterial color="#17171c" roughness={0.35} metalness={0.1} />
      </mesh>
      {/* Generous invisible hit area */}
      <mesh
        visible={false}
        onPointerDown={(event) => {
          if (event.nativeEvent.button !== 0) return
          event.stopPropagation()
          group.current.scale.setScalar(1.45)
          sound.bell(note)
          hearNote(note)
        }}
        onClick={(event) => event.stopPropagation()}
        onPointerOver={(event) => {
          event.stopPropagation()
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
        }}
      >
        <sphereGeometry args={[0.08, 16, 12]} />
      </mesh>
    </group>
  )
}

export function Face() {
  const noseGeo = useMemo(() => new LatheGeometry(noseProfile(), 40), [])

  const eyes = useMemo(
    () => [-0.22, 0.22].map((x) => onHead(x, 3.33, 0.012)),
    [],
  )

  const nose = useMemo(() => {
    const { p, n } = onHead(0, 3.14, -0.04)
    const dir = n.clone().add(new Vector3(0, 0.14, 0)).normalize()
    const q = new Quaternion().setFromUnitVectors(Z_AXIS, dir)
    return { p, q }
  }, [])

  const smile = useMemo(
    () =>
      [-0.35, -0.175, 0, 0.175, 0.35].map((x) => {
        const y = 2.87 + 0.13 * (x / 0.35) ** 2
        return onHead(x, y, 0.004)
      }),
    [],
  )

  return (
    <group>
      {eyes.map((e, i) => (
        <mesh key={i} position={e.p} quaternion={e.q} scale={[1, 1, 0.62]} castShadow receiveShadow>
          <sphereGeometry args={[0.085, 32, 24]} />
          <meshStandardMaterial color="#09090d" roughness={0.18} metalness={0.15} />
        </mesh>
      ))}

      <group position={nose.p} quaternion={nose.q}>
        <mesh geometry={noseGeo} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#d9540a" roughness={0.55} />
        </mesh>
      </group>

      {smile.map((c, i) => (
        <Coal key={i} note={i} position={c.p} quaternion={c.q} />
      ))}
    </group>
  )
}
