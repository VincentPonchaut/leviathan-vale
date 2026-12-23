# Leviathan Vale

A 3D exploration game for the browser about feeling very small. You run, leap, glide, swim and warp through a valley beside an ocean that stands on its edge, among giants that notice you.

**Play:** https://vincentponchaut.github.io/leviathan-vale/  
Add `#play` to the address to skip the title screen.

Needs a desktop browser with WebGL 2. Each frame is drawn at about half size and rebuilt at full size from the frames before it, in the manner of FSR 2; *Automatic* adjusts how much is really drawn. If it still stutters, lower *Quality* in the pause menu. *Check the speed*, in the same menu, measures what each part of the picture costs on your machine and copies the result as text.

## Controls

| Key | Action |
| --- | --- |
| W A S D (Z Q S D on AZERTY) | Move |
| Shift | Tap: burst, twice before it needs the ground. Hold: sprint, surge in the air, race underwater, skate on water |
| Space | Tap: jump, again in the air, hold in the air to glide. Hold on the ground, then let go: thrown into the sky. Let go just as it peaks for more |
| C | High up: fall like a comet, steer with the view. Space as you land throws you back up, Space before you land pulls out into a glide. Running: slide. In water: down |
| Left mouse | Hold, aim, release: great leap |
| Right mouse | Gaze at the nearest giant |
| R, then left mouse, then G | Hold time still, fire a light, go to where it struck |
| F | Call out. Something may answer |
| T | Sliders for camera, size and look |
| Esc | Pause menu |

Three roads of wind cross the valley. Fly into one and it carries you.

There are things in this valley that the game does not mention. The last lines of the journal keep count.

## Run it locally

There is no build step. Serve the folder and open it:

```
python3 -m http.server 8000
```

Then go to http://localhost:8000/.

## Credits

- Engine: [three.js](https://threejs.org) 0.180 (MIT), loaded from jsDelivr.
- Water: waves, sun glitter and light on the lake bed are adapted from [Sierra Water by Rehan](https://patch.gg/rehan/sierra-water) (MIT, see `licenses/sierra-water.txt`). Foam texture `tex/froth.webp` by Rehan, unchanged, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Trees: grown with [ez-tree](https://github.com/dgreenheck/ez-tree) by Daniel Greenheck (MIT), which also supplied the leaf sprigs.
- Rock and ground scans: Rock 023 and Ground 037 from [ambientCG](https://ambientcg.com) (CC0). Bark: [Poly Haven](https://polyhaven.com) (CC0). Details in `licenses/materials.txt`.
- The hero is sculpted for this game from distance fields by a script; coat, scarf and wings are simulated cloth and shaders.
- Sharpening step: after RCAS from AMD FidelityFX Super Resolution 1 (MIT).
- Fonts: Marcellus and Figtree (SIL Open Font License), from Google Fonts.
