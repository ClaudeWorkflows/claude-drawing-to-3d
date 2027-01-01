---
name: drawing-to-3d
description: Turns front, side and back drawings of a character into a painted 3D model with bones, then lets it walk, fall and get up in the browser. Use for "make my character 3D", "turn this drawing into 3D" or a character for a game or film.
---
# Drawing to 3D

Turn three drawings of one character into a real 3D model: shaped, painted with the drawing itself, with bones inside, ready for Blender, a game or the browser. Nothing is downloaded, every shape is written in code. The person gives the drawings, looks at pictures and says what is wrong. You do everything else.

Three ideas carry the whole workflow:

1. **Measure, never guess.** Every shape is written in pixels read from the drawings. The computer then compares the outline of the model with the drawing.
2. **The drawing is the paint.** Front, side and back are projected onto the model, so it keeps the look of the drawing.
3. **Look before you change.** After each build look at the pictures, write down the three worst faults, fix those, build again.

## 1. Check the computer
Run `bash scripts/setup.sh`. It makes a folder `.venv` and installs Blender as a Python module plus a few libraries (about 1.5 GB). It needs Python 3.13, or whichever version the newest `bpy` on pypi.org asks for, and 4 GB of free memory. No graphics card is needed.

Below, `python` means `.venv/bin/python`.

## 2. Get three good drawings
Needed: front, side, back, the same character standing in the same pose, arms a little away from the body, whole figure visible, plain light background. If the person has only one picture or only an idea, give them the prompts in `references/drawing-prompts.md`, ready to paste.

**One wide character sheet is fine too** (several views of the character side by side in one picture). Cut the exact front, the exact side and the back out of it yourself and save them as `front.png`, `side.png` and `back.png`; the person does not have to do this. Leave out the three-quarter view. Cut only left and right, in the empty space between two figures, and keep the full height of the sheet, so that all three stay the same size. Look at the three pictures before you go on: nothing of a neighbour inside, no hand or strap cut off, and which way the side view looks (that is `side_faces` in the next step). Use these three together, even if there is another, larger front picture in a different pose; that one and a sheet of the head are good for reading details.

Say so before you start if something will be hard: hair in loose strands, wide skirts or capes, wings, more than two legs (the walking part is made for two legs), arms pressed to the body.

A character that belongs to somebody else can cause trouble once it is published. Tell the person once, then let them decide.

## 3. Measure
Make a folder for the character with the three drawings and start its script:

```python
import sys; sys.path.insert(0, 'PATH/TO/drawing-to-3d/scripts')
from kit import *
C = Character('Name', 1.75, 'front.png', 'side.png', 'back.png', side_faces='left')   # height in metres
C.measuring()
```

Run it and look at `build/measure_F.png`, `measure_S.png` and `measure_B.png`: the drawings with a pixel grid. Check that top, ground and centre are right. If the script says that a place "counts as paper" although it is white hair or a white shirt, pass `front_solid=[(x, y)]`. Write down the pixels of every part before writing any shape.

## 4. Build the shapes
Read `references/parts.md`: it lists every tool and which one fits which part. Read `example/keeper.py` for a whole character in about 60 lines.

Order: joints, legs, shoes, body with arms, hands, head, hair, hat, then small things on top. Use the smallest number of parts that gives the shape. After every two or three parts, build and look.

End the script with `C.finish()`. Look at three things after every build:

- `build/compare.png`: grey is right, red is missing in the model, blue is too much. Aim for 93 percent or more in every view.
- `python view.py clay FQSB`: shape only. Lumps, gaps and thin spots show here.
- `python view.py paint FQSB`: with colours. Then `python view.py paint H` for the face.

## 5. Bend him
`python view.py paint Q --pose` puts him in a big step with bent arms. Tears, a hat that stays behind or a sleeve that pulls at the belly mean that a part hangs on the wrong bone. Fix it with `bones=` or `.on()`.

Now show the person the drawing next to the model from the front, three-quarter, side and back. **Go on only when they like it.**

## 6. Export
`python view.py export` writes `character.glb` (games and browser), `character.blend` (Blender) and `rig.json` (bones and body thickness).

For games and the browser make a lighter one first:

```
DETAIL=1.7 OUT=light python character.py
python view.py export --build light --texture 3072
```

## 7. Let him walk
1. Copy the folder `playground/` next to the light export and put `character.glb` and `rig.json` into it.
2. Run `node check.mjs rig.json`. He has to stand, walk, run, turn, take a push and get up again after a hard hit from eight sides.
3. Start `python3 -m http.server` in that folder and give the person the address. Click to push, W A S D to walk, Shift to run, Space to jump.

The engine is plain JavaScript without a physics library: 17 body parts, muscles in the joints, and a sense of balance that puts a foot where it is needed. `body.js` fits it to any body with two legs. If a check fails, read `references/mistakes.md`.

## Finish
Give the person the model files, one picture from the front and one from the back, and one line on what is still weak. Do not hide weak spots.
