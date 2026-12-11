import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { MuteButton } from './MuteButton.tsx'
import { Scene } from './scene/Scene.tsx'

export default function App() {
  return (
    <>
      <Canvas shadows="percentage" dpr={[1, 2]}>
        {/* Rapier suspends while its WASM loads */}
        <Suspense fallback={null}>
          <Scene />
        </Suspense>
      </Canvas>
      <MuteButton />
    </>
  )
}
