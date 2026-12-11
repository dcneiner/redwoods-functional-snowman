import type { ThreeEvent } from '@react-three/fiber'

const stop = (event: ThreeEvent<PointerEvent | MouseEvent>) => event.stopPropagation()
const solid = { visible: false, onPointerDown: stop, onPointerOver: stop, onClick: stop }

/**
 * Only meshes with handlers take part in picking, so without these the door,
 * thermometer and lantern could be clicked straight through the snowman.
 * Invisible and low-poly, and small enough not to cover the door itself.
 */
export function ClickBlockers() {
  return (
    <>
      <mesh {...solid} position={[0, 0.84, 0]} scale={[1.1, 1, 1.1]}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>
      <mesh {...solid} position={[0, 2.05, 0]} scale={[1, 0.9, 1]}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>
      <mesh {...solid} position={[0, 3.13, 0]} scale={0.72}>
        <sphereGeometry args={[1, 24, 16]} />
      </mesh>
      <mesh {...solid} position={[0, 3.95, 0]} rotation={[-0.06, 0, 0.14]}>
        <cylinderGeometry args={[0.54, 0.52, 0.7, 24]} />
      </mesh>
    </>
  )
}
