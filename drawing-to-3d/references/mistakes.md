# Mistakes that happened, and the fix

| What you see | Why | Fix |
| --- | --- | --- |
| A white beard or shirt is missing or dark | White on a light background was taken for paper | `front_solid=[(x, y)]`, also `side_` and `back_` |
| Dark smears on shoulders and on top of the head | The drawn outline runs over the edge | `front_ink=` a bit larger than the outline in pixels |
| Colour of the beard on the coat, skin on the trousers | Something lies in front of that part in the drawing | `only=[(x, y)]`, or make the thing in front as big as in the drawing |
| Holes or loose crumbs in a brim, cape or sheet | Thinner than two steps of the grid | Thicker, or a smaller `step` |
| Red edges on one side in compare.png | Centre measured wrongly, or the drawing is not symmetrical | `front_centre=`, or build that side by hand |
| The model is lumpy | `relief` too high | Halve it, never use it on skin |
| Two parts flicker through each other | Same depth | Let one end under the other, or `grow(.004)` |
| Knees or elbows collapse | Joint is not in the middle of the limb | Move the joint, check the depth in the side drawing |
| Hat, hair or eyes stay behind when he nods | No bone given | `bones='head'` on everything on the head |
| He bobs up and down while walking | Very long shoes, or ankle too high | Put the foot joint at the ankle, about 8 percent of the leg above the ground |
| Hands go into the belly | Arms hang down too far | `body.js` opens them by itself; check that hand and pelvis have parts on their bones |
| The page stays on "Loading" | Opened as a file | Start `python3 -m http.server` and open the address |
