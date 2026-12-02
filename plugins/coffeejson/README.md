# CoffeeJSON agent skills

Agent skills for working on [CoffeeJSON](https://coffeejson.org), the open JSON
format for a coffee brew and the coffee it was made from.

Three skills, split by your relationship to the format.

| Skill | What it owns | Read it when |
| --- | --- | --- |
| [coffeejson-schema](skills/coffeejson-schema/) | Validating the schema, designing a field or rename, and landing a settled change fixture-first | You have the `coffeejson` repository checked out and are about to change the format |
| [coffeejson-integration](skills/coffeejson-integration/) | Mapping your model to the wire document, intake and export checklists, the version gate, transport, the reference SDKs and conformance | You are adding CoffeeJSON to an app, service, site or script and take the format as given |
| [coffeejson-author](skills/coffeejson-author/) | Transcribing one published source faithfully, placing each fact in the member that owns it, mapping its words to vocabularies and registries, and validating the result | You have a product page, brew guide, bag label or prose recipe and need a CoffeeJSON document |

## Install

All three skills.

```sh
npx skills add coffeejson-org/coffeejson
```

One skill by name.

```sh
npx skills add coffeejson-org/coffeejson --skill coffeejson-integration
```

As a Claude Code plugin. The second form adds the marketplace and installs the
plugin in one step, from a shell.

```
/plugin marketplace add coffeejson-org/coffeejson
/plugin install coffeejson@coffeejson
```

```sh
claude plugin install coffeejson --marketplace coffeejson-org/coffeejson
```

If the marketplace from the skills' former repository is already added, run
`/plugin marketplace remove coffeejson` first. Claude Code keeps one
marketplace per name.

As an [Agent Plugins](https://agent-plugins.org) plugin. In Codex:

```sh
codex plugin marketplace add coffeejson-org/coffeejson
codex plugin add coffeejson@coffeejson
```

In another client that reads Agent Plugins, give it `plugins/coffeejson/` as
the plugin directory.

By hand, copy one skill's folder into the directory your agent reads skills
from.

```sh
git clone https://github.com/coffeejson-org/coffeejson
cp -R coffeejson/plugins/coffeejson/skills/coffeejson-author <your skills directory>/
```

Each skill uses only the [Agent Skills](https://agentskills.io/specification)
specification's fields, so any harness that reads `SKILL.md` runs it. Installed
alone a skill is whole, because nothing in its folder points outside it.

## What they assume

`coffeejson-schema` assumes a checkout of the
[`coffeejson`](https://github.com/coffeejson-org/coffeejson) repository, and
Node with pnpm for the validation harness.

`coffeejson-integration` assumes your own codebase and the published
specification. The canonical host serves `docs/` and `registries/` at their
repository paths and the schemas at their `$id`, so a checkout is convenient
but not required. The fixtures it tests against live only in the repository.

`coffeejson-author` assumes you already have the source text in front of you.
It never fetches a page. A checkout gives you the validation commands, and the
site's own validator runs in a browser without one.

Every path these skills name is relative to the `coffeejson` repository's
root.

The specification is normative and these skills are not. Where they differ, the
specification wins and the skill is the bug.

## Contributing

Each skill has a guide beside it. It says what each file owns, why each rule
exists, and how to tune the skill when a run goes wrong.

- [skills/coffeejson-schema/README.md](skills/coffeejson-schema/README.md)
- [skills/coffeejson-integration/README.md](skills/coffeejson-integration/README.md)
- [skills/coffeejson-author/README.md](skills/coffeejson-author/README.md)

## License

[Apache-2.0](LICENSE). The format it describes is public domain under
[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
