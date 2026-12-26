#!/bin/sh
# 0 skips a docs-only Preview; any uncertainty must build (1).
set -f
[ "${VERCEL_ENV:-}" = preview ] && [ "${VERCEL_TARGET_ENV:-}" = preview ] || exit 1
b=${VERCEL_GIT_PREVIOUS_SHA:-}
case "$b" in ''|*[!0-9a-fA-F]*) exit 1;; esac
[ "${#b}" -eq 40 ] || exit 1
git cat-file -e "$b^{commit}" 2>/dev/null || exit 1
git merge-base --is-ancestor "$b" HEAD || exit 1
git diff --quiet --no-renames "$b" HEAD --
[ "$?" -eq 1 ] || exit 1
git diff --quiet --no-renames "$b" HEAD -- . ':(exclude,top)docs/**' ':(exclude,top)README.md' || exit 1
exit 0
