#!/bin/sh
# Runs around every command, so it only starts Node when the text can be about a pull request.
# Node is started from the tool's folder: the project's own folder may ask for another version of it.
input=$(cat)
case "$input" in
  *pr*create*|*pr*new*|*pulls*|*mr*create*|*mr*new*|*createPullRequest*|*create_pull_request*|*create_merge_request*) ;;
  *) exit 0 ;;
esac
cd "$(dirname "$0")/../skills/living-summary" || exit 0
printf '%s' "$input" | node src/pr.mjs
code=$?
[ "$code" -eq 0 ] && exit 0
[ "$code" -eq 2 ] || echo "Whether a pull request may be opened could not be checked: Node 22 or later is needed." >&2
exit 2
