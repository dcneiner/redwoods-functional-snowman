import { useMemo } from 'react'
import { DoubleSide, ExtrudeGeometry, LatheGeometry, Shape, Vector2 } from 'three'
import { RoundedBox } from '@react-three/drei'

const CREAM = '#efe6d2'
const WHITE = '#f7f4ec'

function bowlGeometry() {
  const pts: Vector2[] = [
    new Vector2(0.001, 0),
    new Vector2(0.06, 0),
    new Vector2(0.075, 0.012),
    new Vector2(0.12, 0.05),
    new Vector2(0.155, 0.095),
    new Vector2(0.165, 0.105),
    new Vector2(0.158, 0.108),
    new Vector2(0.148, 0.098),
    new Vector2(0.112, 0.056),
    new Vector2(0.07, 0.026),
    new Vector2(0.001, 0.02),
  ]
  return new LatheGeometry(pts, 32)
}

function cheeseGeometry() {
  const s = new Shape()
  s.moveTo(0, 0)
  s.lineTo(0.26, 0)
  s.lineTo(0.26, 0.11)
  s.lineTo(0, 0)
  const g = new ExtrudeGeometry(s, {
    depth: 0.17,
    bevelEnabled: true,
    bevelSize: 0.012,
    bevelThickness: 0.012,
    bevelSegments: 3,
  })
  g.translate(-0.13, 0, -0.085)
  return g
}

/** Egg carton: 3 across (x) by 2 deep (z). Origin at the carton's floor centre. */
function EggCarton() {
  const cups: [number, number][] = []
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) cups.push([(i - 1) * 0.105, (j - 0.5) * 0.105])
  return (
    <group>
      <RoundedBox args={[0.34, 0.03, 0.235]} radius={0.01} smoothness={3} position={[0, 0.015, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#e2d3b4" roughness={0.95} />
      </RoundedBox>
      {cups.map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh position={[0, 0.055, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.05, 0.035, 0.05, 20, 1, true]} />
            <meshStandardMaterial color="#e2d3b4" roughness={0.95} side={DoubleSide} />
          </mesh>
          <mesh position={[0, 0.082, 0]} scale={[1, 1.3, 1]} castShadow receiveShadow>
            <sphereGeometry args={[0.04, 20, 16]} />
            <meshStandardMaterial color={i % 3 === 1 ? '#dcb98f' : '#f7eedb'} roughness={0.5} />
          </mesh>
        </group>
      ))}
      {/* lid propped open against the back */}
      <group position={[0, 0.03, -0.118]} rotation={[-1.75, 0, 0]}>
        <RoundedBox args={[0.34, 0.012, 0.22]} radius={0.005} smoothness={3} position={[0, 0.006, 0.11]} castShadow receiveShadow>
          <meshStandardMaterial color="#e8dcc0" roughness={0.95} />
        </RoundedBox>
      </group>
    </group>
  )
}

function Shelf({ y }: { y: number }) {
  return (
    <group>
      <RoundedBox args={[1.3, 0.03, 1.08]} radius={0.008} smoothness={3} position={[0.05, y - 0.015, 0.34]} castShadow receiveShadow>
        <meshStandardMaterial color={CREAM} roughness={0.6} />
      </RoundedBox>
      <RoundedBox args={[1.3, 0.06, 0.025]} radius={0.01} smoothness={3} position={[0.05, y + 0.02, 0.8]} castShadow receiveShadow>
        <meshStandardMaterial color={CREAM} roughness={0.6} />
      </RoundedBox>
    </group>
  )
}

