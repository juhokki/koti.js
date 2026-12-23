---
name: release
description: Release Koti.js from master - run all checks, bump the server and frontend versions, commit, tag vX.Y.Z, push and create a GitHub release with notes. Use only when the user asks to make a release.
argument-hint: "[patch | minor | major | X.Y.Z]"
disable-model-invocation: true
---

# Release Koti.js

Makes a release from `master`: one version for both `server` and `frontend`,
a `Release vX.Y.Z` commit, an annotated `vX.Y.Z` tag and a GitHub release.

Arguments: `$ARGUMENTS` (`patch`, `minor`, `major` or an explicit `X.Y.Z`).
Without an argument, propose a bump from the changes and ask.

Stop and report on any failure. Never skip a check, force-push, or move or
delete an existing tag.

## 1. Preconditions

Run from the repository root:

```bash
git fetch origin --tags
git branch --show-current          # must be master
git status --porcelain             # must be empty
git rev-list --count HEAD..origin/master   # must be 0 (not behind)
git describe --tags --abbrev=0 2>/dev/null # previous tag, if any
```

If not on `master`, the tree is dirty, or `master` is behind `origin/master`,
stop and tell the user. Do not stash, pull or switch branches yourself.

## 2. Checks

In `server/` and then in `frontend/`, run and require success:

```bash
npm ci
npm run build
npm run lint
npm test
npx prettier --check .
```

If anything fails, stop and report the output. Do not fix code as part of a
release unless the user asks.

## 3. Version

- Current version: `version` in `server/package.json` (both packages must
  match; if they do not, stop and ask).
- Changes: `git log --no-merges --format='%h %s' <previous tag>..HEAD`
  (all of history if there is no tag yet).
- Without an argument, propose `major` for breaking changes (e.g. config
  formats that need migrating), `minor` for new features, otherwise `patch`.
- The new version must be greater than the current one and its tag must not
  exist locally or on origin (`git ls-remote --tags origin vX.Y.Z`).

## 4. Release notes

Write the notes to a file in the scratchpad, from the commits since the
previous tag:

```markdown
## Breaking changes
- ... (config migrations etc., with what the user must do before deploying)

## Features
- ...

## Fixes
- ...
```

Leave out empty sections. Write each point for the person running the
server, not as a commit subject.

## 5. Confirm

Show the user the version, the notes and the number of commits that will be
pushed to `origin/master`, and ask for confirmation before anything is
committed or pushed.

## 6. Commit, tag, push, publish

```bash
(cd server && npm version X.Y.Z --no-git-tag-version)
(cd frontend && npm version X.Y.Z --no-git-tag-version)
git add server/package.json server/package-lock.json \
        frontend/package.json frontend/package-lock.json
git commit -m "Release vX.Y.Z"      # plus the session's attribution lines
git tag -a vX.Y.Z -m "Koti.js vX.Y.Z"
git push origin master
git push origin vX.Y.Z
gh release create vX.Y.Z --title "Koti.js vX.Y.Z" --notes-file <notes file>
```

## 7. Report

Give the release URL from `gh release view vX.Y.Z --json url -q .url`, and
point out any breaking changes that need action before `/deploy`.
