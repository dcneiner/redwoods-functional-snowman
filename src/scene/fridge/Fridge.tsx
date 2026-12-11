import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import {
  CatmullRomCurve3,
  Color,
  MeshStandardMaterial,
  TubeGeometry,
  Vector3,
  type Group,
  type Mesh,
  type PointLight,
} from 'three'
import { heat } from '../../lib/climate.ts'
import { roundedRect } from '../../lib/slab.ts'
import { Body } from '../snowman/Body.tsx'
import {
  FACE_Z,
  OPENING,
  OPENING_HEIGHT,
  OPENING_WIDTH,
  OPENING_X,
  OPENING_Y,
} from './dimensions.ts'
import { Door } from './Door.tsx'
import { Food } from './Food.tsx'

// Like a real heating element: dull red-orange, through amber, to near white.
const GLOW: [number, Color][] = [
  [0, new Color('#ff3000')],
  [0.3, new Color('#ff5a08')],
  [0.58, new Color('#ff971c')],
  [1, new Color('#ffbe6a')],
]

function glowColor(h: number, out: Color) {
  for (let i = 1; i < GLOW.length; i++) {
    const [from, a] = GLOW[i - 1]
    const [to, b] = GLOW[i]
    if (h <= to || i === GLOW.length - 1) return out.lerpColors(a, b, (h - from) / (to - from))
  }
  return out
}

/** Cream tint, so white groceries read as golden under the heater. */
function warmFood(food: Group | null) {
  if (!food || food.userData.warmed) return
  food.userData.warmed = true
  const seen = new Set<MeshStandardMaterial>()
  food.traverse((child) => {
    const { material } = child as Mesh
    if (material instanceof MeshStandardMaterial) seen.add(material)
  })
  seen.forEach((material) => material.color.multiply(new Color('#ffd388')))
}

/** The hollow lower ball, and everything in it. */
export function Fridge() {
  const light = useRef<PointLight>(null!)
  const fill = useRef<PointLight>(null!)
  const color = useMemo(() => new Color(), [])
  const interior = useMemo(
    () => new MeshStandardMaterial({ color: '#ffb558', roughness: 0.65 }),
    [],
  )
  const element = useMemo(() => new MeshStandardMaterial({ color: '#4a2a20' }), [])
  const gasket = useMemo(() => new MeshStandardMaterial({ color: '#ffe2b8', roughness: 0.6 }), [])
  const rim = useMemo(() => {
    const points = roundedRect(OPENING_WIDTH, OPENING_HEIGHT, OPENING.radius).map(
      (p) => new Vector3(p.x, p.y, 0),
    )
    return new TubeGeometry(new CatmullRomCurve3(points, true), 260, 0.035, 10, true)
  }, [])

  useFrame(() => {
    const h = heat()
    glowColor(h, color)
    light.current.color.copy(color)
    light.current.intensity = 22 * h ** 1.3
    fill.current.color.copy(color)
    fill.current.intensity = 6 * h ** 1.3
    interior.emissive.copy(color)
    interior.emissiveIntensity = 0.5 * h ** 1.3
    gasket.emissive.copy(color)
    gasket.emissiveIntensity = 1.7 * h ** 1.3
    element.emissive.copy(color)
    element.emissiveIntensity = 11.7 * h ** 1.3
  })

  return (
    <>
      <Body interior={interior} />
      <mesh geometry={rim} material={gasket} position={[OPENING_X, OPENING_Y, FACE_Z]} />
      {/* Thermostat nub on the rim */}
      <mesh position={[OPENING.left - 0.02, 0.8, FACE_Z + 0.02]}>
        <capsuleGeometry args={[0.03, 0.05, 6, 12]} />
        <meshStandardMaterial color="#e8892b" roughness={0.5} />
      </mesh>
      {/* Heating element along the ceiling, behind the top lip */}
      <mesh
        material={element}
        position={[OPENING_X, OPENING.top - 0.06, 0.6]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <capsuleGeometry args={[0.028, OPENING_WIDTH * 0.6, 8, 16]} />
      </mesh>
      {/* Warms the fronts of the food, which face away from the element */}
      <pointLight ref={fill} position={[OPENING_X - 0.1, 0.85, 1.1]} distance={1.3} decay={1.5} />
      <pointLight
        ref={light}
        position={[OPENING_X, OPENING.top - 0.16, 1.02]}
        decay={2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.004}
        shadow-normalBias={0.02}
        shadow-camera-near={0.04}
        shadow-camera-far={9}
      />
      <group ref={warmFood} position={[0, 0.136, 0]} scale={[1, 0.914, 1]}>
        <Food />
      </group>
      <Door />
    </>
  )
}
