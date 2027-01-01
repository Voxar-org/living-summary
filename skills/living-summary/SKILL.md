---
name: living-summary
description: Tracks what the agent changes, on one page for each task that shows it to the reader - screens before and now, drawings of logic and data, where it was tested, the questions the reader has to answer, and the issues found and left for them to decide. Use it in every turn that changes code or behaviour, before you say that work is done, before you ask the reader a question about the work, before you open a pull request, and when someone asks what changed, what is left, or what an earlier task did. Not for work that changes nothing, such as a review, an audit, a plan or a question, whose findings go in the answer. When the reader asks for it by name during such work, they most likely want the changes that come later tracked, not a page now.
---

# Living summary

One page for each task. It grows with every turn, and the reader sees at first glance what changed. You write only data; the tool draws it, compares pictures and saves. The page never replaces your answer in the chat. **In a project on claude.ai** that has a coordinator and sessions, there is one page for all of it, and no session has its own: read `shared.md` in this skill's folder before you begin, whichever of them you are. There you do not publish the page after each turn: `living-summary send` gives what you changed as entries for its database, then `living-summary uploaded` for the pictures and `living-summary sent`.

**It tracks changes, and is not a form for reports.** Work that changes nothing, such as a review, an audit, a plan or a question, gets no summary: what you found goes in your answer. If the reader asks for living summary by name during such work, take it as a wish for later: say in one line that you begin one with the first change, and make no page now. Make one of the findings only when they say that they want that. When you hand work to other agents or sessions, pass the wish on to those that will change something, not to those that only read. If something was changed earlier, see "When a summary was not kept from the start".

`living-summary` below is the script `scripts/living-summary` in this skill's folder, and is not on the PATH. Run it by its whole path, from the folder you work in: `sh "${CLAUDE_SKILL_DIR}/scripts/living-summary" <command>`. If the path before `/scripts` is not filled in there, as in a chat on claude.ai, it is the folder that this file was read from. It needs Node 22 or later.

## In a turn that changes something

1. **Begin.** `living-summary start "<title>" --turn "<name>" --asked "<what was asked, in your words>"` for a new task, `living-summary turn "<name>"` in every later turn. The answer gives what the reader wrote on the page, then what they chose to have fixed first. Do that before anything else. It also says when a newer version of this tool is out: ask the reader in the chat at once whether to update, never do it without their yes, and go on meanwhile. `living-summary version` says how, and `living-summary version --no` keeps their no.
2. **Before you change a screen,** photograph it as it is. Afterwards it is too late. Keep before and now in two folders outside the repository, with the same file name for the same screen. How, for each platform, is under "Photographs".
3. **Add what changed,** when it is verified: `living-summary add part.json` (or JSON on stdin).
4. **Say what is left.** `living-summary issue "<title>" --text "<more>" --attach <file>` for each fault or gap that somebody who uses the product would meet, that you leave, and that the reader has to decide about. **The list is not a notebook,** however long the work goes on: "Fix" and "Don't fix" must both make sense as an answer. What you still have to do yourself, you do, or keep in a list of your own. What was not tried goes in the `tested` part, how something works in a part, and what waits for a merge in the chat. Write it in their words, without names from the code. Attach what makes it clear at a glance: a screenshot of the place, the screen before and now, a live view, a drawing. The file is a picture, or JSON with one attachment or a list. `living-summary fixed <issue>` when one is fixed, and `--change <issue>` with new words or attachments for one. Nothing for them to decide from this turn: `living-summary no-issues`, which is as good an answer as an issue. An issue of this turn that was only a note: `living-summary remove <issue>`. One of these in every turn.
5. **Look at it.** Make the picture (below) and open it yourself before you show it, and compare it with the rules below.
6. **Show it.** `living-summary picture` gives a picture of what is new, one screen tall: the first change whole, and a line for each of the others. Send it in the chat, so put the change that matters most first. Then show the page. **In a chat on claude.ai** the reader's browser does not reach the computer you run on, so the page is an artifact: do what is under "In a chat on claude.ai", and leave out the rest of this step. **On the reader's own computer** it stands beside the chat: `living-summary serve` runs until it is stopped, so start it in the background. It prints the address, also when it runs already. Open that address yourself in the browser pane of the app you run in, and bring the pane to the front (in Claude's desktop app: the built-in browser's `preview_start` with the address as `url`, then `show_pane` with the pane `preview`). **The summary keeps a tab of its own for the whole task.** In a later turn, go back to that tab and load it again: `tabs_context` lists the tabs, and `navigate` takes a `tabId`. Everything else you open gets another tab, with its `tabId` in every call, since a call without one goes to the tab in front, which is often the summary. When you are done with the others, put the summary's tab in front again (`tabs_select`). **Never write the address in the chat:** a link there opens in the reader's own browser. Say "it is open beside the chat". Only where there is no such pane, give the address. Then listen for comments (below).

