import { Vector3 } from 'three'

/**
 * Yaw that turns "hero space" (x = screen right, z = toward the opening camera)
 * into world space, where the snowman faces +Z.
 */
export const HERO_YAW = -0.3

export const fromHero = (x: number, y: number, z: number) =>
  new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), HERO_YAW)
