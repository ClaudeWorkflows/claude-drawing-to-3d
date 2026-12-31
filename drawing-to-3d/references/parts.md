# Tools for the shapes

Positions are pixels in the drawing. Sizes that are not pixels are metres. x and y in brackets are always (x, y) in the front drawing unless another view is named. The character's left side is on the right in the front drawing. x runs to his left, y to his back, z up.

`C.x(px)`, `C.z(py)` turn front pixels into metres, `C.y(px)` does it for the side drawing.

## Joints
`C.joints(pelvis=(x, y), spine=, chest=, neck=, head=, armL=, foreL=, handL=, thighL=, shinL=, footL=)`

Give the middle of the body and his left side; the right side is mirrored. Shoulder, elbow, wrist, hip, knee, ankle. A third number sets the depth in metres, e.g. `armL=(645, 535, C.y(458))`.

## Shapes
| Tool | Good for |
| --- | --- |
| `C.tube((x0, y0, x1, y1), side=(x0, x1))` | trouser leg, body, sleeve: reads its own width from both drawings |
| `C.tube([(row, left, right), ...], side=[(row, left, right), ...])` | the same by hand, when arms or a beard are in the way |
| `C.hull(front_box, side_box, round=.03)` | shoes, noses, bags: fills its outline in both drawings |
| `C.limb('armL', 'foreL', 'handL', r=[...])` | arms, thin legs |
| `C.pad(name, outline, thick, on='coat')` | pockets, badges, collars, masks, belts buckles: an outline laid onto a part |
| `C.strap(name, path, width, thick, on='coat')` | belts, braces, bag straps |
| `ball`, `rope`, `rod`, `box`, `ring` | heads, fingers, brows, cuffs, sticks, eyes |

Change shapes with `a + b` (join), `a.blend(b, .03)` (join softly), `a - b` or `a.cut(b)`, `a.grow(.005)`, `a.slab(z0, z1)` (keep one slice, for hems and cuffs), `a.mirror()`, `a.on('chest')` (which bones move it).

## Turning a shape into a part
`C.part(name, shape, kind, bones=, paint='FSB', relief=, step=, colour=, only=)`

- `kind`: cloth, leather, rubber, plastic, metal, skin, hair, eye, glow.
- `paint`: which drawings colour it. Faces, eyes and noses look best with `paint='F'`.
- `relief=.05`: folds in the drawing become real folds. Use it on cloth and hair, not on faces.
- `step=.003`: finer detail for small parts.
- `only=[(x, y)]`: takes only colours like the ones at these pixels. Use it when a beard, hand or hat lies in front and leaves its colour behind.
- `colour=(231, 170, 134)`: one plain colour instead of the drawing.

## Good habits
- Body and sleeves in one part, softly joined. Trouser legs and hips in one part.
- A hem or cuff is a slice of the same shape, grown by 5 to 8 mm.
- A shoe ends under its cuff. Two surfaces at the same depth flicker.
- Hands: one ball for the palm, one short rope per finger. The hand has to be at least as big as in the drawing, or its colour lands on the trousers.
- Head: one ball first, then nose, ears, eyes and brows as own parts. The eyes make the character, so zoom in on them.
