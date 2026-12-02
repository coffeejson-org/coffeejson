# coffeejson-schema

For whoever edits this skill.

## The moment it claims

Someone with the repository checked out is about to change the format. They ask
whether the schema is sound, what shape a new concept takes, or how a settled
change lands. One body of house rules answers all three, because an addition, a
rename, a reshape and a reduction are one question.

Out of scope: a consuming application's own code and the reference SDKs' APIs.

## What each file owns

| File | Owns |
| --- | --- |
| `SKILL.md` | Orientation, the route by task, the hard rules. |
| `references/design-principles.md` | The house style, meaning the rules that decide a field's shape before any procedure runs. |
| `references/change-checklist.md` | The working procedure, meaning the prior-decision check, the scope test, the shape decision tree, and the four lenses. |
| `references/validation.md` | The harness, and the convention lint no validator can perform. |
| `references/landing-workflow.md` | The fixture-first cycle, the prose-parity pass, and the pull request. |

## Why each line exists

**Orientation comes before design.** Two failures recur. The model designs
against a stale schema because it remembered a field inventory instead of
reading one. Or it reopens a question the format already answered, because
nobody checked the changelog, the reserved list, or a closed issue.

**Every path is relative to the repository root, and none is a Markdown link.**
See Invariants in `plugins/AGENTS.md`.

**The compatibility posture is cited, never restated.** The versioning chapter
owns it.

**No consumer is a design constraint.** The rule exists because the pull is
constant and reads as reasonable every time.

**Forks go to a maintainer, laid out rather than resolved.** The failure this
corrects is a session that quietly picks one branch of a genuine fork, builds
on it, and surfaces the call during review of work already resting on it.

## Tuning

**Stops early,** meaning it reports the harness result and calls that a
validation pass. The convention lint in `validation.md` section 3 is the half
that finds real problems. Point at it by name and ask for the ranked findings
list.

**Skips the record,** meaning it proposes something the format already
answered. Make section 0 of `change-checklist.md` an explicit first step and
ask for the citations before the design.

**Resolves the fork,** meaning it picks a branch and presents one shape as
though there had been no choice. Ask for the Decisions table, with both options
and their trade-offs, and its own favorite named.

**Widens scope,** meaning it starts editing the reference SDKs, or a consuming
application, on the way to a schema change. Those are follow-ups listed in the
pull request, per `landing-workflow.md` section 4.

**Pads,** meaning it restates the specification back at you. A line that
repeats a chapter is a pointer.

**Lands schema-only,** meaning the prose parity pass never happens. The harness
catches most of it now, so the fix is usually to run the full harness rather
than the fixture layer alone.
