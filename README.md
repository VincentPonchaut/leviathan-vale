# Leviathan Vale

A 3D exploration game for the browser about feeling very small. You run, leap, glide, swim and warp through a valley beside an ocean that stands on its edge, among giants that notice you.

**Play:** https://vincentponchaut.github.io/leviathan-vale/  
Add `#play` to the address to skip the title screen.

Needs a desktop browser with WebGL 2. Each frame is drawn at about half size and rebuilt at full size from the frames before it, in the manner of FSR 2; *Automatic* adjusts how much is really drawn. If it still stutters, lower *Quality* in the pause menu. *Check the speed*, in the same menu, measures what each part of the picture costs on your machine and copies the result as text.

## Controls

| Key | Action |
| --- | --- |
| W A S D (Z Q S D on AZERTY) | Move |
| Shift | Fast: sprint, surge in the air, race underwater |
| Space | Jump, hold in the air to glide |
| Left mouse | Hold, aim, release: great leap |
| Right mouse | Gaze at the nearest giant |
| R, then left mouse, then G | Hold time still, fire a light, go to where it struck |
| F | Call out |
| T | Sliders for camera, size and look |
| Esc | Pause menu |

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
- Sharpening step: after RCAS from AMD FidelityFX Super Resolution 1 (MIT).
- Fonts: Marcellus and Figtree (SIL Open Font License), from Google Fonts.
