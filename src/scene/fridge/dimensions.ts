/** Fridge measurements in snowman space (y up, ground at 0, snowman faces +Z). */
export const OPENING = { left: -0.67, right: 0.77, bottom: 0.2, top: 1.59, radius: 0.22 }

export const OPENING_WIDTH = OPENING.right - OPENING.left
export const OPENING_HEIGHT = OPENING.top - OPENING.bottom
export const OPENING_X = (OPENING.left + OPENING.right) / 2
export const OPENING_Y = (OPENING.top + OPENING.bottom) / 2

/** Where the snow around the opening is packed flat for the door to shut against. */
export const FACE_Z = 1.18
export const CAVITY_BACK = -0.25