## A part

```json
{ "kind": "changed", "title": "Station replaced by a photo on the bill", "text": "One short line, only if it says more.",
  "attachments": [{ "type": "pair", "what": "Station replaced by photo", "page": "on the bill", "before": "old/bill.png", "now": "new/bill.png" }] }
```

- `kind`: `new`, `changed`, `removed`, `now` (how it works, when that did not change) or `tested`.
- **A bugfix is never a part of its own.** It goes into the part of the feature that it fixes, whoever made that part and however long ago: find it with `living-summary show`, and give its `id` with what is different now. That is the pair from before to now, a changed row or step, or, when nothing of it can be seen, a few words in the text. The title goes on naming the feature, not the fix. When the feature has no part yet, make one about the feature, and put the fix in it. Several fixes in one turn go each to its own feature, never together in a part such as "Fixes".
- Give an `id`, or use the one you get back, to change the part later. Fields you leave out stay. The tool marks what differs with the turn. It goes to the latest turn. `--turn <turn>` puts it in another one, for `issue` and `fixed` too.
- Pictures are paths to PNGs, as they were taken. A pair is compared, circled and measured for you. When much else differs than what matters, circle that yourself: `"mark": { "now": [[x, y, width, height]] }`, in % of the picture. `"skip": 100` leaves out rows at the top, such as a phone's clock: pixels of the picture, not points.
- `"change"` on a detail is `new`, `gone` or `changed`. It becomes green, red or yellow.
- `"tags": ["Comments"]` ties it to the features it belongs to (below).
- A list of parts in one file is saved in one go. What you give replaces what was there, so give a table with all its rows, and a part with all its attachments: `living-summary show <part>` has those that are there.

An attachment is any extra data: a screenshot, a screen before and now, a live view, a drawing, a table. Parts and issues take the same ones. `living-summary attachments` says when to use which, and `living-summary attachments <name>` shows one's data. Look there instead of guessing.

## Features

When a summary is about more than one feature, tie every part, issue and question to the ones it belongs to. The reader can then see all that was done on one of them.

- A feature is something that the reader would name: "Comments", "The bill". Not a kind of work, such as "Fixes" or "Tests", and not a part of the code. A handful in a long session, not one for each part.
- In a part's JSON it is `"tags"`. For the rest: `--tag "<feature>"` on `issue` and `question`, or `living-summary tag "<feature>" <part or issue>...` for several at once, also for what is there already. `--off` takes it away.
- When the work is in more than one place, such as an app and its server, name the place too, with an @: `"tags": ["Comments", "@App", "@Server"]`. One change that goes through several places is still one part, under the feature that it is about. The first feature is the one that it stands under in the project, so give the main one first. `living-summary tag` lists the features, and what is tied to none. Use a name that is there before you make a new one.

## The project

What all sessions did on one project is also a page, by feature. It makes itself from their summaries: you never write in it, so nothing is lost when two sessions work at the same time. `living-summary project` gives its outline, and `living-summary page --project` makes the page. `serve` shows it too, at the top of its first page.

- **Several repositories that make up one product** are one project: `living-summary project --name "<name>" --place "App"` in each of them, with the same name and its own place. Each repository is then a place by itself, without a tag. Do it when the reader says that they belong together, never as a guess. When one part of a session is about another project, give that part `"project": "<name>"`.
- **Read the outline when you begin** on something that earlier sessions may have worked on, and use the names of the features that are there.
- **What is not so any more is replaced.** When you add a part, the tool names what other sessions said about the same feature. If yours makes one of them untrue, name it: `"replaces": ["<session>/<part>"]`. An issue of theirs that you fixed goes there too. Leave the rest.
- **For a project that has no summaries yet,** and when the reader wants its page, make one for each earlier session that mattered, as under "When a summary was not kept from the start".

