# Living summary

One page for each task that shows what a coding agent changed: screens before and now, and drawings of the logic. It grows with every turn, and marks what each turn changed.

## Install

It is a plugin for Claude Code, and this repository is also its marketplace. Give the folder it is cloned to, or its address:

```bash
claude plugin marketplace add <folder or address>
```

```bash
claude plugin install living-summary@living-summary
```

It needs Node 22 or later. Pictures need ImageMagick 7, and the picture for the chat needs a browser made from Chromium. Nothing else is installed.

The plugin brings three things: the skill, which tells the agent when and how; the command `living-summary`, which does the work; and a hook, which stops a pull request while its summary waits for something. A branch without a summary is never stopped.

## Where things are kept

In `~/.living-summary`, a folder for each task, outside every repository, so nothing of it is committed by mistake. `LIVING_SUMMARY_HOME` names another place. A summary belongs to its repository and branch, in all worktrees of it. What is drawn of a project's data is remembered there too, for the next drawing. A summary made by mistake is moved to the folder `removed` there, never deleted, and never one that the reader has chosen or written in.

## Rules the page follows

- Everything is clear at first glance. Nobody has to keep one thing in mind while looking for another: a change is marked where it is, with what it was beside what it is. An icon is used where one says it: a green tick, a red cross, a half circle for partly, a dashed ring for not tried. A word is added only where it says more.
- Turns have names and colours, never numbers. Their list floats and never takes width from the page: names in the margin where there is room, else a pill of dots that unfolds over the page.
- Turns stand in the order they happened, also one that is written down long after, and show their date when they are pointed at. New to the reader is what came to the page after they looked, whenever it happened: they have not read it.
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

## Comments

"Comment" turns on marking. What is pointed at is outlined, a click marks it, and dragging on a picture draws a box, also on one that is open and zoomed in. With the keyboard, the arrows go from one thing to the next and Enter marks it. Escape, or the button again, ends it. While it is on, a click on the page only marks.

A comment stays as a speech bubble where it was made, and shows its text, and the answer, when it is pointed at. One that waits is orange with lines in it. One that is answered is white with a tick. The reader can change it or take it back until it is answered. If they changed it while the agent answered, it waits again.

A place on a picture belongs to that picture. When the picture is replaced, or what was marked is gone, the comment is shown at the title of its part, else at the top of the page, and says where it was.

An agent reads the comments first in every turn. It can also listen in the background: it holds a connection to the local server, so the page knows whether one listens at that moment, and then offers "Send to the agent". Otherwise the page says that comments are saved and read in the next turn.

The reader's comments and the agent's answers are kept in separate files, so neither can overwrite the other.

## A summary made afterwards

When none was kept, or it was begun late, the agent can make it from the transcript that Claude Code keeps of each session. The command reads it and tells, in a few lines, what was asked in each turn and what was changed, committed, tested and photographed. The agent checks that against the code and git, and fills in the rest. Where something cannot be known, such as how a screen looked before a change, the command says so and does not guess.

A turn begins with what a person wrote, and the first one also when another agent or the program began the session. A word to go on, such as "yes", belongs to the turn it goes on with, and what subagents did to the turn that sent them. A change is counted when a tool was seen to make it, or when it is in a commit that was made in that turn. Of a file that was both, the commit tells the lines. What git only moved, such as a merge, and what it ignores, is not counted.

A transcript is private. The command reads it on this computer and sends nothing of it anywhere. What it prints is read by the agent that ran it, as the session itself was. The pictures the agent asks for are written to the folder `past` beside the summaries, which the local server never shows, and can be deleted at any time.

## The picture for the chat

It is looked at where it stands, so it is never taller than one screen: the first change is shown whole, as many of the next as there is room for, and each of the others is a line. The page itself has all of it.

## Issues, and the block before a pull request

Everything the agent found and did not fix is an issue. The reader chooses for each with one click: fix next turn, fix later, or don't fix. There is no choice until they do, and pressing the same one again takes it back. The agent never chooses for them. A choice made in the chat is saved with the reader's words.

A pull request waits while a comment has no answer, while an issue has no choice, while one for the next turn is not fixed, and while the last turn has not said what is left. The hook stops the usual ways to open one: `gh pr create`, the same through `gh api`, `glab mr create`, and tools named `create_pull_request`. It is a reminder that holds, not a lock: a script that opens one by itself is not seen. After the pull request, the agent is told to bring up what was left for later. That also happens when the next task starts in the same project.

The local server saves the choices and comments beside the summary. In an artifact they are saved in its database, and the agent takes them in. The latest of each counts.

## Add a drawing

When none of the drawings fits, add one. Put a file in `src/drawings/`. It is found by itself, and gets a place on the page that shows every drawing. Its default export has:

- `title`: what the drawing answers.
- `when`: the cases to use it in. If it must be used in some, start with "Always".
- `example`: data that draws it, made up and free of anybody's real project.
- `html(data)`: the drawing, in an element with the class `draw`, and also `card` unless it is made of pictures or of several cards. Text goes through `esc`, `by(detail)` lets a turn point at a detail, and `changed(detail.change)` gives what changed its circle.
- `css`: its styles, if it needs any.

A mistake in the data throws an error that names it.

## Add a command

Commands are one list in `src/cli.mjs`. Each has a line on how to use it. A new one also goes in `skills/living-summary/SKILL.md`, and a test fails until it does. Keep its answer to a few lines: what an agent reads costs.

## Tests

```bash
npm install
npm test
```

They need Node 22, ImageMagick 7, and a browser made from Chromium. Set `BROWSER` to its path if it is not found.
