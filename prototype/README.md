# Prototype: a shared summary as entries in the artifact's database

Not part of the tool, and not used by the skill. It tries another way than merging for a summary that several sessions of one project write to.

- **The page is empty.** It has the tool's own drawing code, reads the entries, puts them together and draws them. It is published once.
- **A session only adds entries of its own,** with the fields that it changed. Nothing is published for it, so two sessions never wait for each other.
- **An entry names what its writer had seen.** So the page knows which changes were made at once. On different fields both count. On the same field the later one stands, and the other is shown under it, until a session that has seen both writes that field again.
- **An entry may be from anybody.** Only known fields are taken in, and values are written as text.
- **Pictures** are uploaded to the artifact, which makes no new version of it. An entry says which upload a picture is.

`log.mjs` puts entries together, `bundle.mjs` makes the tool's code one script, `page.mjs` and `boot.js` are the page, and `command.mjs` is what a session runs beside the tool's own command. Its first lines say how.

Tests, not run by `npm test`: `node --test "prototype/*.test.mjs"`. Measure: `node prototype/measure.mjs 300,1000`.

## Not done

- The work goes on in the tool's own copy on each computer, and `take` and `send` are not in its command. The rules for sessions that PR 28 has (whose issue stops whose pull request) are not here.
- What is removed for good is hidden at once, but leaves the database only when `scrub` is written too.
- A page of the reader's own computer has no such database.
