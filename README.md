# The Terrace

A walkable 3D restaurant booking site: walk through a seaside bar-restaurant in first
person, click any table to see its zone, seats, minimum spend and availability, switch
between Day / Sunset / Night, and reserve a table with a date, time, guest count, name
and phone. Bookings are stored in `localStorage` for now.

Built with Vite + Three.js. Plain HTML, CSS and JavaScript for the interface, no framework.

This is a recreation of the walkthrough described in
[alagappan567/3d-table-booking](https://github.com/alagappan567/3d-table-booking)
(prompts and screenshots only, no source). All geometry and textures here are procedural;
see [CREDITS.md](CREDITS.md).

## Run it

```bash
npm install
npm run dev      # http://127.0.0.1:5173
npm run build    # production build in dist/
npm run deploy   # build and publish dist/ to the gh-pages branch
```

Live site: https://princeg0210.github.io/3d-restaurant-creation/

GitHub Pages serves the `gh-pages` branch, so the built site is published with
`npm run deploy` rather than by the source push. The build uses
`base: '/3d-restaurant-creation/'` (see `vite.config.js`) so assets resolve under
the project path.

## Controls

- **WASD / arrow keys** walk, **Shift** runs
- **Drag** to look around
- **Click the floor** to walk to that spot
- **Click a table or chair** to open its seat bar
- **Floor plan** (top right) shows the top-down plan with free counts per zone
- **Day / Sunset / Night** changes the sky, sun, shadows and exposure

## Layout

One file per scene area, as the recreation prompts ask:

```
src/
  data/layout.js        floor plan (with an ASCII plan at the top of the file)
  data/tables.js        table inventory: zone, seats, minimum spend, availability
  scene/textures.js     procedural canvas textures
  scene/sky.js          gradient sky dome + environment map
  scene/building.js     hall shell, glass wall, bar, ceiling, entrance, plants
  scene/furniture.js    tables, chairs, place settings, lamps, stools
  scene/terrace.js      terrace deck, railing, beach, sea
  scene/lighting.js     Day / Sunset / Night presets, sun that follows the player
  scene/world.js        assembles the world, collects colliders
  controls/walker.js    first-person walking camera with collision
  interaction/picker.js hover tooltip and click-to-select / click-to-walk
  ui/seatBar.js         bottom seat bar
  ui/booking.js         reservation sheet, confirmation ticket, .ics download
  ui/floorPlan.js       top-down plan overlay with zone free counts
```

## Status

First working version. See the notes in the project history for what is still to come
against the 14-step recreation prompt (post-processing grade, scroll-to-enter camera path,
street and neighbours, pool and waterfall, loader poster, headless screenshot suite).

## Scene pass 2: street, scroll-to-enter, post-processing

- `src/scene/street.js` builds the street as a place: paved promenade with palms,
  lamps, bollards and planters, a kerb and road with a zebra crossing on the
  entrance axis, a far pavement with parked cars, eight shopfronts (cafes,
  bakery, chemist, books, ice cream, surf shop, bar, tailor) with striped
  awnings and signs, beach umbrellas and loungers, and two staggered rows of
  hotel towers set back so the skyline keeps sky between the buildings.
- `src/controls/intro.js` is the scroll-to-enter camera: the page opens across
  the road looking at the entrance board, and scrolling, swiping up, pressing
  down/space or clicking Step inside walks a keyframed path up the promenade,
  under the canopy and into the hall, then hands the same position to the
  first-person walker. `?intro=0` skips it, `window.app.skip()` is the test hook.
- `src/postfx/` is the post chain: bloom (threshold 1.85), screen-space sun
  shafts that drop from 40 to 10 steps when the sun leaves the view, ACES tone
  map, then a grade pass with a 17x17x17 LUT per mood (`src/postfx/lut.js`,
  generated in code), split toning, S-curve, vibrance, vignette, grain and an
  unsharp mask. Flags for comparison: `?grade=0 ?film=0 ?sharp=0 ?bloom=0
  ?shafts=0 ?fx=0`.
