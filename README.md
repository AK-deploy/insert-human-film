# The film for Insert Human

A two-minute film about [Insert Human](https://github.com/AK-deploy/insert-human), drawn frame by frame from code. The game screens in it are the real console running the real games and machines; the pages on the wall are real captures; every number comes from one stored epoch of the subnet.

This repository holds the film's source only. The entry itself lives in the other one.

## Make it

Needs Node 22, and the entry's repository checked out beside this one (`../insert-human`).

```bash
npm ci
node tools/build.mjs data/<epoch>.json [data/<chain>.json]   # the film page, with that epoch's numbers
node tools/still.mjs 5.5,62,99.8 8                            # any moments as pictures, and a sheet of them
node tools/render.mjs --samples=24                            # the whole film, in pieces; a fix redraws only its seconds
node tools/events.mjs && python3 tools/sound.py               # the soundtrack, from the film's own events (macOS: it plays sampled instruments)
```

The workflow `render` draws it on many machines at once and joins the pieces.

## Rules this film keeps

- A build made from stand-in or local data shows a tag on every frame, and `--release` refuses to draw it.
- Anything that looks like the product is the product: `film/crt.js` runs the entry's own console, and copies the screen's rules from `site/assets/screen.js`.
- Nothing is sped up without saying so in the shot: the machines' cabinets replay at five times speed, as on the site, and the caption says so.

Fonts: Atkinson Hyperlegible (Braille Institute) and JetBrains Mono, both under the SIL Open Font License. MIT licence for the code.
