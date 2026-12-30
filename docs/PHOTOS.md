# Photographs

The website shows real photographs instead of drawn or modelled objects. They show real places, but the cases on this website are synthetic and have nothing to do with these places.

## Sources

All three come from Wikimedia Commons under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). That licence asks for a credit, a note about changes, and the same licence for edited versions. The credit is on `/data-disclosure`. **Our edited versions in `public/photo/` are therefore also under CC BY-SA 4.0**, whatever licence the code gets.

| Our files | Original | Author | What we changed |
|---|---|---|---|
| `lane-dusk`, `lane-lamp`, `lane-lit` | [A street in Goa](https://commons.wikimedia.org/wiki/File:A_street_in_goa.jpg) | Adisingh1792 | Cropped and graded from day to evening. The light of the street lamp is ours |
| `city`, `city-small`, `city-soft` | [Aerial view of Durgam Cheruvu and HITEC City](https://commons.wikimedia.org/wiki/File:Aerial_view_of_Durgam_cheruvu_and_Hitech_CIty.jpg), Hyderabad | iMahesh | Cropped, brightened, shop signs blurred |
| `assembly` | [Palace of Assembly, Chandigarh](https://commons.wikimedia.org/wiki/File:Palace_of_Assembly_Chandigarh.jpg) | UnpetitproleX | Cropped and brightened |
| `film-*`, `share` | Pictures of our own film, which uses the photographs above | Team DEV BYTES | |

## Make them again

1. Download the three originals into one folder as `goa.jpg`, `hyderabad.jpg` and `assembly.jpg`.
2. `python scripts/photos.py <that folder> public/photo` (needs Pillow and NumPy).
3. After a change to the film, with `pnpm dev` running: `pnpm exec tsx scripts/film-stills.ts`.

## Rules

- **A changed picture gets a new file name.** Browsers keep everything under `/photo/` for a week (`public/_headers`), so visitors would go on seeing the old one.
- No photograph in which a person can be recognised, and no readable names, number plates or telephone numbers.
- No picture may suggest that a real place or office belongs to a case.
