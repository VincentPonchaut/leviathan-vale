# Leviathan Vale

A 3D exploration game for the browser about feeling very small. You run, leap, glide, swim and warp through a valley beside an ocean that stands on its edge, among giants that notice you.

**Play:** https://vincentponchaut.github.io/leviathan-vale/  
Add `#play` to the address to skip the title screen.

Needs a desktop browser with WebGL 2. If it stutters, lower *Quality* in the pause menu.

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
- Fonts: Marcellus and Figtree (SIL Open Font License), from Google Fonts.
