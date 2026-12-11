import { Euler, Matrix4, Quaternion, Vector3 } from 'three'

/** Where the hat sits, in snowman space. Its brim's underside is local y = 0. */
export const HAT_POSITION = new Vector3(0, 3.56, 0)
export const HAT_ROTATION = new Euler(-0.06, 0, 0.14)

/** Snowman space to hat space. */
export const TO_HAT = new Matrix4()
  .compose(HAT_POSITION, new Quaternion().setFromEuler(HAT_ROTATION), new Vector3(1, 1, 1))
  .invert()
