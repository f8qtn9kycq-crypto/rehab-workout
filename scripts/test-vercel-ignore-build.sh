#!/bin/sh
# Run: sh scripts/test-vercel-ignore-build.sh
set -eu
entry="$(cd "$(dirname "$0")" && pwd)/vercel-ignore-build.sh"
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cd "$dir"
git init -q
git config user.name Fixture
git config user.email fixture@example.invalid
git config commit.gpgSign false
commit() { git add -A; git commit -qm "$1"; git rev-parse HEAD; }
mkdir docs public .github
printf old > docs/a.md
printf old > README.md
printf old > app.js
base=$(commit base)
printf new > docs/a.md
docs=$(commit docs)
printf new > README.md
readme=$(commit readme)
printf new > app.js
code=$(commit code)
printf workflow > .github/check.yml
ci=$(commit ci)
git mv docs/a.md public/a.md
moved=$(commit moved)
n=0
check() {
    name=$1 expected=$2 env=$3 target=$4 previous=$5 head=$6
    git checkout -q --detach "$head"
    actual=0
    VERCEL_ENV="$env" VERCEL_TARGET_ENV="$target" VERCEL_GIT_PREVIOUS_SHA="$previous" sh "$entry" || actual=$?
    [ "$actual" = "$expected" ] || { printf '%s: expected %s got %s\n' "$name" "$expected" "$actual" >&2; exit 1; }
    n=$((n+1))
    printf 'PASS %s\n' "$name"
}
check docs-preview 0 preview preview "$base" "$docs"
check readme-preview 0 preview preview "$docs" "$readme"
check docs-production 1 production production "$base" "$docs"
check mismatched-target 1 preview production "$base" "$docs"
check custom-target 1 preview staging "$base" "$docs"
check custom-environment 1 staging preview "$base" "$docs"
check missing-environment 1 '' preview "$base" "$docs"
check missing-target 1 preview '' "$base" "$docs"
check runtime 1 preview preview "$readme" "$code"
check github-workflow 1 preview preview "$code" "$ci"
check moved-to-public 1 preview preview "$ci" "$moved"
check no-change 1 preview preview "$docs" "$docs"
check missing-base 1 preview preview '' "$docs"
check unknown-base 1 preview preview 1234567890123456789012345678901234567890 "$docs"
check invalid-base 1 preview preview main "$docs"
check reverse-base 1 preview preview "$docs" "$base"
printf '%s fixtures passed\n' "$n"
