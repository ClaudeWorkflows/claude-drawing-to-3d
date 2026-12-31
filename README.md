<p align="center">
  <a href="https://www.youtube.com/@claudeworkflows"><img src="images/hero.png" alt="From a drawing to a 3D character. A free skill for Claude by claudeworkflows." width="100%"></a>
</p>

<p align="center">
  <a href="https://github.com/ClaudeWorkflows/claude-drawing-to-3d/raw/main/drawing-to-3d.zip"><img src="images/button-download.png" alt="Download the skill" height="52"></a>
  &nbsp;
  <a href="https://www.youtube.com/@claudeworkflows"><img src="images/button-youtube.png" alt="Watch on YouTube" height="52"></a>
</p>

<h1 align="center">Drawing to 3D, made by Claude</h1>

<p align="center">
Give Claude three drawings of your character: front, side and back.<br>
It builds the shape in code, paints it with your drawing, puts bones inside and lets it walk.
</p>

<p align="center">
  <a href="#what-comes-out">Example</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#set-it-up-once">Setup</a> ·
  <a href="#make-your-first-character">First character</a> ·
  <a href="PROMPTS.md">All prompts</a> ·
  <a href="https://www.youtube.com/@claudeworkflows">YouTube channel</a>
</p>

## What comes out

<p align="center"><img src="images/walk.gif" alt="An old lighthouse keeper walks, is pushed over and gets up again" width="560"></p>

This lighthouse keeper started as three flat drawings. No 3D model and no texture was downloaded. He is in the [example folder](drawing-to-3d/example), so you can build him yourself.

<p align="center"><img src="images/steps.png" alt="The drawing, the shape, the painted model and the walking character" width="100%"></p>

You get:

- `character.glb` for games and websites
- `character.blend` for Blender, with bones inside
- a small page where you can walk him around, push him and throw balls at him

## How it works

<p align="center"><img src="images/how-it-works.png" alt="Three drawings, the shape, the paint, he walks, push him" width="100%"></p>

**The step that makes the difference:** Claude reads the size of every part from your drawings, then lays the finished outline over the drawing and measures how much of it is the same. The lighthouse keeper reached about 95 percent from the front, the side and the back.

## Set it up once

You need a paid Claude plan, a Mac or PC, Python 3.13 and about 2 GB of free disk space. You do not have to install Blender, the skill brings it along as a Python module.

**1. Download the skill**<br>
[Download drawing-to-3d.zip](https://github.com/ClaudeWorkflows/claude-drawing-to-3d/raw/main/drawing-to-3d.zip) and unzip it into an empty folder.

**2. Give it to Claude Code**<br>
Open that folder in Claude Code and write:

```
Install the skill in the drawing-to-3d folder for me, and check what my computer still needs.
```

## Make your first character

Put your three drawings into the folder, pick **Claude Opus 5.6**, start a new chat, and write:

```
Use the drawing-to-3d skill. Turn my three drawings into a 3D character and let me push him around in the browser.
```

No drawings yet? [PROMPTS.md](PROMPTS.md) has prompts for making them.

## Get a better result

| Do this | Why |
|---|---|
| Draw the arms a little away from the body | Claude can see where the sleeve ends and the coat begins |
| Use a plain light background and no shadow | The outline is measured from it |
| Start with a stout, simple character | Big clear shapes work best, loose hair and long capes are hard |
| Say what looks wrong in normal words | "His hands are too small" is enough |
| Look at him from the side as well | Most mistakes hide there |

<details>
<summary><b>Questions people ask</b></summary>
<br>

**Do I have to know Blender?** No. Claude runs it in the background. You can open the finished file in Blender if you like.

**Do I need a strong graphics card?** Not for building him. The test character was built on a machine without one.

**Can it make animals?** The shape and the paint yes, the walking part only knows two legs.

**Can I use the character in my game?** The code is under the MIT licence. The character belongs to whoever made the drawings, so use your own.

</details>

## Made by Claude Workflows

New Claude workflows every week, shown step by step. If this skill helped you, subscribe and star this page so more people find it.

<p>
  <a href="https://www.youtube.com/@claudeworkflows?sub_confirmation=1"><b>▶ Subscribe to Claude Workflows on YouTube</b></a>
</p>

Made a character with it? Tell me about it in the comments there. I'd love to see it.
