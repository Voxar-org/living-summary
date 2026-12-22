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

- Everything is clear at first glance. Nobody has to keep one thing in mind while looking for another: a change is marked where it is, in words, with what it was beside what it is.
- Turns have names and colours, never numbers. Their list floats and never takes width from the page: names in the margin where there is room, else a pill of dots that unfolds over the page.
- Every drawing and picture is one card, directly on the page. A card never lies in another card, and nothing is framed twice.
- Nothing on the page moves or resizes when something is pressed, pointed at or chosen. What has to move, glides, and stands still for whoever asked their computer for less motion.
- How to compare before and now (side by side, with the difference, through a hole in the new picture that shows the old one, or with a slider) is one setting for the whole page, and it is remembered.
- A picture opens at its own size, never larger, with room around it to press to close it.
- The number in a row stays the same at every width. There is one other layout, for phones.
- A part says what kind it is: new feature, changed, removed, how it works now, tested, not done.
- What was not tried says "Not tried". A cost says whether it was counted, measured or estimated.
- Everything works with a mouse, a Magic Mouse, a trackpad, touch and the keyboard.

## Add a drawing

When none of the drawings fits, add one. Put a file in `src/drawings/`. It is found by itself, and gets a place on the page that shows every drawing. Its default export has:

- `title`: what the drawing answers.
- `when`: the cases to use it in. If it must be used in some, start with "Always".
- `example`: data that draws it, made up and free of anybody's real project.
- `html(data)`: the drawing, in an element with the class `draw`, and also `card` unless it is made of pictures or of several cards. Text goes through `esc`, and `by(detail)` lets a turn point at a detail.
- `css`: its styles, if it needs any.

A mistake in the data throws an error that names it.

## Tests

```bash
npm install
npm test
```

They need Node 22, ImageMagick 7, and a browser made from Chromium. Set `BROWSER` to its path if it is not found.
