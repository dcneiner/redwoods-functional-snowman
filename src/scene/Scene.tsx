import { useFrame } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { MathUtils } from 'three'
import { climate } from '../lib/climate.ts'
import { HERO_YAW } from '../lib/heroSpace.ts'
import { lantern } from '../lib/lantern.ts'
import { night } from '../lib/night.ts'
import { sound } from '../lib/sound.ts'
import { updateWind } from '../lib/wind.ts'
import { CameraRig } from './CameraRig.tsx'
import { ClickBlockers } from './ClickBlockers.tsx'
import { Disco } from './Disco.tsx'
import { Environment } from './Environment.tsx'
import { Fridge } from './fridge/Fridge.tsx'
import { Effects, Lighting } from './Lighting.tsx'
import { Porch } from './Porch.tsx'
import { Arms } from './snowman/Arms.tsx'
import { Face } from './snowman/Face.tsx'
import { Hat } from './snowman/Hat.tsx'
import { Scarf } from './snowman/Scarf.tsx'
import { Thermometer } from './Thermometer.tsx'

export function Scene() {
  useFrame((_, delta) => {
    climate.temp = MathUtils.damp(climate.temp, climate.target, 12, delta)
    lantern.level = MathUtils.damp(lantern.level, lantern.on ? 1 : 0, 10, delta)
    night.level = MathUtils.damp(night.level, night.on ? 1 : 0, 2.5, delta)
    updateWind(Math.min(delta, 0.1))
    sound.update()
  })

  return (
    <>
      <CameraRig />
      <Lighting />
      <group rotation={[0, HERO_YAW, 0]}>
        <Environment />
        <Porch />
        <Thermometer />
      </group>
      <Physics>
        <Fridge />
      </Physics>
      <Face />
      <Hat />
      <Scarf />
      <Arms />
      <Disco />
      <ClickBlockers />
      <Effects />
    </>
  )
}