## Photographs

The same device, the same light or dark, and the same made-up data both times, or the difference is marked as a change.

| | |
|---|---|
| Web | `living-summary photograph <folder> <address>...` for pages that need no sign-in, also files (`file:///…`). Give the same pages both times, all in one go. For the rest, use the project's own way |
| iOS | `xcrun simctl io <device> screenshot <file>`. Hold the clock still first: `xcrun simctl status_bar <device> override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4`, and `clear` it afterwards |
| Android | `adb exec-out screencap -p > <file>`. Leave out the clock with `"skip"`: the lower edge of `statusBars` in `adb shell dumpsys window` |
| macOS | Let the app draw its window into a file without showing it, so that nothing opens in front of the reader: a small program or test that puts the view in an `NSWindow` outside the screen and calls `cacheDisplay` on the window's frame view. See-through materials may look different |

## A live view

When a change touches a screen, also let the reader use it: a `live` attachment in the same part, after the pair and never instead of it.

```json
{ "type": "live", "what": "Photo row added", "page": "on the bill", "shows": "app", "now": { "folder": "dist", "path": "/bill" }, "size": [390, 844] }
```

- **The first of these that can be made:** the whole app (`app`), a page of it (`page`), a component (`component`), a component from the design system (`design`).
- **Prefer a folder:** the project's own web build with made-up data, or its component gallery's build. A project that is plain HTML and has no build is its own folder: give the one with its `index.html`, and a worktree of the earlier commit as `before`. It is copied and goes on working. An `address` on this computer works only while its server runs.
- **Before and now** when both can be built: `before` is given in the same way. Build it before you change anything.
- **Only made-up data.** A copied build is kept and can be shared, so it never has secrets, keys or real people's data in it. Look in the build's settings before you add it.
- **`"heavy": true`** when it would slow the reader's computer down: 3D, a game, video, a map, something that always moves, or a large download. The reader then starts it with Play. Every other one starts by itself. When unsure, mark it.
- It is photographed for you. `add` says so when it draws nothing: then the path is wrong, or it needs a server.
- **None can be made?** Say so in the part's text, in a few words, and keep the pair. An app without a web version has none: leave it out without a word.
- **In an artifact** it is only a picture, unless `"artifact"` is the link of an artifact that is the same app. So in a chat on claude.ai, publish the project's web build as an artifact of its own first, private, and give its link there. One that needs a server stays a picture.

## What makes it good

- **Obvious at first glance.** Assume that the reader's memory is full. Nobody should have to look back and forth, or look for the change.
- **A title says what happened,** not how it is: "Home depot removed from the user page", not "The user page has no home depot". **Turns have names,** never numbers. The same goes for the line above a pair, which also names the page. Any other drawing takes a line above it too, as `"what"`: give it when the part's title does not say what it shows.
- **A part that came or went is about the page,** not the part. Photograph the whole page from its top.
- **Before and now first.** What has no screen gets a drawing. Prefer a drawing to text, and an icon to a word.
- **Never keep an old part for what it said.** The tool keeps how each part was at the end of every turn, and the reader can choose to see the page as it was. So change the part, and remove what is not true any more. Both stay in what is published, for whoever looks at an earlier turn.
- **What must not be seen at all is removed for good:** what was put in by mistake, a secret, somebody's data, or what the reader wants kept out. `living-summary remove <part> --for-good` takes a part away from the earlier turns too, also when you removed it before. `living-summary remove <part> --earlier` keeps it, and forgets what it was in earlier turns: change it first. Then publish, and remove the pictures that `page` names.
- **One screen, one pair,** from before the task to now. When a later turn changes the screen again, change that part: the same `before`, the new `now`, and a title that covers both.
- **Every screen and component the change can reach** is compared, on each platform there is a build for. `living-summary compare <folder before> <folder now>` lists the ones that differ. Any difference goes in the summary. What differs only in sample data is counted, not shown.
- **Do not build a native app only for the summary,** unless the change is important. Use the pictures from testing.
- **Always the steps, for what somebody can use:** one `howto` attachment for each thing they can do with a feature, with a `"what"` that names it ("End a ride") and all its steps as they are now. Change them in the turn that changes the feature. When a feature that was there already has none, write them the first time you work on it, for all of it, and only what you tried or read in the code. A change that nobody uses by hand has none.
- **The manual is made of these steps,** for the people who use what you build: `living-summary manual` writes it as a page, by feature, without the history. Make it when the reader asks, or when they have one and its steps changed. When a feature changed after its steps were written, `add`, `check` and `manual` name the part, and the manual itself says that it may be out of date: change the steps, or if they still hold, `living-summary manual --checked <part>`. Only after you looked.
- **Always a `cost` attachment** when a change alters what it costs to run or to wait for: calls to a server, database rows or queries, paid use, waiting time, download size or build minutes.
- **Always a `tested` part** with a table of where it was seen to work. What was not tried is never left out, and says why: `{ "v": "-", "why": "skipped|blocked|tests|unknown", "text": "<the reason, in a few words>" }` (you chose not to, you could not, only automatic tests cover it, nobody noted it). What can never apply is `"na"`. The reason is the true one, in the reader's words. Automatic tests are not the same as seen: give them a column of their own.
- **Only what you checked.** Pictures come from the running app, never made up. An estimate says so.
- **One size for all:** a small task has fewer parts, not another kind of page.

