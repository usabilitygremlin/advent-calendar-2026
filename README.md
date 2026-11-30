# Advent Calendar 2026

**A bodyweight Advent calendar: 10 minutes of movement every day, 1–24 December 2026.**
Ein Adventskalender mit 10 Minuten Bewegung pro Tag, auf Deutsch und Englisch.

👉 **[Open the calendar](https://usabilitygremlin.github.io/advent-calendar-2026/)**. It works best on your phone.

![A sleigh full of presents in the snow at night, next to the title Advent Calendar 2026](img/og-image.png)

## How it works

- Every day from 1 December a new present waits in the snow. It opens at midnight, your local time.
- Pick how you feel today: **Moderate** (strength) or **Recovery** (stretching and breathing). Each workout has 6–7 exercise cards with drawings and takes about 10 minutes.
- When you're done, throw the present onto Santa's sleigh. Missed a day? Its present stays in the snow, and you can catch up any time.
- On the 24th, Santa shows up for his once-a-year workout, and the sleigh takes off.

No equipment, no jumping (so it's fine for a flat), and nothing to install.

**Privacy:** no account, no tracking, no cookies. Your progress is stored only in your browser on this device.

**Health note:** these exercises are general suggestions, not medical advice. Stop if anything hurts.

## Built with

Plain HTML, CSS and JavaScript, with the content in JSON files. No framework, no build step and no runtime dependencies. Hosted on GitHub Pages.

- Font: [Figtree](https://github.com/erikdkennedy/figtree) (SIL Open Font Licence, see [`fonts/OFL.txt`](fonts/OFL.txt))
- Icons: [Lucide](https://lucide.dev) (ISC licence)
- Exercises, routines and stick-figure drawings were made for this project.

## Run locally

```sh
python -m http.server 8000
```

Then open http://localhost:8000. On localhost you can simulate a date with `?date=2026-12-24` (or `?date=2026-11-30T23:59` for a time). This doesn't work on the live site.

## Tests

```sh
node --test
```

Needs Node 20+. It uses the built-in test runner, so there's nothing to install.

## Content

Workouts live in `content/exercises.json` and `content/routines.json`. Exercise drawings live in `img/exercises/`. The format is described at the top of `js/content.js`. Check the content before merging any change to it:

```sh
node scripts/validate-content.mjs
```

On problems it exits with an error and lists every one:
- a broken reference;
- a missing image or translation;
- an empty string;
- a day with only one mode.

Days without content are listed but allowed until launch. The same check also runs as part of `node --test`.

The link-preview image `img/og-image.png` is rendered from [`docs/og-image.html`](docs/og-image.html).

Product decisions, the approved prototype and design tokens are in [`docs/`](docs/). Contributor rules are in [`CLAUDE.md`](CLAUDE.md).

## Licence

Code: [MIT](LICENSE).
