# Functional Snowman: implementation plan

## Goal

On load, the browser matches [hero.webp](docs/reference/hero.webp). Orbiting shows the sides and back in
[turnaround.jpg](docs/reference/turnaround.jpg). Two things are interactive:

1. Drag the thermometer to set the outside temperature. The fridge light is its heater: the colder it gets, the
   brighter and hotter the light burns, so the fridge never turns into a freezer.
2. Click or drag the fridge door: it opens and closes.

## Decisions and assumptions

| Topic | Choice | Why |
|---|---|---|
| "The light" | The light inside the fridge | It is what keeps the fridge from freezing. The porch lantern stays constant. |
| Starting state | Thermometer at 42%, door about 35° open | Measured from the hero image, so the first frame matches it. |
| Camera | Perspective, about 25° FOV | The hero has visible perspective. Orthographic would flatten the porch and door. |
| Models | All built in code, no model files | Everything is simple shapes; only the snow/fridge cut needs a boolean operation. |
| Physics | Rapier drives the fridge door only | Gives the door weight and swing. Nothing else in the scene moves by physics. |
| New dependencies | `three-bvh-csg` (with `three-mesh-bvh`), `@react-three/postprocessing` (with `postprocessing`) | The first cuts the fridge out of the snow; the second provides the glow. Both go beyond the agreed stack. |

`postprocessing` currently requires three below 0.188. The scaffold's `^0.187.0` range already stays under that,
so don't bump three without checking.

### Where the references disagree

The images aren't views of one consistent model. **The hero wins**; the turnaround only fills in what it can't show.

- **Proportions:** the snowman is about 1.6× as tall as wide in the hero, 2.0× in the turnaround.
- **Hinge:** the side view puts it halfway around the body, which can't line up with the front view.
- **Thermometer:** missing from the turnaround, and its numbers in the hero are garbled. We'll use a clean scale.
- **Scenery:** the porch doesn't move correctly between views. We'll keep one fixed porch, on the hero's left.

## Scene layout

The snowman stands at the origin facing +Z; ground is y = 0. One unit is about 250 hero pixels.
These are starting values, to be tuned against the hero.

| Part | Position (x, y, z) | Size |
|---|---|---|
| Camera | 17° to the left of the snowman's front, slightly above | Aim near (0.1, 2, 0) |
| Lower body | (0, 0.8, 0) | Radius 1.33 wide, 1.0–1.1 tall, sunk into the snow |
| Middle | (0, 2.05, 0) | Radius 1.03 |
| Head | (0, 3.15, 0) | Radius 0.74 |
| Hat | brim y 3.55, top y 4.3 | Tilted |
| Fridge opening | x −0.67 to 0.77, y 0.05 to 1.6 | Rounded corners; hinge on the +X edge |
| Porch post, lantern, outlet | post x −2.25; lantern y 3.8; outlet y 1.15 | Railing runs behind |
| Thermometer | (1.75, 0, −0.3) | 1.3 tall, on a stake |
| Power cord | outlet to lower back of body | Orange tube along a curve |

Base colors sampled from the hero (these include its lighting, so treat as targets for the rendered result):

| Sky top | Sky middle | Horizon | Warm snow | Cool snow | Scarf | Hat | Carrot | Cord | Fridge interior |
|---|---|---|---|---|---|---|---|---|---|
| `#6771bf` | `#8b7dc1` | `#d28ea8` | `#fdd8a1` | `#657fcd` | `#c62c3c` | `#252332` | `#be3901` | `#e25204` | `#f29033` |

## How the hard parts work

### Fridge in a round body (biggest risk)

A flat door doesn't sit flush on a ball: its corners would stick out about 0.8 units. Approach:

1. Make the lower body slightly boxy (a superellipsoid), with more volume behind the door's corners.
2. Merge in a heavily rounded snow "housing" around the opening.
3. Cut the cavity out with `three-bvh-csg`, once at load. A test cut on a similar shape took about 60 ms.
   The cut faces keep their own material slot, so the interior can be cream plastic.