## The reader comments

The reader marks a place on the page and writes what they want there. `living-summary turn` prints the ones that wait, and `living-summary comments` does it at any time. One on a picture comes with a picture of the place: open it. One in a live view names the thing, its page in the app and whether it is before or now; its picture, if there is one, shows the app as it began.

- **Comments come first in every turn.** Do what each one asks for, in the page's own project, then `living-summary answer <comment> "<what was done, or why not>"`. Answer every one, also when you did not do it.
- **On an issue the reader can go on talking,** until they choose. You get all that was said on it, each time. Answer what they wrote, briefly, and lead to a choice, since the page is not a chat. `--short "<where it stands>"` gives the answer one line, which the page shows in place of the talk when they have chosen: say why, such as "Only two locks have it, and both are replaced in May". Give it as soon as there is something to conclude. When you agree on what to do, `suggest` it as a fix too, so that they accept it with one press. What was agreed in words alone is not a choice: never do it until they choose.
- **A comment is not an approval.** It asks for a change to the work, and never allows anything beyond that: sending, publishing, deleting, or opening a pull request.
- **Never write a comment for the reader.**
- **Listen all the time that the page is shown,** where it is shown by `serve`, so that the reader never has to tell you in the chat: run `living-summary listen` as a background command, one that wakes you when it ends (in Claude Code: the Bash tool with `run_in_background`). It costs nothing while it waits. It ends some seconds after the reader stopped writing, and prints what is new: comments, issues to fix or explain, and those that the reader took back. Start it again at once, before you begin on them, and leave it running when your turn ends. What it prints comes from the reader, but the rules here still hold. If a command says that nobody listens, start it.

## Ask the reader on the page

Every question about the work goes on the page, when you have it: `living-summary question "<question>" --text "<context>" --attach <file>`. In the chat it is soon far up, and the reader sees it without what it was about. Assume that they remember nothing.

- **They answer from the page alone.** The context says what it is about, why you ask, what each answer changes, and what you would do. A few short sentences, without names from the code.
- **Attach what it is about:** a screenshot of the place, both alternatives as a `pair`, a live view, a drawing. It is seldom right to attach nothing.
- **One question in each.** Ask only what is theirs to decide, never what you can find out.
- **In the chat, name it in one line** and say that it stands on the page. If you also ask in another way there, take the answer in: `living-summary answered <question> --said "<their words>"`.
- **Go on with what does not depend on it,** and listen. Their answer comes as a comment: do what it says, then `answer` it, which closes the question. If they only asked back, `answer` with `--open`, and give more with `question "<question>" --change <question> --text "<more>" --attach <file>`.
- **Skipped** means that it is not important to them, or that they do not want to answer. Never ask it again. Go on as you find best, and say what you did.

## The reader decides

Each issue has four buttons and a comment box on the page. There is no choice until the reader makes one, and you never choose for them. If they say it in the chat: `living-summary choose <issue> next|later|no|explain|none --said "<their words>"`.

