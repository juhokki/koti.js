---
name: deploy
description: Deploy a released Koti.js version (git tag) to the production server over ssh - check out the tag, install, build the frontend, restart koti.service and verify. Use only when the user asks to deploy.
argument-hint: "[vX.Y.Z]"
disable-model-invocation: true
---

# Deploy Koti.js

Deploys a release tag to production. Production is a git checkout that runs
the server with systemd (`koti.service`, see `server/README.md`), with the
frontend served from `frontend/dist`.

Arguments: `$ARGUMENTS` - the tag to deploy. Without one, use the latest
release: `gh release view --json tagName -q .tagName`.

## Target

The target is not in the repository, since it is public. Read it from the
gitignored file `.claude/config.local`, which has the same format as the
committed example `.claude/config.local.template`:

```
host=user@host
path=~/koti.js
```

If the file is missing, ask the user for the host and path, offer to create
`.claude/config.local` from the template, and never commit that file. Below, `$HOST`
and `$DIR` are these values.

## Rules

- Only deploy release tags, never a branch or an unreleased commit.
- Never edit, copy over or delete files in the production `server/conf/`.
  Configuration changes are made by the user; list what they need to do.
- Ask for confirmation before the first command that changes the server.
- Stop and report on any failure, with the output.

## 1. Pre-flight (read only)

```bash
git ls-remote --tags origin <tag>        # the tag must be on origin
ssh $HOST "cd $DIR && git status --porcelain && git describe --tags --always && systemctl is-active koti.service"
```

- Production's working tree must be clean (`server/conf` is gitignored). If
  it is not, stop and show the changes.
- Note the deployed version: it is the rollback target.
- If the tag is the deployed version, say so and stop.

## 2. What changes

From the local repository, between the deployed version and the tag:

```bash
git log --no-merges --format='%h %s' <deployed>..<tag>
git diff --stat <deployed>..<tag> -- server/conf.templates
gh release view <tag> --json body -q .body
```

List the breaking changes and config template changes, and what the user
must change in production `server/conf/` first. Ask the user to confirm that
the config is ready and that the deploy can go ahead.

## 3. Deploy

```bash
ssh $HOST "set -e
  cd $DIR
  git fetch origin --tags
  git checkout --detach <tag>
  cd server && npm ci
  cd ../frontend && npm ci && npm run build"
```

## 4. Restart

The server user may restart the service with `systemctl` directly, without
`sudo` (it cannot use `sudo`):

```bash
ssh $HOST "systemctl --no-ask-password restart koti.service"
```

If this is refused, stop and report the output instead of trying `sudo`.

## 5. Verify

```bash
ssh $HOST "sleep 10; systemctl is-active koti.service; journalctl -u koti.service --since '-2 min' --no-pager | tail -n 40"
```

The deploy succeeded when the service is `active` and the log has
`Koti started and ready.`. If it failed to start, show the errors (a config
error names the file and value), and offer to roll back.

## Rollback

Same as steps 3 to 5 with the previous version from step 1. Only roll back
when the user agrees.