function MilkJug() {
  return (
    <group>
      <RoundedBox args={[0.32, 0.34, 0.24]} radius={0.05} smoothness={4} position={[0, 0.17, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={WHITE} roughness={0.35} />
      </RoundedBox>
      <RoundedBox args={[0.24, 0.1, 0.18]} radius={0.04} smoothness={4} position={[-0.01, 0.36, 0]} castShadow receiveShadow>
        <meshStandardMaterial color={WHITE} roughness={0.35} />
      </RoundedBox>
      <mesh position={[-0.02, 0.43, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.05, 0.058, 0.08, 20]} />
        <meshStandardMaterial color={WHITE} roughness={0.35} />
      </mesh>
      <mesh position={[-0.02, 0.485, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.063, 0.063, 0.045, 20]} />
        <meshStandardMaterial color="#2f6fb5" roughness={0.45} />
      </mesh>
      {/* handle */}
      <mesh position={[0.15, 0.3, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow receiveShadow>
        <torusGeometry args={[0.06, 0.016, 10, 20, Math.PI]} />
        <meshStandardMaterial color={WHITE} roughness={0.35} />
      </mesh>
      {/* label */}
      <RoundedBox args={[0.2, 0.12, 0.006]} radius={0.003} smoothness={2} position={[0, 0.17, 0.121]} castShadow receiveShadow>
        <meshStandardMaterial color="#8fb4e0" roughness={0.6} />
      </RoundedBox>
    </group>
  )
}

function FoodContainer() {
  return (
    <group>
      <RoundedBox args={[0.44, 0.15, 0.3]} radius={0.03} smoothness={4} position={[0, 0.075, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#f0e6c8" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.46, 0.04, 0.32]} radius={0.018} smoothness={4} position={[0, 0.165, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#f7efd5" roughness={0.5} />
      </RoundedBox>
      <RoundedBox args={[0.1, 0.02, 0.04]} radius={0.008} smoothness={3} position={[0, 0.195, 0.1]} castShadow receiveShadow>
        <meshStandardMaterial color="#f7efd5" roughness={0.5} />
      </RoundedBox>
    </group>
  )
}

function JamJar() {
  return (
    <group>
      <mesh position={[0, 0.075, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.07, 0.07, 0.15, 24]} />
        <meshStandardMaterial color="#8a1f33" roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.165, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.073, 0.073, 0.03, 24]} />
        <meshStandardMaterial color="#d8c9a0" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.07, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.0725, 0.0725, 0.06, 24]} />
        <meshStandardMaterial color="#f3ead4" roughness={0.7} />
      </mesh>
    </group>
  )
}

export function Food() {
  const bowl = useMemo(() => bowlGeometry(), [])
  const cheese = useMemo(() => cheeseGeometry(), [])
  const oranges = useMemo<[number, number, number][]>(
    () => [
      [-0.06, 0.09, 0.03],
      [0.06, 0.09, 0.0],
      [0.0, 0.09, -0.07],
      [0.0, 0.15, 0.0],
    ],
    [],
  )

  return (
    <group>
      <Shelf y={0.83} />
      <Shelf y={0.47} />

      {/* top shelf */}
      <group position={[-0.3, 0.83, 0.62]}>
        <MilkJug />
      </group>
      <group position={[0.38, 0.83, 0.55]}>
        <JamJar />
      </group>

      {/* middle shelf */}
      <group position={[-0.28, 0.47, 0.65]}>
        <EggCarton />
      </group>
      <mesh geometry={cheese} position={[0.33, 0.47, 0.55]} rotation={[0, -0.3, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#f3c04a" roughness={0.55} />
      </mesh>

      {/* bottom */}
      <group position={[-0.25, 0.1, 0.62]}>
        <FoodContainer />
      </group>
      <group position={[0.36, 0.1, 0.55]}>
        <mesh geometry={bowl} castShadow receiveShadow>
          <meshStandardMaterial color="#cfd9e6" roughness={0.4} side={DoubleSide} />
        </mesh>
        {oranges.map((p, i) => (
          <mesh key={i} position={p} castShadow receiveShadow>
            <sphereGeometry args={[0.062, 20, 16]} />
            <meshStandardMaterial color="#f08a24" roughness={0.6} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
