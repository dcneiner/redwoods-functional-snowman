import { OrbitControls, PerspectiveCamera } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { MathUtils } from 'three'
import { fromHero } from '../lib/heroSpace.ts'

/** Vertical field of view that frames the hero image's square. */
const HERO_FOV = 25
const POSITION = fromHero(-0.14, 2.1, 11.3)
const TARGET = fromHero(-0.14, 1.87, 0)

export function CameraRig() {
  const aspect = useThree((s) => s.size.width / s.size.height)
  // In tall windows, widen the view so the hero's full width still fits.
  const half = Math.tan(MathUtils.degToRad(HERO_FOV / 2))
  const fov = aspect >= 1 ? HERO_FOV : MathUtils.radToDeg(2 * Math.atan(half / aspect))

  return (
    <>
      <PerspectiveCamera makeDefault position={POSITION} fov={fov} near={0.5} far={150} />
      {/* Stops short of the house on the left; swings right, around to the back. */}
      <OrbitControls
        makeDefault
        target={TARGET}
        enablePan={false}
        minDistance={6}
        maxDistance={12.5}
        minPolarAngle={MathUtils.degToRad(62)}
        maxPolarAngle={MathUtils.degToRad(91)}
        minAzimuthAngle={MathUtils.degToRad(-50)}
        maxAzimuthAngle={MathUtils.degToRad(-170)}
      />
    </>
  )
}
