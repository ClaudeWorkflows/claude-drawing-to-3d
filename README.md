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
Give Claude three 2D references of your character: front, side and back.<br>
It builds the shape in code, paints it with your references, puts bones inside and lets it walk.
</p>

<p align="center">
  <a href="#what-comes-out">Example</a> ·
  <a href="#where-it-started-the-soldier">The soldier</a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#set-it-up-once">Setup</a> ·
  <a href="#make-your-first-character">First character</a> ·
  <a href="PROMPTS.md">All prompts</a> ·
  <a href="https://www.youtube.com/@claudeworkflows">YouTube channel</a>
</p>

## What comes out

<p align="center"><img src="images/walk.gif" alt="An old lighthouse keeper walks, is pushed over and gets up again" width="560"></p>

This lighthouse keeper started as three flat 2D references. No 3D model and no texture was downloaded. He is in the [example folder](drawing-to-3d/example), so you can build him yourself.

<p align="center"><img src="images/steps.png" alt="The 2D reference, the shape, the painted model and the walking character" width="100%"></p>

You get:

- `character.glb` for games and websites
- `character.blend` for Blender, with bones inside
- a small page where you can walk him around, push him and throw balls at him

## Where it started: the soldier

I built this soldier first, step by step, and turned the same steps into the skill afterwards. Nothing was downloaded for him either: no model, no texture, no recorded animation. His 2D references came from ChatGPT, and [the three prompts](PROMPTS.md#the-soldier-from-the-video) are here to copy.

**The first version against the last one.** Both get exactly the same inputs at the same moment.

<p align="center"><a href="videos/soldier-first-against-last.mp4"><img src="images/soldier/first-against-last.webp" alt="Left: the first version falls on his face. Right: the last version walks, runs and catches himself" width="100%"></a></p>

The first one could hardly take a step without falling on his face. The last one walks, runs, catches himself after a push, and gets up when the push was too hard.

<table>
  <tr>
    <td width="50%"><a href="images/soldier/drawing-next-to-3d.jpg"><img src="images/soldier/drawing-next-to-3d.jpg" alt="The 2D reference on the left, the 3D model on the right" width="100%"></a></td>
    <td width="50%"><a href="videos/soldier-getting-up.mp4"><img src="images/soldier/getting-up.webp" alt="He falls and gets up with hands and knee" width="100%"></a></td>
  </tr>
  <tr>
    <td align="center"><b>The 2D reference and the 3D model</b></td>
    <td align="center"><b>He falls and gets up again</b></td>
  </tr>
</table>

**From the first grey shape to the finished soldier**

<p align="center"><img src="images/soldier/stages.jpg" alt="First grey shape, first colours, finished soldier" width="100%"></p>

<p align="center"><img src="images/soldier/four-sides.jpg" alt="The soldier from four sides" width="100%"></p>

Full clips: [first against last](videos/soldier-first-against-last.mp4) · [getting up](videos/soldier-getting-up.mp4) · [the lighthouse keeper](videos/lighthouse-keeper.mp4)

The soldier is here to look at only. He is not part of the download, the lighthouse keeper is.

## How it works

<p align="center"><img src="images/how-it-works.png" alt="Three 2D references, the shape, the paint, he walks, push him" width="100%"></p>

**The step that makes the difference:** Claude reads the size of every part from your 2D references, then lays the finished outline over them and measures how much of it is the same. The lighthouse keeper reached about 95 percent from the front, the side and the back.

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

Put your three 2D references into the folder, pick **Claude Opus 5.6**, start a new chat, and write:

```
Use the drawing-to-3d skill. Turn my three pictures into a 3D character and let me push him around in the browser.
```

No 2D references yet? Make them with ChatGPT. [PROMPTS.md](PROMPTS.md) has the prompts, also the three I used for the soldier.

## Get a better result

| Do this | Why |
|---|---|
| Keep the arms a little away from the body | Claude can see where the sleeve ends and the coat begins |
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

**Can I use the character in my game?** The code is under the MIT licence. The character belongs to whoever made the pictures, so use your own.

</details>

## Made by Claude Workflows

New Claude workflows every week, shown step by step. If this skill helped you, subscribe and star this page so more people find it.

<p>
  <a href="https://www.youtube.com/@claudeworkflows?sub_confirmation=1"><b>▶ Subscribe to Claude Workflows on YouTube</b></a>
</p>

Made a character with it? Tell me about it in the comments there. I'd love to see it.
