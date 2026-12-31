# SmartersWorld — Live 3D Solar System Orrery

Live site: [https://www.smartersworld.com/](https://www.smartersworld.com/)

A real-time 3D visualization of the solar system that places every planet at its
**true position for the current date and time**, and animates real motion.

## What makes it accurate

- **Real ephemerides** — planet positions come from the VSOP87-based
  [Astronomy Engine](https:// astronomyengine.net) library (`assets/vendor/astronomy.browser.js`),
  not hand-drawn circles. Mercury's eccentric orbit, Saturn's position, everything
  matches the real sky for the chosen date.
- **Real Earth rotation** — Earth's orientation is derived from Greenwich Apparent
  Sidereal Time, so the day/night terminator falls on the actual continents and the
  sub-solar longitude is exact (verified: ~0° at 12:00 UT, ~180° at 00:00 UT).
- **Real Moon** — geocentric position from the library's lunar theory: correct phase,
  correct tidal locking (distance exaggerated ×22 so it's visible; direction/phase exact).
- **Real space telescopes** — geocentric positions from JPL Horizons, with Celestrak
  TLEs and SGP4 for craft Horizons does not publish. Markers keep the true direction
  at the simulation time; distances are scaled so low orbits stay outside the enlarged Earth.
- **Real textures** — NASA-derived maps from
  [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0):
  Earth day/normal/specular/clouds (4K cloud map with custom lighting shader), Moon, all
  planets, Saturn's rings.
- **Country-level Earth detail** — NASA Blue Marble 4K day map + NASA Black Marble
  4K night lights (city lights glow only on the true night hemisphere, blended per-pixel
  against the real sub-solar direction), plus 239 country boundaries from Natural Earth
  drawn as thin lines hugging the globe, aligned to the exact sphere UV mapping so they
  sit on the real continents (verified to ~0.1° by raycast projection tests).

## Features

- Time travel: real-time, 1 min/s, 1 hr/s, 1 day/s, 1 week/s, or pick any date
- Click any planet (or its label / side chip) to fly to it and follow it
- Orbit paths, floating labels, live distance readouts (AU), Moon illumination %
- Axial tilts, rotation periods, Saturn's rings with Cassini-style gaps,
  Earth atmosphere rim + drifting cloud layer
- Earth: night-side city lights, toggleable country borders, 4K day texture,
  4K cloud layer with sun-direction-aware lighting shader (bright white on day side,
  faint blue-grey on night side)
- 255-star field with realistic spectral colors — only stars visible to the naked
  eye from Earth, pure black background for realistic night sky
- Labels + glow sprites for 30 famous bright stars (Sirius, Vega, Polaris, …)
  at their true J2000 equatorial positions

## Run

```bash
npm start        # → http://localhost:8080
```

The public site is served at `https://www.smartersworld.com/`. Libraries and
textures are vendored locally, so the orrery also works offline after `npm start`.

## Credits

- Three.js r128 (MIT) — vendored
- Astronomy Engine 2.1 (MIT, Astronomy Engine JS by Astronomy.io author) — vendored
- Textures: [Solar System Scope](https://www.solarsystemscope.com/textures/) — CC BY 4.0
- Sky background credit on the page: [ESO Milky Way panorama (eso0932a)](https://eso.org/public/images/eso0932a/) by S. Brunier — CC BY 4.0

Note: the dev server sends `Cache-Control: no-cache` for HTML, so page updates
always show on reload; if you still see an old version, do a hard reload (Ctrl+Shift+R).