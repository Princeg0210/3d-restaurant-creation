# Credits

## 3D assets

This project uses **no third-party models, textures, HDRIs or images**. Every object in
the scene is generated in code at runtime, and every texture is drawn onto a `<canvas>`
when the page loads:

| Element | How it is made | Licence |
| --- | --- | --- |
| Flagstone floor, terrace deck | procedural canvas texture (`src/scene/textures.js`) | original work |
| Lime-plaster walls | procedural canvas texture | original work |
| Walnut grain, marble tops, sand | procedural canvas textures | original work |
| Sea ripple bump map | procedural canvas texture | original work |
| Tables, chairs, tub chairs, armchairs, stools, bar, jali screens, ceiling beams, niches, plants, lamps, place settings | procedural three.js geometry (`src/scene/furniture.js`, `src/scene/building.js`) | original work |
| Sky gradient and environment reflections | shader dome + PMREM from the same dome (`src/scene/sky.js`) | original work |
| Name board lettering | canvas 2D text | original work |

The original site this recreates used licensed Sketchfab and Poly Haven models. None of
those files are used here; if CC0 models are added later, record each one below with
its author and licence.

## Third-party code

| Package | Version | Licence |
| --- | --- | --- |
| three | see `package.json` | MIT |
| vite | see `package.json` | MIT |
| puppeteer-core (dev only, screenshot checks) | see `package.json` | Apache-2.0 |

## Fonts

No web fonts are loaded. Headings use the system serif stack (Georgia, Times New Roman);
UI text uses the system sans stack.
