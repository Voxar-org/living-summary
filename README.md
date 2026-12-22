# Living summary

One page for each task that shows what a coding agent changed: screens before and now, and drawings of the logic. It grows with every turn, and marks what each turn changed.

## Try it

A folder with a `data.mjs` (and pictures in `img/`) becomes a page:

```bash
node src/build.mjs <folder>
node src/serve.mjs <folder>
```

The page's scripts need it to be served, or shared as an artifact. The browser opens it with the address that the second command prints.

## Rules the page follows

- Everything is clear at first glance. Nobody has to keep one thing in mind while looking for another: a change is marked where it is, with what it was beside what it is. An icon is used where one says it: a green tick, a red cross, a half circle for partly, a dashed ring for not tried. A word is added only where it says more.
- Turns have names and colours, never numbers. Their list floats and never takes width from the page: names in the margin where there is room, else a pill of dots that unfolds over the page.
- Every drawing and picture is one card, directly on the page. A card never lies in another card, and nothing is framed twice.
- Nothing on the page moves or resizes when something is pressed, pointed at or chosen. What has to move, glides, and stands still for whoever asked their computer for less motion.
- How to compare before and now (side by side, with the difference, through a hole in the new picture that shows the old one, or with a slider) is one setting for the whole page, and it is remembered.
- A part that came or went is about the page, not the part. A pair of pictures shows the page from its top, never a cut-out.
- A title and the line above a pair say what happened, never only how it is, which would leave the reader to work out the change: "Home depot removed from the user page", not "The user page has no home depot".
- What changed has the same three colours wherever it is marked: green is new, red is gone, and blue is the same thing, different. A change says which it is (`new`, `gone` or `changed`), in words too, and nothing else is a change.
- What changed gets a circle when its picture or drawing is pointed at, and always on touch. Around nearly everything there is no circle, since it would point at nothing.
- What more there is to read opens when it is pointed at. On touch and with the keyboard it is pressed.
- A picture has the same size however it is compared, so nothing is left empty beside it.
- In the difference picture, what is gone is drawn where it was. What only moved is not marked.
- A picture opens at its own size, never larger, with room around it to press to close it.
- The number in a row stays the same at every width. There is one other layout, for phones.
- A part says what kind it is: new feature, changed, removed, how it works now, tested.
- What is left undone is an issue in the list at the end, never a part or only a line of text. How many are left to decide is always in sight.
- What was not tried is marked as such, and a table that has such a mark explains it. A cost says whether it was counted, measured or estimated.
- Everything works with a mouse, a Magic Mouse, a trackpad, touch and the keyboard.

## Issues, and the check before a pull request

Everything the agent found and did not fix goes in the summary's `issues`, in the turn it is found: `{ id, title, text, turns }`. When there are none, write `issues: []`. Without it the check refuses, since nobody has said that there are none.

The reader chooses for each with one click. There is no choice until they do, and pressing the same one again takes it back.

| Choice | What the agent does | Before a pull request |
|---|---|---|
| None | Asks nothing more, and leaves it in the list | Waits |
| Fix next turn | Fixes it first in the next turn, then adds `fixed` with that turn's id | Waits until it is fixed |
| Fix later | Reminds the reader after the pull request, to fix it then or in another session | Goes on |
| Don't fix | Leaves it | Goes on |

The agent never chooses for the reader, and never opens a pull request while this ends with an error:

```bash
node src/ready.mjs <folder>
```

It names what is left to decide, what to fix first, and what to remind the reader of. The local server saves the choices in `choices.json` in the folder. In an artifact they are saved in its database, in the collection `choices`: declare the capability `db` with `{ "rules": [{ "path": "choices", "read": "view", "write": "admin" }] }`, so that only its owner and editors choose. Read the collection to a file, one JSON object on each line, and give it to the check with `--from <file>`. The latest choice counts.

## Compare two photographs

`compare` in `src/compare.mjs` takes the photographs of one screen before and now, writes the difference picture, and gives the size, the circles and the share that a pair needs. Give it the PNGs as they were taken. `skip` leaves out rows at the top, such as a phone's clock.

## Add a drawing

When none of the drawings fits, add one. Put a file in `src/drawings/`. It is found by itself, and gets a place on the page that shows every drawing. Its default export has:

- `title`: what the drawing answers.
- `when`: the cases to use it in. If it must be used in some, start with "Always".
- `example`: data that draws it, made up and free of anybody's real project.
- `html(data)`: the drawing, in an element with the class `draw`, and also `card` unless it is made of pictures or of several cards. Text goes through `esc`, `by(detail)` lets a turn point at a detail, and `changed(detail.change)` gives what changed its circle.
- `css`: its styles, if it needs any.

A mistake in the data throws an error that names it.

## Tests

```bash
npm install
npm test
```

They need Node 22, ImageMagick 7, and a browser made from Chromium. Set `BROWSER` to its path if it is not found.
