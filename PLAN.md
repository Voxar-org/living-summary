# Plan: the demo page

Remove this file before the branch is merged.

## What was asked

- The demo page (the branch `gh-pages`) is a summary made with this tool, and at the same time the manual: each section is a feature, with short steps for how to use it.
- It looks like the actual project's summary, from the title on. Not a course, and not about a made-up app.
- No bike app in it. Its pictures are of the tool. Each picture is authored for the one thing it shows: a tiny summary, not a cut from a larger page.
- The first section is the prompt that started the tool.
- The turns are not in the order of the sections. Later turns light up earlier sections, and nothing new stands at the bottom. That is the living part.
- Only the last two turns are in "New since you looked".
- It is shown for a preview before anything goes to `main` or `gh-pages`. That yes has not been given, and neither has a yes to this plan.

## The page

Title: "The agent's wall of text became one page"

| Section | Picture: before, now | To try there |
|---|---|---|
| This prompt started it | Chat with a long answer, chat with the summary's picture | |
| A changed screen stands beside how it was | "Not tried" as an empty circle, then with an icon for the reason | Point, click, Shift, Alt, Ctrl. Then a small summary, live in the page |
| What has no screen is drawn | Drawings of the tool's own data, and of what it costs | Point at a change |
| Each turn lights up what it changed | The page opens with nothing marked, then with the newest change boxed and its line | Click a turn in the list |
| Issues wait for your choice | One issue with three buttons, then with "Explain more" and a comment box | Choose on the real issues at the end |
| Anything can be commented on | A table, then the same table with a comment and its answer | Press C, click something, write |
| Where it was tried | Table only. Safari and a real phone were not tried | |
| Two commands install it | The two commands | |

Turns, in time order: The prompt, Turns, Your decisions, Comments, Installation, Cost and tests, Live views, Shortcuts. "Live views" changes the second section. "Shortcuts" changes the second section and the comments.

At the end, all true of the tool:

- Question: should the tool get a browser of its own? See "Browser in the Dock".
- Open issue: the page cannot be seen as it was at an earlier turn.
- Fixed issue: visitors were told in red that nothing is saved.

Made up: the words of the prompt, and the dates of the turns.

## Where the code stands

Done, each in its own commit, with tests:

- The attachments `quote` (exact words) and `howto` (steps, some only for a mouse or only for touch).
- A pair or an app that is given again unchanged is not marked as changed.
- `living-summary site <new folder>`: a copy for any website, where the live apps run.
- `demo/manual.mjs`: the **first** version of the page. It was turned down: its title sounds like a course, and its pictures are of the bike app. Its mechanics and its test in `test/demo.test.mjs` can be kept.

In the last commit, unfinished:

- `demo/shoot.mjs`: a place can say the `height` where its picture ends, and gets `show()` to scroll to a section. A picture's cut counts from the top of the document, not of the window.
- `demo/pictures.mjs` and `demo/places/`: photograph the tool as it was just before a change, and as it is. The commits to compare with are in each file (`was`), and they are the right ones. The summary they photograph is still the one about bikes: replace it with a tiny authored one for each place. `bikes()` in `demo/kit.mjs` can go then.
- `demo/manual.draft.mjs`: the second version's text, never run. It differs from the plan: it has another title, its live view is the summary about bikes, its question is about the license (the tool has one, so that would be false), and the Dock is an issue instead of the question.

Then: `demo/kit.mjs` builds the bike app for every script. Only `demo/make.mjs` needs it. `demo/chat.html` still talks about bikes.

## Flaw found, not fixed

From 640 to 1000 px wide, "Fix next turn" and "Explain more" have 0 to 2 px beside their words. At 1100 and wider they have 9 to 11. In `src/issues.mjs`, the rule for `(min-width:640.02px) and (max-width:1000px)` sets `repeat(4,1fr)` where the others have `repeat(4,106px)`. Write the failing test first.

## Browser in the Dock

On a Mac an icon jumps in the Dock each time the tool starts a browser. Brave registers as a normal app for about 2 ms, also without a window, and hides right after. Two ways round it failed: a wrapper app that says it has no icon (macOS stops it, since the signature breaks), and a sandbox without access to the service that registers apps (the browser does not start). Not tried: one browser that is kept running and shared, so that the icon comes once, and a browser made to run without windows, such as `chrome-headless-shell`, which has to be downloaded. The owner decides.

## Publishing the demo page, after the yes

1. `node demo/manual.mjs <home>`, then `LIVING_SUMMARY_HOME=<home> bin/living-summary site <new folder> --comments --on <id>`.
2. Look at it at about 1400, 746 and 390 px, light and dark, with a mouse and with touch.
3. Commit the folder, with its `.nojekyll`, on top of `gh-pages` without switching branch: a `GIT_INDEX_FILE` of its own, `git --work-tree=<folder> add -A`, `git write-tree`, `git commit-tree <tree> -p origin/gh-pages`, and push that commit to `refs/heads/gh-pages`.
4. Wait until the page online is the same as the file, and try it there.

## Before every push

- This repository is public. Search the commits, the author lines and all files of the site for names of private projects, people, companies, home folders and e-mail addresses.
- Run all tests (`npm test`) in the background: it takes minutes. Use a `LIVING_SUMMARY_HOME` of your own for trials, never the real one.
- Work in a worktree when the checkout is the one that your sessions load the skill from. Otherwise a half-made change reaches all of them.
