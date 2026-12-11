import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, MathUtils, type DirectionalLight, type HemisphereLight, type PointLight } from 'three'
import { Bloom, EffectComposer, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { disco } from '../lib/disco.ts'
import { lantern } from '../lib/lantern.ts'
import { night } from '../lib/night.ts'
import { HERO_YAW } from '../lib/heroSpace.ts'
import { LANTERN_POSITION } from './Porch.tsx'

const SKY = [new Color('#a9b6ff'), new Color('#6f86ff')] as const
const RIM = [new Color('#ff9fb0'), new Color('#8ea8ff')] as const
const LANTERN = new Color('#ffac50')
const party = new Color()

/** Dusk: blue from the sky, pink from the horizon, amber from the porch. */
export function Lighting() {
  const [x, y, z] = LANTERN_POSITION
  const glow = useRef<PointLight>(null!)
  const sky = useRef<HemisphereLight>(null!)
  const rim = useRef<DirectionalLight>(null!)
  const wash = useRef<DirectionalLight>(null!)

  useFrame(() => {
    const n = night.level
    sky.current.intensity = MathUtils.lerp(1.1, 0.34, n)
    sky.current.color.lerpColors(SKY[0], SKY[1], n)
    // The sunset's rim light becomes moonlight
    rim.current.intensity = MathUtils.lerp(0.7, 1, n)
    rim.current.color.lerpColors(RIM[0], RIM[1], n)
    // The eye adjusts, so the lantern seems brighter after dark
    // and the disco dims it, so the coloured spots stand out
    const d = disco.level
    glow.current.intensity = MathUtils.lerp(5, 8, n) * lantern.level * (1 - 0.6 * d)
    party.setHSL((disco.spin * 0.25) % 1, 0.9, 0.6)
    glow.current.color.lerpColors(LANTERN, party, d)
    // The rest of the warm wash is sunset, so it stays when the lantern is off.
    wash.current.intensity =
      MathUtils.lerp(0.8, 0, n) + MathUtils.lerp(1.1, 0.32, n) * lantern.level * (1 - 0.85 * d)
  })

  return (
    <>
      <hemisphereLight ref={sky} args={['#a9b6ff', '#9aa6f2']} />
      <group rotation={[0, HERO_YAW, 0]}>
        {/* Last of the sunset, from behind on the right */}
        <directionalLight ref={rim} position={[6, 3, -6]} />
        {/* Warm wash from the porch side */}
        <directionalLight
          ref={wash}
          position={[-6, 6, 5]}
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
        <pointLight ref={glow} position={[x, y, z]} color="#ffac50" decay={2} />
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
