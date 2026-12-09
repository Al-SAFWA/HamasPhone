#!/usr/bin/env bash
# Release this checkout to the Al-SAFWA store template and update the live stores.
#
#   1. Checks that the checkout is clean, pushed, and extends the template's main (so no history is lost).
#   2. Pushes HEAD to the template's main (fast-forward only).
#   3. Pushes the version tag. That starts the release workflow: full gate, GitHub release,
#      then every store listed in clients.json is updated (its site redeploys).
#
# Usage, from a clean checkout of the branch you want to ship:
#   git pull
#   bash scripts/land-alsafwa.sh
set -euo pipefail

TEMPLATE="https://github.com/Al-SAFWA/store-template.git"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# 1. Safety checks ----------------------------------------------------------
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "ERROR: uncommitted changes. Commit them first."
  exit 1
fi

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
git fetch --quiet origin "$BRANCH"
if [ "$(git rev-parse HEAD)" != "$(git rev-parse "origin/$BRANCH")" ]; then
  echo "ERROR: your checkout is not the same as origin/$BRANCH."
  echo "       Run: git pull   (or: git push origin $BRANCH, if you have new commits)"
  exit 1
fi

SHA="$(git rev-parse HEAD)"
VERSION="$(node -p 'require("./package.json").version')"
TAG="v$VERSION"

if ! grep -q "TEMPLATE_VERSION = \"$VERSION\"" assets/js/version.js; then
  echo "ERROR: assets/js/version.js does not say $VERSION. Fix the version files first."
  exit 1
fi

git fetch --quiet "$TEMPLATE" main
TPL="$(git rev-parse FETCH_HEAD)"
if ! git merge-base --is-ancestor "$TPL" "$SHA"; then
  echo "ERROR: the template's main ($TPL) is not part of this checkout."
  echo "       Pushing would rewrite the template's history. Stop and ask first."
  exit 1
fi

REMOTE_TAG="$(git ls-remote --tags "$TEMPLATE" "refs/tags/$TAG")"
if [ -n "$REMOTE_TAG" ]; then
  echo "ERROR: $TAG is already released. Bump the version in package.json, package-lock.json,"
  echo "       assets/js/version.js and CHANGELOG.md, commit, push, then run this again."
  exit 1
fi

if git rev-parse -q --verify "refs/tags/$TAG" >/dev/null; then
  if [ "$(git rev-list -n 1 "$TAG")" != "$SHA" ]; then
    echo "ERROR: local tag $TAG points to another commit. Delete it with: git tag -d $TAG"
    exit 1
  fi
fi

# 2. Confirm ----------------------------------------------------------------
echo "Release $TAG from $(git rev-parse --short HEAD): $(git log -1 --format=%s)"
echo "This updates the template's main and every store listed in clients.json."
read -r -p "Type 'release' to continue: " answer
if [ "$answer" != "release" ]; then
  echo "Cancelled. Nothing was pushed."
  exit 1
fi

# 3. Publish ----------------------------------------------------------------
git push "$TEMPLATE" "HEAD:refs/heads/main"

if ! git rev-parse -q --verify "refs/tags/$TAG" >/dev/null; then
  git tag -a "$TAG" -m "$TAG"
fi
git push "$TEMPLATE" "refs/tags/$TAG"

echo ""
echo "Released $TAG. The release workflow is now running:"
echo "  https://github.com/Al-SAFWA/store-template/actions"
echo "When it finishes green, the stores in clients.json are updated."
echo "If it fails, nothing is pushed to the stores. Send me the release job log."
