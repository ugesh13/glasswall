# 3D objects of the website

Everything here is built by Python code in [Blender](https://www.blender.org/) 5.3. There is no `.blend` file and no downloaded model, so the whole scene can be rebuilt and changed like the rest of the code.

| File | What it makes |
|---|---|
| `kit.py` | Small helpers: materials, boxes, tubes, turned shapes, lights, camera |
| `street.py` | The night street behind the glass, the frosted pane and its 46 shards |
| `objects.py` | The rubber stamp, two house keys, the pile of files and the alarm clock |

## Rebuild

```bash
# a quick look, without writing anything to the website
blender -b --factory-startup -P blender/street.py -- preview street.png dark

# street, shards and the two light pictures (about 6 minutes on a laptop without a graphics card)
blender -b --factory-startup -P blender/street.py -- build public/film 2048 160

# the stamp of the film, and the pictures on the sign-in page
blender -b --factory-startup -P blender/objects.py -- stamp public/film/stamp.glb
blender -b --factory-startup -P blender/objects.py -- pictures public/film 480 96

# the still pictures of the film, while `pnpm dev` is running
pnpm exec tsx scripts/film-stills.ts
```

Browsers keep the files in `public/film` for a week. After a rebuild of files that are already on the live site, give them new names (for example `street-2.glb`) and change the names in the code. The model and its two light pictures always belong together.

The scripts use Arial Bold from Windows for the letters on the stamp and the signs.

## How the light works

Blender calculates the light once and stores it in two pictures: the street without the lamp (`street-night.webp`) and only what the lamp adds (`street-lamp.webp`). The browser adds them together, so the lamp can flicker and come on without calculating any light. That is why the scene also runs on simple laptops.
