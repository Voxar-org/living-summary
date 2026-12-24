# One summary for a whole project on claude.ai

For a project where a coordinator gives work to sessions. The reader talks mostly to the coordinator, and wants one page for all of it. So the coordinator and every session write to the same summary, and none has its own. All else in `SKILL.md` holds, with what is said here instead of "Once, for a new summary" and "In every turn". `living-summary` is the same script.

## Finding it, or beginning it

1. **Look in the project's memory** for the address of the shared summary. If it is not there, search the reader's artifacts for "· shared": its label is "Living summary of <project> · shared".
2. **It is there:** download its `state.json` and `living-summary restore <file>`. Pictures only if you will compare with them again.
3. **It is not there:** only the coordinator begins it, so that there are never two. `living-summary start "<title>" --shared "<project>" --turn "<name>"`, publish it as `SKILL.md` says for a new one, and save its address in the project's memory at once. If you are a session, ask the coordinator to do it, and go on with your work. If the project has a summary that the reader uses already, make that one the shared one instead: restore it, then `living-summary describe` with `{ "shared": "<project>" }`.
4. **The coordinator gives the address** to each session that it starts, and says that it is to write there and make none of its own.

## In a turn that changes something

1. `living-summary turn "<name>"`. Each session has turns of its own, and what you add goes to your latest, whatever others did meanwhile. Once it is published, `add` and `remove` need a new one: others may have gone on from there.
2. Work and `add` as always. Leave out `id` for a new part, issue or turn: each gets one that no other session can have. Before you add, look at `living-summary show`: when a part about the same thing is there, change that one, whoever made it.
3. **Publish in this order, each time:**
   1. Note the version of the artifact that is live. A tool that reads the file and says its version does both at once. Else the version comes first.
   2. Download its `state.json`, and `living-summary catch-up <file> --live <version>`. It takes in what the others published. When two changed the same thing it says so, and gives theirs as a file: put in what is missing, now.
   3. `living-summary page`, and publish with the version that you noted as the base version, never a newer one. A newer one would throw away what another session just did.
   4. **If the publish is refused** because another version is live, another session was first. Begin again at 1. Nothing is lost.
   5. `living-summary published <address>`.
   6. **A session stops being woken by the page** (`unwatch`, where the artifact tools have it). Each publish makes the page wake the chat that published, so else the reader's comments would go to every session. Only the coordinator keeps it, or turns it on with `watch`.

Publish at the end of a turn, and when you have a question or an issue for the reader. Not after every part.

## Work that has not landed

The page tells how the project is, so it must not show as done what may be dropped.

- **Until it has landed,** such as while its pull request is open, put it in a part of its own, with "Not in the project yet" first in its text. Do not change or remove the parts that tell how things are now.
- **When it has landed,** say so there: change the part, take the words out, and bring the older parts about the same thing up to date or remove them.
- **When it is dropped,** `living-summary remove <part>`.
- A session that ends before that tells the coordinator which parts wait. The tool does not look in the repository for it.

## Who answers the reader

- **A session** handles the comments, choices and answers on its own turns. `living-summary comments` prints those, and says how many there are for others. Its pull request waits only for its own.
- **The coordinator** handles the rest, since "Send now" and the reader come to it: `living-summary comments --all`. It answers by itself, or passes one on to the session that did the work, but never both, or it is done twice. For a session that is over, it is always the coordinator, also for issues left for later.
- Take in the collections `choices`, `comments` and `seen` before, as `SKILL.md` says.
