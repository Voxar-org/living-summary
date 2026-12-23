# Plan: the demo page

Remove this file before the branch is merged.

## What was asked

- The demo page (the branch `gh-pages`) is a summary made with this tool, and at the same time the manual: each section is a feature, with short steps for how to use it.
- It looks as if it is the actual summary of how this project was made, but simplified and focused on presenting the features. Not a course, and not about a made-up app.
- Its text, and that of the steps, is what the agent would say to the original developer: what changed, and what it does for them. "I" is the agent, and "you" the one who asked.
- No bike app in it. Its pictures are of the tool. Each picture is authored for the one thing it shows: a tiny summary, not a cut from a larger page.
- The first section is the prompt that started the tool.
- The turns are not in the order of the sections. Later turns light up earlier sections, and nothing new stands at the bottom. That is the living part.
- Only the last two turns are in "New since you looked".
- It is shown for a preview before anything goes to `main` or `gh-pages`. The plan was answered with "Continue developing", and the yes to publish has not been given.

## The page

Title: "The agent's wall of text became one page"

| Section | Pictures and drawings | Changed again by the turns |
|---|---|---|
| This prompt started it | Chat with a long answer, chat with the summary's picture | |
| A changed screen stands beside how it was, and can be used | "Not tried" as an empty circle, then with an icon for the reason. A small summary, live | Ways to compare, Shift, Alt and the app |
| What has no screen is drawn | What a summary is made of. What the picture in the chat costs in height | Your decisions, Comments, Shift, Alt and the app, Suggested fixes |
| Each turn lights up what it changed, and you can go back to it | The page as it opens, without and with a box around what is new | Looking back |
| Issues wait for your choice, and you can ask before you make it | An issue with three buttons, then with suggested fixes and answers. When a pull request may be opened | Comments come by themselves, Suggested fixes, Answers on issues |
| Anything on the page can be commented on | A table, then with a comment and its answer. How a comment reaches the agent | Comments come by themselves, Answers on issues |
| It works in claude.ai and in Claude Code | Your computer beside claude.ai | claude.ai |
| I say where it was tried, and where it was not | The table | Shift, Alt and the app, claude.ai, Suggested fixes, Answers on issues |

At the end, all true of the tool:

- Question: should one browser be kept running? See "Browser in the Dock".
- Open issue, with two suggested fixes and an answer: a summary cannot replace an older copy of itself.
- Fixed issue: the page could not be seen as it was after an earlier turn.

Told in short, and not word for word: the prompt, and what the reader wrote in the two comments. The turns have the times that the work had, and are fewer than they were.

Left out: the project's own page, until the owner has tried it.

## Keep true

- The table of what was tried. It says "Not tried" for what has only been tested automatically or with a stand-in for claude.ai.
- "Height of the picture in the chat", 3,846 and 935 px, was measured on 23 December 2026 with the summary about the bikes, at 760 px wide: the version before 0b8f3af, and this one.
- The open issue, when `restore` can take a newer copy.

## Browser in the Dock

On a Mac an icon jumps in the Dock each time the tool starts a browser. Brave registers as a normal app for about 2 ms, also without a window, and hides right after. Two ways round it failed: a wrapper app that says it has no icon (macOS stops it, since the signature breaks), and a sandbox without access to the service that registers apps (the browser does not start). Not tried: one browser that is kept running and shared, so that the icon comes once, and a browser made to run without windows, such as `chrome-headless-shell`, which has to be downloaded. The owner decides.

## Publishing the demo page, after the yes

1. `node demo/manual.mjs <home>`, then `LIVING_SUMMARY_HOME=<home> sh skills/living-summary/scripts/living-summary site <new folder> --comments --on the-agents-wall-of-text-became-one-page`.
2. Look at it at about 1400, 746 and 390 px, light and dark, with a mouse and with touch.
3. Commit the folder, with its `.nojekyll`, on top of `gh-pages` without switching branch: a `GIT_INDEX_FILE` of its own, `git --work-tree=<folder> add -A`, `git write-tree`, `git commit-tree <tree> -p origin/gh-pages`, and push that commit to `refs/heads/gh-pages`.
4. Wait until the page online is the same as the file, and try it there.

When the tool's look has changed, take its pictures again first: `node demo/pictures.mjs <new folder>`, and put them in `demo/pictures`.

## Before every push

- This repository is public. Search the commits, the author lines and all files of the site for names of private projects, people, companies, home folders and e-mail addresses.
- Run all tests (`npm test`) in the background: it takes minutes. Use a `LIVING_SUMMARY_HOME` of your own for trials, never the real one.
- Work in a worktree when the checkout is the one that your sessions load the skill from. Otherwise a half-made change reaches all of them.
