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
