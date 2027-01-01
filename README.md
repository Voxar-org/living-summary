# Living summary

One page for each task that shows what a coding agent changed: screens before and now, and drawings of the logic. It grows with every turn, and marks what each turn changed.

**[Learn it by using it](https://voxar-org.github.io/living-summary/)**: a manual that is itself a summary. Each section is a feature, says how to use it, and can be tried there. It is a copy on a plain website, so comments and choices are not saved.

## Install

It is a plugin for Claude Code, and this repository is also its marketplace. Give the folder it is cloned to, or its address:

```bash
claude plugin marketplace add <folder or address>
```

```bash
claude plugin install living-summary@living-summary
```

It needs Node 22 or later. Pictures need ImageMagick, version 7 or 6, and the picture for the chat needs a browser made from Chromium. Nothing else is installed.

In claude.ai it takes a paid plan. Open [Customize > Plugins](https://claude.ai/customize/plugins), choose Add, then Add marketplace, and give `Voxar-org/living-summary`. Then add the plugin "living-summary" from it. It is then on the account, so Claude Code gets it too where it is signed in to the same one. See "In a chat on claude.ai" below.

Anthropic's documentation says that a chat gets only the skill's own folder, and no hooks. On 23 December 2026 more was seen: a chat had the plugin where Claude Code keeps the ones from the account, and in a session of a project on claude.ai, with the plugin at the same place, the hook stopped a pull request. It was not tried in a chat outside a project. Do not count on the hook there: the skill also tells the agent to run `check` first.

claude.ai installs no plugin that has a folder `bin` at its top. For that, and for chats that get only the skill's folder, all of the tool is in `skills/living-summary`, and the command is not on the PATH: the skill tells the agent where it is.

### New versions

A plugin that was added from this repository with `claude plugin marketplace add` does not update by itself, unless auto-update is turned on for its marketplace in `/plugin`. So the tool looks at the beginning of every turn whether a newer version is out, and the agent then asks you whether to update. Nothing is updated without your yes. A no counts for that version on that computer, and the next one is asked about again. To update by hand, both of these are needed, since the second one alone finds nothing new:

```bash
claude plugin marketplace update living-summary
```

```bash
claude plugin update living-summary@living-summary
```

Then type `/reload-plugins`, or begin a new session. A plugin that came with the claude.ai account is updated there, and a new session gets it.

To look, the tool gets the file `.claude-plugin/plugin.json` of this repository from raw.githubusercontent.com. It sends nothing about you or your work. It waits 2 seconds at most, and says nothing in a turn when it gets no answer, such as behind a proxy that Node does not use by itself. `LIVING_SUMMARY_NEWEST=off` turns it off, and so does Claude Code's `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC`. Versions before 0.11.0 do not look, so they have to be updated by hand once.

### What is in it

The plugin brings three things: the skill, which tells the agent when and how; the command `living-summary`, which does the work; and a hook, which stops a pull request while its summary waits for something. A branch without a summary is never stopped.

## Where things are kept

In `~/.living-summary`, a folder for each task, outside every repository, so nothing of it is committed by mistake. `LIVING_SUMMARY_HOME` names another place. A summary belongs to its repository and branch, in all worktrees of it. Outside every repository it belongs to its folder, and else to the chat that worked on it last, since an agent's folder may change under it. What is drawn of a project's data is remembered there too, for the next drawing. A summary made by mistake is moved to the folder `removed` there, never deleted, and never one that the reader has chosen or written in.

## Rules the page follows

- Everything is clear at first glance. Nobody has to keep one thing in mind while looking for another: a change is marked where it is, with what it was beside what it is. An icon is used where one says it: a green tick, a red cross, a half circle for partly, a dashed ring for not tried, with why in it. A word is added only where it says more.
- Turns have names and colours, never numbers. Their list floats and never takes width from the page: names in the margin where there is room, else a pill of dots that unfolds over the page. What a turn changed gets one box in its colour, around the whole section or drawing, and one line, which stops at its border: inside it, the colours of the changes say what is different.
- Turns stand in the order they happened, also one that is written down long after, and show their date when they are pointed at. New to the reader is what came to the page after they looked, whenever it happened: they have not read it.
- Every attachment is one card, directly on the page. A card never lies in another card, and nothing is framed twice.
- Nothing on the page moves or resizes when something is pressed, pointed at or chosen. Only what is folded opens under what was pressed, and what was said about an issue folds when it is decided. What has to move, glides, and stands still for whoever asked their computer for less motion.
- How to compare before and now (side by side, with the difference, through a hole in the new picture that shows the old one, or with a slider) is one setting for the whole page, and it is remembered. For one look in another way, a key is held over a picture, also over one that is open: Shift looks through it to the other one, Alt divides it at the pointer, with before to the left, and Ctrl shows the difference. In the difference picture the first two show the old one. When the key is let go, all is as it was.
- A part that came or went is about the page, not the part. A pair of pictures shows the page from its top, never a cut-out.
- A title and the line above a pair say what happened, never only how it is, which would leave the reader to work out the change: "Home depot removed from the user page", not "The user page has no home depot".
- What changed has the same three colours wherever it is marked: green is new, red is gone, and yellow is the same thing, different. In the difference between two pictures, what is different keeps its own colours instead, since they may be what changed. A change says which it is (`new`, `gone` or `changed`), in words too, and nothing else is a change.
- What changed gets a circle when what shows it is pointed at, and always on touch. Around nearly everything there is no circle, since it would point at nothing.
- What more there is to read opens when it is pointed at. On touch and with the keyboard it is pressed.
- A picture has the same size however it is compared, so nothing is left empty beside it.
- In the difference picture, what is gone is drawn where it was. What only moved is not marked.
- A picture opens at its own size, never larger, with room around it to press to close it.
- The number in a row stays the same at every width. There is one other layout, for phones.
- A part says what kind it is: new feature, changed, removed, how it works now, tested.
- A bugfix goes into the part of the feature that it fixes, and gets none of its own. The tool cannot tell a fix from another change, so it asks the agent each time a new "changed" part is added beside others about the same feature.
- What is left undone is an issue in the list at the end, never a part or only a line of text. What is attached to it always shows under it, on the same card. How many are left to decide is always in sight.
- What was not tried is marked as such and says why: it was skipped, it could not be tried, only automatic tests cover it, or there is no record. Each has its own icon, with the reason in a few words under it. What does not apply is a grey line. A table without a reason is not saved. A cost says whether it was counted, measured or estimated.
- Everything works with a mouse, a Magic Mouse, a trackpad, touch and the keyboard.

## Comments

"Comment", or the key C, turns on marking. What is pointed at is outlined, a click marks all of what the outline is around, and dragging draws a box from anywhere on the page: on a picture, also one that is open and zoomed in, in any other attachment around the things that are meant, or over a title, a text or an issue, which is then marked as a whole. Those things are what is marked, so the mark fits them in every width. With a finger a box is drawn on pictures only, since a drag elsewhere scrolls. With the keyboard, the arrows go from one thing to the next and Enter marks it. Escape, or the button again, ends it. While it is on, a click on the page only marks.

A comment stays as a speech bubble where it was made, and shows its text, and the answer, when it is pointed at. One that waits is orange with lines in it. One that is answered is white with a tick. The reader can change it or take it back until it is answered. If they changed it while the agent answered, it waits again.

A place on a picture belongs to that picture. When the picture is replaced, or what was marked is gone, the comment is shown at the title of its part, else at the top of the page, and says where it was.

A live view is marked in the same way, and nothing in the app is pressed by it. In a copied app the thing that is pointed at is outlined, and the comment keeps its name and its page. So the mark goes along when the app scrolls, and is found again when the app starts over or a later build has it. While it is out of sight, or the app is on another page, the mark waits at the corner of the app and says where it belongs. In an app at an address or in an artifact only the place in the window is known.

An agent reads the comments first in every turn. It can also listen in the background: it holds a connection to the local server, so the page knows whether one listens at that moment. What the reader writes then reaches it by itself, together, when nothing more was written for ten seconds. "Send now" does not wait, and nor does Cmd+Enter or Ctrl+Enter where a comment is written: it saves the comment, sends all that is new, and leaves the box. Enter alone only saves. While something is being written the rest is held, for two minutes at most. An issue that the reader wants fixed or explained reaches it in the same way, and so does a question that they skip. If they take back a fix or an explanation that the agent was already given, it is told that too. No other choice wakes it. The agent is given only what is new to it, and the names of what it has not answered. Without one that listens, the page says that comments are saved and read in the next turn, and the commands that an agent runs in a turn remind it to listen.

The reader's comments and the agent's answers are kept in separate files, so neither can overwrite the other.

Each issue also has a box of its own to write in, without marking anything. A comment written there stands in the box until it is answered. One that is made on the issue with "Comment" is a comment of its own. When the agent has answered, the comment and the answer stand over the box, and the reader can reply there. While they decide, the last comment and its answer show, right under the buttons, and the earlier ones open with a press. When they have chosen, all of it is one line: the choice, and why, in the words that the agent gave with `--short`, or else the beginning of its last answer. It is there to come to a choice, not to chat: one comment waits at a time, and it can be changed until it is answered. The agent is given all that was said about the issue with each new comment, and with an issue to fix or explain. Nothing more is saved for it than the comments and answers, so those of older summaries show in the same way.

Where the issue has attachments, a button in the box lets the reader mark a part of them for that comment.

## What the page remembers

The turns that are new to the reader are picked when the page opens. What they pick themselves counts more, until a turn has come. The line of a picked turn goes on to the top or bottom of the screen when it has more out of sight there.

The browser keeps for each summary how the reader compares, what they picked, where they were, what they had begun to write, and their last choice for each issue. A reload puts it all back. When a turn has come the page opens at its top.

What the agent must know is saved with the summary, never only in the browser. A choice that cannot reach the server is shown as not saved yet and sent again until it is. If the file with the choices is gone, the page gives the reader's own choices back to it. A page that has no place to save (opened as a file, on a plain website, or in an artifact without a database) is a copy to look at: choices and comments can be tried there, stay until it is closed, and the page says so when they are.

## One feature, and a range of turns

The feature is chosen at the top of the page, beside how to compare, and the range on the list of turns. What is chosen is dark, so that nobody takes a part of the page for all of it, or an earlier page for how it is now. The section that is looked at stays where it is on the screen.

**One feature.** Parts, issues and questions are tied to the features they belong to, by the agent. With one chosen, only what belongs to it is shown, with the turns that changed it. How much waits for the reader is still counted for the whole page, and pressing it shows all again. The choice stays until it is changed.

**A range of turns** is chosen on the list of turns itself, in the margin, or at the bottom of a phone. It always has all turns, the latest first. Two markers stand on it, over the last turn that is shown and under the first. They are dragged, or moved with the arrow keys. What is outside is dim and low. Only the sections that the turns in the range changed are shown, and what follows on each other without a change is folded to one line, which opens. Issues stay, except those that were fixed or answered outside the range. "New" is what is new since the reader looked, and the page opens so until they choose something else. "All" shows all of it. A copy on a website opens with all of it. A section that was removed in the range is not named.

**A turn outside the range can be picked too:** what it changed is then shown with the rest. One that came after the range moves its end, since the page is shown as it was before it.

**The next one that changed.** "Next updated" and "Next new", or the keys U and N, go down the page, and with Shift up it. New is a section that came in the range, and updated one that was there before it. With all turns shown, updated is one that changed after it came.

**"2 above" and "1 below"** on a turn say how much of what it changed is out of sight, and pressing one goes to the closest there.

**A way over more than two and a half screens is cut short:** the page speeds up, jumps past the middle, and slows down where it is going. Nearer ones are scrolled all the way. With reduced motion there is no scrolling at all. The reader's own scrolling stops it.

**When the range ends at an earlier turn,** the page is shown as it was when that turn ended: older versions of the parts, what was removed since, and issues that were open. Nothing can be written or chosen there, a dark line at the top says so, and "Back to now" is on it. When a new turn has come, the page opens with what is new. Only the end of each turn is kept, not the steps in it. What must not be seen at all is taken out of the earlier turns too, with `remove <part> --for-good`, or `--earlier` for only what a part was before. In a summary that was begun before the tool kept this, a part whose earlier version is not known says so.

## The manual

`living-summary manual` makes a page for the people who use what was built: for each feature, how it is used now. It is made of the steps (`howto`) in one summary, also a shared one, each time anew. Changes, turns, issues and tests are not in it, and nor is what is not in the project yet. All steps are there on every device, also those for a mouse when it is read on a phone.

**A manual is only as good as its steps,** so the agent gives them for all that somebody can use, and the command names the features that have none.

**Steps that may be out of date are never shown as if they were sure.** The tool knows in which turn steps were written. When something on the same feature changed in a later turn, `add`, `check` and `manual` tell the agent, and the manual says so over the steps, until they are changed or the agent has looked at them and says that they still hold (`--checked`). It goes by what the summary says: a change that is not in it, or not tied to the feature, is not noticed, and nor is one in the same turn, where nobody can tell which came first, or one that another session made while the steps were written. That somebody looked counts only for the steps and the changes that they saw, so it never hides what another session did meanwhile. None of it holds a pull request.

A manual that was published or copied somewhere is a copy. It is made and published again when the steps change, and also when something was removed for good.

## The project

Every session has its own summary, in the order that things happened. The page of the project has what all of them did, by feature: `living-summary project` gives the outline, `page --project` makes the page, and `serve` has it at `/projects/<name>/`.

**Nobody writes it.** It is made from the summaries each time. So there is nothing to keep in step, and two sessions can never overwrite each other's work in it. What a later session found to be different takes the place of what an earlier one said, when it names it (`"replaces": ["<session>/<part>"]`). The page as it was after an earlier session still shows the old one.

**A feature comes first, and a place is only a label.** Features go through the app, the server and the library, so grouping by those would tear them apart. A part stands once, under the first feature that it was given, and names the others and its places. Choosing a feature or a place shows only what belongs to it, also what stands under another heading. A place is a tag with an @, such as `@Server`.

**One repository or several.** A project is a repository, until several are given the same name with `project --name`. Each of them is then a place, by itself, called as `--place` says. A repository is known by the name it was cloned from, or that of its folder when it was not, so two that are not related and have the same name need a `--name` each. So a product in five repositories looks the same as one in a monorepo.

**The reader starts it, and agents keep it.** An agent may suggest a page of the project, and makes one only when the reader wants it. From then on agents keep it up to date, with work that has landed. A session's own summary is always kept, landed or not. The tool does not know what has landed: the agent finds out, and the page has every session that is on the computer it is made on.

**On different computers, or in chats on claude.ai,** the project is an artifact that has every session's summary in its `state.json`. `gather` takes them in, and also single sessions'. The pictures of the project need not be downloaded: they stay in the artifact, and `page` names only the new ones. Of a session that is there twice, the one that was changed last counts. Comments are never in it: they stay with the session, which the page links to.

## One summary for a whole project on claude.ai

In a project on claude.ai the reader mostly talks to a coordinator, and it gives the work to sessions. A page for each of them would be many pages that nobody asked for. So there is one summary, which the coordinator and all sessions write to: `start "<title>" --shared "<project>"`, or `describe` with `{ "shared": "<project>" }` for one that is there already. This is not the page of the project above, which is made from many summaries and can only be read. Here the reader comments, answers and chooses for all of it in one place. What agents do is in `skills/living-summary/shared.md`.

**No session overwrites another's work, or waits for it.** They have no disk in common, so the summary is in the database of its artifact, as entries. Each session works on a copy, and sends what it changed as new entries of its own (`send`), with only the fields that differ: a few hundred bytes for a new title, however large the summary is. The page has no summary in it. It reads the entries, puts them together with the same code as the command (`entries.mjs`), and draws them as every other page. A picture is an upload to the artifact, and an entry says which.

**What was made at once is known.** An entry names the last ones that its session had seen. When two changed different fields of a part, both count. When they changed the same one, the later stands and the page shows the other under it, until a session that has seen both says which it is. The history has both, each at its own turn. What was removed for good never comes back from an old copy, and `send` also takes it out of the entries that had it.

**An entry may be from anybody who may write there,** so only fields that are known are taken in, all is written as text, and an attachment that cannot be drawn is left out with a word on it. That a session only adds its own is what the tool does. claude.ai does not enforce it, since all of the reader's sessions write as the reader.

**What it rests on in claude.ai,** seen on 24 December 2026: writing to the database and uploading a picture make no new version of the artifact, and a document that is there already is not written over without its version. The database takes 25,000 documents of at most 256 KB, and 100 MB in all. 1,000 entries were read in 0.8 seconds, and drawn in about 2 seconds on a computer and 8 on an emulated slow phone (`node test/measure.mjs 1000`). More than that was not tried in claude.ai.

**Each session has its own turn.** What it adds goes there, also when another session's turn is the latest. The issues, questions and comments that are about its own turns are its own: only those are printed for it. The coordinator gets the rest with `comments --all`. A turn has a short hash of the session that made it, and never its id.

In such a project `start` without `--shared` is refused, unless with `--another`. The tool knows it by `CLAUDE_CODE_PROJECTS_SESSION`, which was seen there on 24 December 2026 and is not in Anthropic's documentation. Where it is not set, only the skill says so. In version 0.6.0 a shared summary was a file in the artifact that each session took in and published whole. `send --first` moves such a one to the database, with its history. Only one session can: the database refuses the second.

## A summary made afterwards

When none was kept, or it was begun late, the agent can make it from the transcript that Claude Code keeps of each session. The command reads it and tells, in a few lines, what was asked in each turn and what was changed, committed, tested and photographed. The agent checks that against the code and git, and fills in the rest. Where something cannot be known, such as how a screen looked before a change, the command says so and does not guess.

A turn begins with what a person wrote, and the first one also when another agent or the program began the session. A word to go on, such as "yes", belongs to the turn it goes on with, and what subagents did to the turn that sent them. A change is counted when a tool was seen to make it, or when it is in a commit that was made in that turn. Of a file that was both, the commit tells the lines. What git only moved, such as a merge, and what it ignores, is not counted.

A transcript is private. The command reads it on this computer and sends nothing of it anywhere. What it prints is read by the agent that ran it, as the session itself was. The pictures the agent asks for are written to the folder `past` beside the summaries, which the local server never shows, and can be deleted at any time.

## The picture for the chat

It is looked at where it stands, so it is never taller than one screen: the first change is shown whole, as many of the next as there is room for, and each of the others is a line. The page itself has all of it.

## Live views

A summary can show the app itself, to be used where it stands: the whole app, a page of it, a component, or a component from the design system. Each is a web page, so all work the same way.

- **From a folder of static files,** such as a web build or a component gallery's build. It is copied into the summary, so it works for as long as the summary does, with nothing else running, and shows the app as it was in that turn. The same content is kept once, and a copy that nothing shows any longer is removed. A folder may be at most 100 MB. One with `.git` or `.env` files is refused, since it is a project and not a build.
- **From an address on this computer,** such as a development server. Checked when it is added: it must answer, and may not forbid being shown in a frame.

Each is photographed when it is added, in light and dark, and one that draws nothing is refused. The picture stands in the app's place until the app has drawn, and stays where it cannot run: when the address does not answer, when the page is opened as a file, and in the picture for the chat.

What the page does:

- The app starts when it comes near the screen, not before. One that the agent has marked as heavy (`"heavy": true`) stays a picture until Play is pressed. Nothing moves, and an app that asks for the focus or scrolls as it starts does not get the page's.
- Whoever scrolls down the page goes past the app. The wheel goes to the app when the pointer has moved in it, and the app has a thick edge while it does. Outside it the wheel is the page’s again. On touch the app is tapped first, and a tap beside it ends that.
- The app has the size that it is made for, and is shown smaller where the window is smaller, so that all of it is seen.
- Before and now are beside each other, or one at a time with a switch where there is no room.
- Stop ends any app, also one that is slow to start, and frees what it used, and Play starts it again from its first page, with what a copied app has kept in the browser. One that was stopped does not start by itself until the page is opened again.
- "Start over" begins at the first page again, and clears what a copied app has kept in the browser. An app at an address only loads again.

Each copied folder has an origin of its own, `http://<name>.localhost` at the summary's port, so an app cannot reach the summary or choose for the reader, and builds whose addresses begin with `/` work. An address without a file gives the start page, as single-page apps need. A browser that does not know names ending in `.localhost` shows the picture.

**Signing in to an app at an address.** A browser keeps what a framed app stores apart from its own tab when the two pages have different host names. The summary is at `127.0.0.1`, so an app at `localhost` does not know of a sign-in made in its own tab, and one signs in again in the frame. To use the one that is there, open the summary with the app's host name: `http://localhost:8198/`.

**What a copied app tells the page.** A small script in each of its pages answers what is at a place (a short name and its box) and says when the address changes and where what was marked is now, for comments on a place in the app. It answers only the page around it. The values of fields are never sent, nor what comes after `?` in an address.

**In a copy for a website** the app lies beside the page and runs there, at the same origin as the page. Its addresses must be relative, since the copy is rarely at the top of a website, and "Start over" only loads it again. An app at an address shows its picture.

**In an artifact** no folder or address can be reached. With the link of an artifact that is the same app, that one is shown there, for those who may open it, and else the picture. The page must be published with a runtime contract for it, and the last 44 px of the app's place are the artifact's own footer.

## In a chat on claude.ai

The agent runs in a container there. The reader's browser reaches no address in it, and one day it is gone. So the page is an artifact:

- **What is published** is the page, its pictures, and `state.json`: what the page is made from. A picture is named after what is in it, so each is sent once. `page` prints what is new since the last time, and what is not used any more.
- **All are named in the same way.** A new artifact is called "Living Summary: " and then the session's name, or the project's name for the page of the project. The tool cannot see what a session is called, so the agent fills that in, and where it does not know either, the task's title stands there. One that was published before keeps its title.
- **A search finds it by its project.** Each version is published with a label, such as "Living summary of bikes · photo-on-bill". The search on claude.ai looks at titles and at the label of the newest version, not at the page or its description. So the title need not name the project. The project's own artifact has the label "Living summary of bikes · all sessions", so one search finds it with its sessions.
- **A summary comes back from its artifact** on another computer, or in another chat, with `restore`. The files are known by what is in them, whatever they are called. It works without the pictures too: they stay in the artifact, and are needed only to compare with them again. What is where on the first computer is not in `state.json`. Everything that is on the page is, for whoever may open it.
- **Comments and choices** are saved in the artifact's database, and the agent reads them first in every turn.
- **Nobody listens.** The platform lets a page send a comment to Claude only when the reader presses something, so nothing goes by itself after ten seconds. "Send now" sends one message that names what waits, and stays in one thread for each visit: the comments, and the choices that an agent which listens would get. Those are an issue to fix or explain, a question that is skipped, and a fix or an explanation that is taken back after the agent got it. It shows only for the owner and editors, and only while the platform says that it can be sent. Else the page says that comments are read in the next turn, which is always true.
- **An app** can be used on the page when it is an artifact of its own.
- **A summary cannot be made afterwards** from a transcript, since a chat there keeps none that the agent can read. The agent makes the earlier turns from what it knows of the chat.

`serve` and `listen` work in the container for the agent itself, and say that the reader does not reach them.

## Questions to the reader

A question that is asked only in the chat gets lost: more is written after it, and what it was about is far above. So it stands on the page, over the issues, with its context and the same attachments as a part, and can be answered from there alone. The tool saves none without context, and reminds the agent when nothing is attached.

The reader answers in the box of the question, and can point at a part of what is attached. The answer reaches the agent as a comment does, and stands under the question when the agent has acted on it. "Skip" says that it does not matter, or that the reader does not want to answer: the agent is told once, and goes on as it finds best. "Explain more" gives the question back to the agent, and it is the reader's again when it has more to go on. A pull request waits for each question that is neither answered nor skipped.

## Issues, and the block before a pull request

A fault or a gap that the agent found and did not fix, and that the reader has to decide about, is an issue. The agent's own notes and todos are not, and the tool says so each time one is added. An issue takes the same attachments as a part. The reader chooses for each with one click: fix, fix later, don't fix, or explain more. "Fix" does not say when: an agent that listens gets it at once, and else it is first in the next turn. When the agent has explained, it is the reader's to choose for again. There is no choice until they do, and pressing the same one again takes it back. The agent never chooses for them. A choice made in the chat is saved with the reader's words.

The agent can suggest fixes on an issue, one or several, and only ones that it knows can be done. The issue then has a line that says how many there are. It opens to what each one does and costs, with a button to accept it. To accept one is to choose "Fix" with that suggestion: it is saved, sent and taken back in the same way, and the agent is given the suggestion's own words. A suggestion is never reworded, only withdrawn, so what was accepted is what the reader read.

In a session's own summary, a pull request waits while a comment has no answer, while an issue has no choice, while one to fix is not fixed or one is not explained, and while the last turn has not said what is left. The hook stops the usual ways to open one: `gh pr create`, the same through `gh api`, `glab mr create`, and tools named `create_pull_request`. It is a reminder that holds, not a lock: a script that opens one by itself is not seen. In a summary that a whole project shares, comments, questions and issues hold no pull request, since they would stop sessions that work on something else. There a session only has to say what it found and left, and is told what is still open from its own turns. After the pull request, the agent is told to bring up what was left for later. That also happens when the next task starts in the same project.

The local server saves the choices and comments beside the summary. When the tool itself is changed, the server starts again by itself at the same address, so a page never mixes two versions. In an artifact they are saved in its database, and the agent takes them in. The latest of each counts.

## Add a kind of attachment

An attachment is any extra data that shows something: a screenshot, a screen before and now, a live view, a drawing of logic or data, a table. When none of the kinds fits, add one. Put a file in `skills/living-summary/src/attachments/`. It is found by itself, and gets a place on the page that shows every kind. Its default export has:

- `title`: what it answers.
- `when`: the cases to use it in. If it must be used in some, start with "Always".
- `example`: data that draws it, made up and free of anybody's real project.
- `html(data)`: what is shown, in an element with the class `draw`, and also `card` unless it is made of pictures or of several cards. Text goes through `esc`, `by(detail)` lets a turn point at a detail, and `changed(detail.change)` gives what changed its circle.
- `css`: its styles, if it needs any.

A mistake in the data throws an error that names it.

## Add a command

Commands are one list in `skills/living-summary/src/cli.mjs`. Each has a line on how to use it. A new one also goes in `skills/living-summary/SKILL.md`, and a test fails until it does. Keep its answer to a few lines: what an agent reads costs.

## Raise the version

The version is in `.claude-plugin/plugin.json` and in `skills/living-summary/src/version.mjs`, and a test fails when they differ. Raise it with each change to what an installed copy does: installed copies compare it with their own, and are not told of a change that did not raise it.

## A copy for a website

`living-summary site <new folder>` writes the page with the pictures and the apps that it uses, as files that any website can show. Nothing on it can be saved. The reader's comments are left out unless they are asked for with `--comments`. All else in the summary is in it, so it is read through before others can see it.

## The demo, and pictures of the tool itself

`demo/` has a made-up app for renting bikes, as it was before a ride could end without a station and as it is now, and a script that makes a summary about it with the tool's own commands. Use it for every picture of the tool, so that a summary of the tool's own changes shows nobody's project, and is a demo of the tool at the same time.

```bash
node demo/make.mjs <home>
node demo/manual.mjs <home>
node demo/shoot.mjs <place.mjs> <folder> --before <commit>
```

The first makes the summary in a home of its own. To see it: `LIVING_SUMMARY_HOME=<home> sh skills/living-summary/scripts/living-summary serve --port 8199`. The second makes the manual, which is the demo page: it reads as the summary of how this tool was made, told short, and each section is a feature with the steps to use it. A test carries them out. The third photographs a place on the page in that version of the tool and in this one, as `<folder>/before/<place>.png` and `<folder>/now/<place>.png`. A place is a small module that says how large the window is and what to do on the page first:

```js
export const size = [900, 620]
export default async ({ p, wait }) => { await p.click('.tally'); await wait(500) }
```

## Tests

```bash
npm install
npm test
```

They need Node 22, ImageMagick, and a browser made from Chromium. Set `BROWSER` to its path if it is not found.

## License

MIT, see `LICENSE`.
