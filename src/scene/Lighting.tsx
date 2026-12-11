import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { HERO_YAW } from '../lib/heroSpace.ts'
import { LANTERN_POSITION } from './Porch.tsx'

/** Dusk: blue from the sky, pink from the horizon, amber from the porch. */
export function Lighting() {
  const [x, y, z] = LANTERN_POSITION
  return (
    <>
      <hemisphereLight args={['#a9b6ff', '#9aa6f2', 1.1]} />
      <group rotation={[0, HERO_YAW, 0]}>
        {/* Last of the sunset, from behind on the right */}
        <directionalLight position={[6, 3, -6]} intensity={0.7} color="#ff9fb0" />
        {/* Warm wash from the porch side */}
        <directionalLight
          position={[-6, 6, 5]}
          intensity={1.9}
          color="#ffb05c"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={6}
          shadow-camera-bottom={-3}
          shadow-bias={-0.0005}
          shadow-radius={5}
          shadow-intensity={0.75}
          shadow-normalBias={0.03}
        />
        <pointLight position={[x, y, z]} intensity={5} color="#ffac50" decay={2} />
      </group>
    </>
  )
}

export function Effects() {
  return (
    <EffectComposer multisampling={4}>
      <Bloom mipmapBlur intensity={0.7} luminanceThreshold={1} luminanceSmoothing={0.2} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  )
}
