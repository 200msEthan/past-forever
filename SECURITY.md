# Security

Past Forever runs loops people write, in Node and in the playground at connabyss.github.io/past-forever. A wrong
`proved` is the worst bug this project can have, but that's a [Break it issue](BREAK_IT.md), not a security report.
This page is for real security holes. Please tell us about one privately first, not in a public issue.

## How to report one

- Best: the **Report a vulnerability** button on the
  [Security tab](https://github.com/connabyss/past-forever/security/advisories/new). Only the maintainer sees it.
- Or email connabyss.code@proton.me with "Past Forever security" in the subject.

Say what you ran, what happened, and which commit you're on. A small program that shows it helps most. You'll
get an answer within a week, and credit if you'd like it.

## What happens after you report

1. Within 7 days: we confirm we got it and say whether we can reproduce the vulnerability.
2. Within 30 days: a fix on `main` (and the playground), or a plain reason why it needs longer.
3. Then we disclose it: a GitHub security advisory that says what was wrong, who was affected and which commit
   fixed it, with your name if you want it. Please keep the details private until that advisory is out, or 90
   days after your report, whichever comes first.

## Check a release

Every npm release is published from `.github/workflows/publish.yml` with npm's signed provenance:
`npm audit signatures` in a project that installed it checks that. Releases after 0.2.2 normally also carry GitHub's own
build provenance for the exact tarball. The publish run signs it only when its own commit is the tag's commit, so a
release published while `main` had already moved on has none: its run log says so, and the command below fails for
it (npm's own provenance above still holds). With the [GitHub CLI](https://cli.github.com/):

```
npm pack past-forever@<version>
gh attestation verify past-forever-<version>.tgz --repo connabyss/past-forever --signer-workflow connabyss/past-forever/.github/workflows/publish.yml
```

A pass proves the file was built by this repo's `publish.yml` from the commit the attestation names (the
[attestations page](https://github.com/connabyss/past-forever/attestations) lists them). It says where the file came
from, not that every answer in it is right: that's what the tests and the referee are for.

## Which versions get fixes

Only the newest code on `main` and the live playground.

## What counts

- A program or shared playground link that runs script in the page (cross-site scripting) or reads something it
  shouldn't.
- `cli.js` reading or writing files other than the program you gave it and an output file you asked for.
- A workflow in this repo leaking a secret or running untrusted pull request code with write access.

Not a security hole: a loop that is slow or uses a lot of memory, or an answer you think is wrong. Those go in a
normal or Break it issue.
