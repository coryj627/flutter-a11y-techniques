# C16 probe

Flutter 3.47.5, 2026-12-09. Throwaway code, kept as `.txt`.

## Before the build: three fixtures on the web

`probe.dart.txt`, a second entry point, built with
`fvm flutter build web -t lib/probe.dart -o build/web_probe` and run in
Chromium by `c16_probe.spec.js.txt` with `c16probe.config.js.txt`. Each
fixture has Bold, Italic and Underline as `IconButton`s with tooltips,
and a button, After, below them.

| Fixture | What it is |
| --- | --- |
| `p01` | An `AppBar` with the three buttons as `actions` |
| `p02` | `Semantics(container: true, explicitChildNodes: true, label: 'Text formatting')` round a `FocusTraversalGroup` of a `Row` of the buttons |
| `p03` | `p02` with `Shortcuts` mapping Left and Right to `DirectionalFocusIntent` |

What `web.txt` shows:

- `p01`: the buttons are `role="button"` elements; nothing round them has
  a role or a name.
- `p02` and `p03`: the container is `role="group"`,
  `aria-label="Text formatting"`. No element has `role="toolbar"`.
- From Bold, Right, Right, Left: focus stayed on Bold in `p01` and `p02`,
  and went Italic, Underline, Italic in `p03`.
- Tab stopped on Italic, Underline and After in turn in all three: every
  button is a Tab stop.

## With the examples

`c16_examples_probe.spec.js.txt` ran the same reads on the technique's own
examples in the app's web build (`web-examples.txt`), and
`android_probe.sh.txt` dumped the Android tree of each example under the
device lock (`android-tree.txt`; the first example's dump caught the
catalog before the route opened). What they showed is in the spec,
section 7, and is asserted by the technique's own tests.
