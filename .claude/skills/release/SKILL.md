---
name: release
description: Cut a PlayCheck release. Reads the changes since the last v* tag, picks a major/minor/patch bump, drafts release notes, and opens a release PR; merging it publishes the release through .github/workflows/release.yml.
disable-model-invocation: true
---

# Release PlayCheck

Merging a PR titled `Release vX.Y.Z` into `main` publishes a release: [release.yml](../../../.github/workflows/release.yml) tags the merge commit with the PR body above `<!-- release-notes-end -->` as the tag message, builds the zip, creates the GitHub release with those notes, and commits the new entry to `manifest.json` on `main`. A pushed annotated `vX.Y.Z` tag does the same and is the fallback. This skill decides the version and opens the release PR.

Never add AI attribution to commits, PR bodies or tag messages.

## 0. Pick up where an earlier run stopped

```bash
git fetch origin --tags --prune
gh pr list --state all --search 'Release v in:title' --json number,title,state,mergeCommit --limit 5
```

- An **open** `Release vX.Y.Z` PR: report it and stop. The user has to merge or close it first.
- A **merged** `Release vX.Y.Z` PR and no `vX.Y.Z` tag **on origin** (`git ls-remote --tags origin refs/tags/vX.Y.Z` prints nothing): the workflow didn't tag it. Look at its run (`gh run list --workflow release.yml --limit 3`), show the failure, then go to step 5. A local tag alone doesn't count, because a push that failed in step 5 leaves one behind.
- A **merged** `Release vX.Y.Z` PR whose tag is on origin but has no GitHub release (`gh release view vX.Y.Z` fails): the run is still going or failed after tagging (`gh run list --workflow release.yml --limit 3`). If it's running, say so and stop. If it failed, show `gh run view <id> --log-failed`, suggest re-running it (`gh run rerun <id> --failed`, which reuses the tag), and stop; don't move the tag without asking.
- Otherwise start at step 1.

## 1. Collect the changes

```bash
# last published tag; local-only tags from a failed push don't count
LAST=$(git ls-remote --tags --refs origin 'v*' | sed 's#.*refs/tags/##' | sort -V | tail -1)
git log --oneline "$LAST"..origin/main
git diff --stat "$LAST"..origin/main
git diff "$LAST"..origin/main -- src/
gh pr list --state open --json number,title   # say which open PRs this release would not include
```

Read the whole `src/` diff, not only the commit subjects. Merged PR descriptions (`gh pr view <n>`) help explain the intent.

If nothing that ships changed (only docs, README, tests, CI, `.claude/`, or `manifest.json` commits from the bot), say no release is needed and stop.

## 2. Decide the bump

Look at it as a server admin or viewer who installs the new version. The highest level that applies wins:

| Bump | When |
|---|---|
| **major** | Admins have to act, or something breaks: the `Jellyfin.Controller`/`Jellyfin.Model` version changes in the csproj (this changes `targetAbi`, so a newer server is required); an API route in `PlayCheckController` is removed or renamed, or its response shape changes; stored client data (`ClientStore`) can't be read anymore or is dropped; a feature is removed. |
| **minor** | New things users can see: a new UI section or control, a new endpoint, a new language, a new codec/capability being detected, a new setting. |
| **patch** | Everything else that ships in the DLL: bug fixes, more accurate direct-play/transcode checks, styling, text and translation fixes, performance work, internal refactors. |

Name the commits or hunks that decided it. The new version is `$LAST` with that part bumped and the lower parts reset to 0. It must be higher than `$LAST`, and the tag must not exist yet.

## 3. Draft the notes and confirm

Write one summary line, a blank line, then the changes grouped by screen: a `- <Screen>` bullet per screen (e.g. `Clients page`, `Detail page`), with short nested `  - ` bullets about what users notice there. Changes that aren't on one screen go under `- General`. No commit hashes, no internal refactors. Example:

```
Clients page registers your browser; more accurate detail-page check

- Clients page
  - The browser you view it in is added to the list automatically if it isn't there yet
- Detail page
  - Checks with the quality set in Settings → Playback, not the 120 Mbps profile maximum
  - The status pill keeps its padding
```

Show the user the version, the reason for the bump, the notes, and the open PRs that would be left out. Use AskUserQuestion with these options: proceed, use a different bump, or edit the notes. Don't go on until the user agrees.

## 4. Open the release PR

If `git status --porcelain` prints anything, stop and ask the user to commit or set those changes aside. They weren't part of the reviewed diff and must not end up in the release branch.

```bash
git switch -c release/vX.Y.Z origin/main
# set <Version>X.Y.Z</Version> in src/Jellyfin.Plugin.PlayCheck/Jellyfin.Plugin.PlayCheck.csproj
git add src/Jellyfin.Plugin.PlayCheck/Jellyfin.Plugin.PlayCheck.csproj
git commit -m "Release vX.Y.Z"
git push -u origin release/vX.Y.Z
```

Write the PR body to a file: the notes exactly, then a line `<!-- release-notes-end -->`, then `**Why <bump>:** <reason>`. Then run:

```bash
gh pr create --base main --title "Release vX.Y.Z" --body-file <file>
```

Give the user the PR link. Don't merge it yourself. The user can edit the notes in the PR body, and merging publishes the release; nothing else to run. Keep the title exactly `Release vX.Y.Z`: the workflow reads the version from it. Stop here.

## 5. Fallback: tag the merged PR by hand (this publishes)

Only when the workflow didn't tag the merged PR (step 0).

```bash
gh pr view <n> --json body,mergeCommit
```

The notes are the body text above `<!-- release-notes-end -->`, trimmed. Write them to a file. Check that the merge commit is on `origin/main` (`git merge-base --is-ancestor <sha> origin/main`).

Ask the user once before pushing: "Push tag vX.Y.Z on <sha> to publish the release?" Then run:

If a local `vX.Y.Z` tag is already there from an earlier failed push, push it again when it points at `<sha>` (`git rev-parse vX.Y.Z^{commit}`). If it points somewhere else, ask the user before you delete it. Otherwise:

```bash
git tag -a vX.Y.Z <sha> -F <notes-file>     # annotated: the workflow reads the tag message
git push origin vX.Y.Z
gh run list --workflow release.yml --limit 1  # then: gh run watch <id> --exit-status
```

Report the release URL (`gh release view vX.Y.Z --json url`) and check that the `manifest: vX.Y.Z` commit reached `main`. If the run failed, show the failing step's log (`gh run view <id> --log-failed`). Don't delete or move the tag without asking.
