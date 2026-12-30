# Piano trainer

Learn the one piece you have always wanted to play, on the keyboard you already own, starting from zero.

**Open it: https://jackacraft.github.io/jack-piano-trainer/**

Pick a piece. Every day the app plans one short session: warm up, check something from another day, fix the bar that slipped most, learn something new, and finish with something you can play. Plug the piano in over USB and it hears every note, right or wrong, and when.

- **Help that fades.** Lit keys, then letters only, then just the bar number. It comes back when you get stuck.
- **Learned, then proven.** A part is learned after clean takes from memory. It is proven only when it still works on a later day.
- **Always a way on.** The bars before and after are one tap away, with the steps left on these bars between them.
- **No cable, no problem.** Step through with Next note and judge your own takes, or just look around: that never counts as learned.
- **A path, not a library.** Lessons and easier pieces are mixed in just before the bars that need them.
- **Your own music.** Add a MIDI or MusicXML file. It stays on your device.
- **Private.** No account, no ads, no tracking. Progress lives in your browser; back it up from Settings.

## What works where

| | USB piano | Microphone |
|---|---|---|
| Chrome or Edge on Android, Windows, Mac, Linux, ChromeOS | yes | yes |
| Safari, iPhone, iPad | no (no Web MIDI) | yes |

The microphone hears right notes arrive. It cannot name wrong notes or judge timing, and it is unreliable on the lowest bass.

## Working on it

Plain HTML, CSS and JavaScript modules. No framework and no build step beyond the offline file list.

```
npm start        # http://localhost:8000
npm test         # needs Node 22 or later
npm run build    # rewrites sw.js; run after any change to a published file
python3 tests/browser/run.py   # plays the app with a simulated piano; see the file for setup
```

| Folder | What is in it |
|---|---|
| `js/core` | The rules: judging a take, progress, the daily plan, fingering, file import. No page code, all tested. |
| `js/io` | USB piano, microphone, sound, storage, screen wake lock |
| `js/ui` | The screens |
| `js/data` | Course and practice tips. Lesson ids never change: progress is saved against them. |
| `pieces` | The scores. See [pieces/README.md](pieces/README.md). |

GitHub Pages serves the `main` branch as it is.

## Licences

The code is MIT. Scores, sounds and fonts have their own licences: see [CREDITS.md](CREDITS.md).
