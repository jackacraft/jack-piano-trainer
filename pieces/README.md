# Adding a piece

Use only public-domain or openly licensed scores, and name the source and licence. Never type a piece from memory.

Add `<id>.json` here, one line in `index.json`, a row in [CREDITS.md](../CREDITS.md), then run `npm run build` and `npm test`.

```
{
  "id": "minuet-in-g", "title": "...", "composer": "...", "detail": "...",
  "beat": "quarter note", "tempo": 140, "practiceTempo": 60,      beats per minute; one beat is 12 ticks
  "tpb": 12,
  "level": "full",                                                 version shown first: melody, simple or full
  "arrangement": "what was changed", "credit": "...", "license": "...", "licenseUrl": "...", "source": "...",
  "barLabels": ["0", "1", "2"],                                    optional, when printed bar numbers differ
  "barStart": [0, 36, 72],                                         start tick of every bar, plus the end
  "sections": [{"n": 1, "b0": 1, "b1": 8, "title": "..."}],        musical sections, by position in barStart
  "notes": [[0, 12, 74, 0, 5]]                                     start, length, MIDI number, hand (0 right, 1 left), finger if printed
}
```

Notes must fit 61 keys (MIDI 36 to 96). Sections are cut into parts of a few bars automatically. Lighter versions only leave notes out: the top note of the right hand, the lowest of the left.

To give a piece its own path of lessons and easier pieces, add a recipe in `js/core/planner.js`.
