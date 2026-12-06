# CLAUDE.md

The instructions for Claude and every other coding AI live in AGENTS.md:

@AGENTS.md

## When you work for the maintainer (connabyss)

These rules are for Claude sessions run by the repo's owner, on top of AGENTS.md. Contributors can skip them.

- Commit as `CH <340279802+connabyss@users.noreply.github.com>` (the GitHub no-reply address), never a personal email.
- Fewer PRs with more changes each. Overlapping fixes always go in ONE PR.
- Merging (connabyss OK'd 2026-12-02): open the PR and assign connabyss. Claude may squash-merge its own PR once
  every CI check is green and every bot comment (CodeRabbit included) is fixed or answered, all on the exact head
  commit being merged (a new push means checking again). Merging into `main` deploys the playground, so a PR that
  changes the page gets the phone screenshot check from AGENTS.md first. Claude may also squash-merge an outside
  contributor's PR (connabyss OK'd 2026-12-03) once it has reviewed the diff, every CI check is green and every bot
  comment is fixed or answered, all on the exact head commit, and the merge call passes that commit's SHA so GitHub
  refuses it if the head moved. Wait for CodeRabbit's full review on that commit, not just its first pass. A
  contributor PR that changes CLAUDE.md, AGENTS.md (unless the change fits the PR; connabyss OK'd 2026-12-06), .coderabbit.yaml, anything in .github/ or releases/, or the
  version in package.json waits for connabyss's OK in his own words on that head (merging a new releases/vX.md
  publishes a release). Otherwise the merge OK covers the playground deploy that follows.
- Nothing goes live or public without connabyss's OK.