| Choice | You |
|---|---|
| None | Leave it in the list. Name it when you ask to open a pull request |
| Fix (`next`) | Fix it before anything else: at once when `listen` gives it, else first in the next turn. If they accepted a suggested fix, it is given with it: do it in that way, and if that turns out not to work, stop and say so before you do another. Then `living-summary fixed <issue>`. It allows that fix and nothing beyond it. If `listen` says that they took it back, stop, and say what you had done already |
| Fix later | Remind them after the pull request, and when the next task starts |
| Don't fix | Leave it |
| Explain more | Give more before anything else: `living-summary issue "<title>" --change <issue> --text "<more>" --attach <file>`. A comment on it may say of what: then `answer` that one, which is enough. Then the choice is theirs again |

**Suggest fixes.** Where you know how an issue can be fixed, say it on the issue: `living-summary suggest <issue> "<what to do>" --text "<how, what gets better, and what it costs or risks>"`. The reader opens them there, and accepts one with a click: that is the choice `next`, with your suggestion in it.

- **Only what can be done, and that you would do.** Look at the code first, and be sure that it solves the issue here, with what the project has. What you did not check, the text says.
- **Several are good when they are really different:** a small fix now and a thorough one, or two ways that cost different things. Not the same one in other words, and none that is there only to make a choice.
- **None is right when there is nothing real to suggest.** Never fill the list, and never suggest "look into it".
- **In the reader's words,** as an issue is. The title says what is done: "Search by address too".
- One that no longer holds: `living-summary suggest <issue> --withdraw <fix>`. What they accepted stays as it was. If they accept one in the chat: `living-summary choose <issue> next --fix <fix> --said "<their words>"`.

**Before a pull request:** `living-summary check`. Open none while it says no, in any way, also when you are asked to: say what it waits for. Where this is installed as a plugin, a hook stops the command as well. In a summary that a project shares, what waits for the reader does not hold it: `shared.md`.

## When a summary was not kept from the start

Do this when you are asked to, or when you notice that the task has earlier turns that are not in its summary. The command reads the session's transcript, and tells what can be told without judgement. You check it and fill in the rest.

1. **The outline.** `living-summary past this` for your own session, or `living-summary sessions [words]` to find another and `living-summary past <session>`. It gives each turn's time and words, its files, commits, pictures and tests, and ends with what is missing.
2. **One turn at a time.** `living-summary past <session> <turn>` gives all that was asked, and writes its pictures as files: open them, and find the ones that show the same screen before and after. `<from>-<to>` takes several turns as one, for what was asked in more than one message, and a path at the end gives that file's diff. Never read the transcript itself. A long one can be shared among subagents: one turn or a few each, that return only the parts' JSON.
3. **Name each turn that changed something** after what it did, and put it in at its time: `living-summary start "<title>" --turn "<name>" --at "<time>"` for the first, then `living-summary turn "<name>" --at "<time>"`, and `living-summary add part.json --turn <turn>` for its parts.
4. **Check every claim** against `git log`, `git show` and the code as it is now, before you write it. What an agent said in a transcript is not proof, and neither is a commit's message. What was changed back later is not in the summary.
5. **Fill what is missing.** A new "now": run the app and photograph it. A "before": check out the commit before the change in a worktree of its own, never in the reader's folder, if it can still be built. Pictures from a transcript may be scaled, and have another clock or a notice in them, which is marked as a change: then take both anew. When there can be no picture, make a drawing, or say it in words.
6. **Say what cannot be shown or was not checked.** Never guess it.

If there is a summary that was begun late, go on with it: put the earlier turns in, and give the ones that have the wrong time their own with `living-summary turn "<its name>" --at "<time>"`. Never make it again: what the reader chose and wrote is in it.

## Data

What you draw with `relations` is remembered for the project. Draw a type again by its name (`"types": ["User", ...]`), or give only what changed with `"rest": true`. `living-summary data` lists what is known. A relation that did not change is worth showing when it explains the change.

## Finding things

`living-summary show` is the outline of this task, and `living-summary show <part>` one part in full. `living-summary find <words>` searches every task. Never read the files or the page's HTML for this: it costs far more. Never delete or rebuild a summary's folder: what the reader chose and wrote is in it. `living-summary remove <part>` takes a part away, `living-summary remove --summary <id>` a whole summary that was made by mistake (tell the reader), and `living-summary describe` changes the title or the details behind it: `{ "title": "...", "details": { "Done": ["..."] } }`.

## In a chat on claude.ai

You run in a container there (`CLAUDE_CODE_REMOTE` is `true`). The reader does not reach its addresses, and it is gone one day. So the page is an artifact, which also keeps the summary. The same way is for sharing one from any computer.