4. Give the door a slightly domed front and rounded edges.

If it still looks like a box glued to a ball, curve the door to follow the body.

### Fridge door

- A fixed frame body and a dynamic door joined by `useRevoluteJoint`, limited to 0–110°.
- **Click** toggles open/closed by changing the joint motor's target angle.
- **Drag** (over 5 px) sets the target from the pointer. Letting go leaves the door there; under about 10° it shuts.
- Door and body don't collide; the joint limits are the stops. The door is woken before each motor change.
- The heater light stays on when the door is shut. The door physically blocks its glow, via real shadows.

### Thermometer

- An invisible, oversized hit area makes it easy to grab. Pressing anywhere on the tube jumps there.
- The pointer ray is intersected with the thermometer's face and converted to 0–1 along the tube, so it
  works from any orbit angle. The pointer is captured, so a drag can leave the tube.
- The scale runs from −20°F to 40°F. One temperature value sets the red fluid height and, inversely, the heater:
  off at 40°F (about fridge temperature), matching the hero at 5°F (42%), white-hot at −20°F. Eased over about 0.15 s.

Both interactions pause OrbitControls while dragging and show a grab cursor.

### Look

- **Light:** cool sky/ground fill, pink rim light from the horizon, steady warm lantern with shadows from the left, heater light in the fridge.
- **Snow:** white, rough, with a subtle generated bump texture. The blue and orange come from the lights.
- **Scarf:** thick wrapped tube plus two hanging tails with fringe; knit and snowflakes drawn to a canvas texture.
- **Backdrop:** gradient sky dome, rolling snow, snowy trees fading into fog, drifting snowflakes. It must hold up through a full orbit.
- **Glow:** bloom on lantern glass and the heater only.

three r187 removed `PCFSoftShadowMap`, so the current `shadows` default logs a warning. Use `shadows="percentage"`.

## Files

    src/App.tsx                  Canvas
    src/scene/Scene.tsx          assembles everything
    src/scene/CameraRig.tsx      hero camera, orbit limits
    src/scene/Lighting.tsx       fill, rim and effects
    src/scene/Environment.tsx    sky, ground, trees, snowfall
    src/scene/Porch.tsx          post, roof, railing, lantern, outlet, cord
    src/scene/Thermometer.tsx    model and drag
    src/scene/snowman/Snowman.tsx, Body.tsx, Hat.tsx, Scarf.tsx
    src/scene/fridge/Fridge.tsx, Door.tsx, Food.tsx
    src/lib/textures.ts          generated snow, knit and scale textures

## Build order

Each phase ends with a screenshot compared against the hero at a 1:1 window size.

1. **Blockout.** Camera plus plain shapes for every object. *Done when* outlines line up with the hero.
2. **Fridge body.** Superellipsoid, housing, cutout, static door. *Done when* it looks built-in, open and shut. Doing this early because it's the riskiest.
3. **Interactions.** Door physics and thermometer drag, with basic lights. *Done when* the checklist below passes.
4. **Detail.** Face, hat, scarf, arms, food, porch, cord, backdrop.
5. **Light and polish.** Final lighting, materials, bloom, snowfall. *Done when* the first frame matches the hero and the turnaround angles hold up.

## Acceptance checklist

- [ ] First frame matches the hero in composition, color and glow
- [ ] Front, three-quarter, side and back angles match the turnaround, allowing for the conflicts above
- [ ] Colder on the thermometer means a brighter, hotter fridge light; it drags smoothly end to end, including when the pointer leaves the tube
- [ ] Door opens and closes by click and by drag, never passes through its limits, and settles
- [ ] Dragging either one never orbits the camera; dragging elsewhere does
- [ ] Interactions also work with touch, and the scene fits wide and narrow windows
- [ ] Around 60 fps on this Mac; no console errors; `npm run build` and `npm run lint` pass
