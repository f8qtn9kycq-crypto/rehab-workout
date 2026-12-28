#!/bin/sh
# Run with sh scripts/install-precommit.sh from the repository root.
set -eu
test -f .github/ai-automation.yml && grep -q 'f8qtn9kycq-crypto/rehab-workout' .github/ai-automation.yml || exit 1
if git config --get core.hooksPath >/dev/null; then
  echo "Custom hooksPath configured; leaving it unchanged." >&2
  exit 1
fi
dir=$(git rev-parse --git-path hooks)
mkdir -p "$dir"
file="$dir/pre-commit"
tmp=$(mktemp "$dir/rehab.XXXXXX")
trap 'rm -f "$tmp"' EXIT
cat > "$tmp" <<'HOOK'
#!/bin/sh
set -eu
git diff --cached --check
node --input-type=module <<'JS'
import {execFileSync} from 'node:child_process'
const git = (...args) => execFileSync('git',args,{encoding:'utf8',maxBuffer:16777216})
for (const path of git('diff','--cached','--name-only','--diff-filter=ACMR','-z').split('\0').filter(Boolean)) {
  if (/^public\/exercise-visuals\/.*\.(png|jpe?g|gif|avif|bmp|tiff?)$/i.test(path)) throw Error('Use WebP: '+path)
  if (/^(package(-lock)?\.json|src\/.*\.json)$/.test(path)) JSON.parse(git('show',':'+path))
  if (/^scripts\/.*\.mjs$/.test(path)) execFileSync(process.execPath,['--input-type=module','--check'],{input:git('show',':'+path)})
}
JS
HOOK
chmod 755 "$tmp"
if test -e "$file" || test -L "$file"; then
  test -f "$file" && test -x "$file" && cmp -s "$tmp" "$file" && exit 0
  echo "Existing pre-commit left unchanged." >&2
  exit 1
fi
ln "$tmp" "$file"