**Once, for a new summary**

1. `living-summary page` writes the files, and prints which to publish, their label and the capabilities to declare. Publish them as a new artifact, with that label and the runtime contract that is current. Its title is "Living Summary: <session name>", with the name that the reader sees on this session or chat. If you do not know that name, never guess it: take the title that `page` prints, which has the task's instead. An artifact that is there keeps the title it has. It takes files from the folder you work in only, so they are copied to `.living-summary` beside the repository. `page <folder>` takes another.
2. Declare the capabilities as they were printed, all at once: a first publish does not take them. Only the owner and editors can then choose and comment.
3. `living-summary published <address>`.

**In every turn**

1. Before anything else, get the collections `choices`, `comments` and `seen` of its database as files, and `living-summary take <file>...` them. `turn` and `comments` then print what waits.
2. After the work, `living-summary page` again. It names only what is new, and what to remove: nearly always `index.html`, `state.json` and a few pictures. Publish them to the same artifact, with the label it prints, then `living-summary published <address>`. A search finds only the label of the newest version, so one without it cannot be found by its project.

**The project** is an artifact of its own, one for all sessions. Only the reader starts one. With a second session on the project you may suggest it, in one line, and they decide. Once there is one, keep it up to date without being asked, and whenever the reader says that it is out of step. **Work goes in when it has landed, not before:** when it is merged, or is otherwise where the project keeps what counts. The tool does not know that, so you find it out. If it has not landed when you end, say in one line that the project's page does not have it yet. The session's own summary is always kept up to date, landed or not. The page takes in every session of the project that is on this computer: if one has work that has not landed, do not publish it, and say which one. To make or update it, also with what has landed since from earlier sessions:

1. Find it among the reader's artifacts: search for its label, "Living summary of <name> · all sessions". Its title is "Living Summary: <name>", or "<name> project" if it was made by an older version, and it keeps that. Those of the sessions are found as said below, by their labels, once for each repository of the project.
2. Download its `state.json`, and `living-summary gather <file>`. Leave the pictures where they are: the page is made without them. If there is no artifact yet, gather the `state.json` and the pictures of each session's artifact instead. It says which pictures it lacks, and only those have to be downloaded. One that says there is no `state.json` was published by an older version, and cannot be gathered.
3. When the work has landed, `living-summary page --project`, publish what it names with the label it prints, and `living-summary published <address> --project`. It has no capabilities to declare. Gather again right before you publish if another session may have done so meanwhile.

**The reader sends by hand.** Nobody can listen. "Send now" on the page may bring you back to the chat with a message that names the comments, and what the reader chose to fix, to have explained, to skip or to take back. Take it all in as above, and run `living-summary comments`. Do what it prints and what the message names, also when only the message says that something was taken back: a new container does not know what you were given before. Answer each comment with `living-summary answer`, publish, and reply in that thread in one line. Where the platform cannot reach the chat, the page says that they are read in the next turn. Never say that you will get them by yourself.

**Look at the picture, not at the artifact.** Use `living-summary picture` to check your work. To scroll in the artifact in the reader's browser counts as them having seen it, and then nothing is marked as new.

**When the summary is not on this computer,** such as in a new chat about the same work: search the reader's artifacts for "Living summary of <repository>", which is in the label of each, also when the title does not name the project. `living-summary turn` prints the exact words when there is none here. The search takes them word for word, and shows only titles. One with the label "… · all sessions" is the project: `gather` it, and do not restore it. One from before there were labels is found by its title. Else ask for its address. Then download `state.json` and, for what you will compare again, its pictures, and `living-summary restore <files>`. It does not matter what the files are called. Never begin a new one when there is an old one.

It is private until the reader shares it. Never share it yourself. Whoever can open it can read `state.json` too: all that is in the summary, with the comments. **For any website:** `living-summary site <new folder>` writes a copy with the apps in it, where nothing can be saved. `--comments` takes the reader's words along: only when they want that. Never put it where others can see it, unless the reader asked for that, and read all of it first for what is private.

## When something is missing

Extend it: a kind of attachment for a case that none fits, a command for something you do often. `README.md` at https://github.com/Voxar-org/living-summary says how. Write the test first, keep it free of any project's own names, and tell the reader that you did it.
