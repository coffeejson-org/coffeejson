# Releasing

`@coffeejson/core` and `@coffeejson/react` version together, on semver, apart
from the format ([Versioning](docs/spec/07-versioning.md#what-you-can-rely-on-today)).
This page is the packages, then the format, the release pages, and the agent
skills at the end.

## Before the publish, in one commit

1. Set `version` in `packages/core/package.json` and
   `packages/react/package.json`. React's dependency on core stays
   `workspace:^`; `pnpm publish` rewrites it to `^<core's version>`.
2. In `packages/core/CHANGELOG.md`, retitle `## [Unreleased]` to
   `## [<version>] — <date>`. Add the same section to
   `packages/react/CHANGELOG.md`, saying which core it now needs and what, if
   anything, changed in the components.
3. Run `pnpm install --frozen-lockfile`, `pnpm -r build` and `pnpm test:all`,
   which must pass, and `pnpm check:ci`, which must report nothing.
4. Pack both and read the result, because the tarball is what ships:

       pnpm --filter @coffeejson/core pack --pack-destination /tmp/cj
       pnpm --filter @coffeejson/react pack --pack-destination /tmp/cj

   Each `package.json` inside carries the new version, react's carries
   `"@coffeejson/core": "^<version>"`, and `dist/`, the schemas and
   `CHANGELOG.md` are present.

## Publish, core first

React's dependency must already resolve on the registry, so core goes first.
`prepack` builds, and pnpm refuses a dirty tree or a branch other than `main`.

    pnpm --filter @coffeejson/core publish
    pnpm --filter @coffeejson/react publish

`pnpm publish`, never `npm publish`: only pnpm rewrites `workspace:^`.

## After the publish

Tag the commit each package was published from, as an annotated tag, after
the publish and not before, because the tarball on the registry carries no
provenance attestation and no commit reference. The tag is the only record.

    git tag -a core-v<version> -m "@coffeejson/core <version>"
    git tag -a react-v<version> -m "@coffeejson/react <version>"
    git push origin main core-v<version> react-v<version>

With a format release, push once instead, with the format tag
([The format](#the-format)).

Then start the next `## [Unreleased]` in `packages/core/CHANGELOG.md` with
the first change that lands, and create each tag's
[release page](#the-release-pages).

## The command line

`@coffeejson/cli` has its own semver, apart from the format and the two
packages, and depends on core as `workspace:^`. Publish it after core, in the
same way: retitle `## [Unreleased]` in `packages/cli/CHANGELOG.md`, set
`version` in `packages/cli/package.json`, then

    pnpm --filter @coffeejson/cli publish
    git tag -a cli-v<version> -m "@coffeejson/cli <version>"

## The format

1. In the commit that closes the root `CHANGELOG.md` heading, run
   `node tools/cut-spec.mjs <major.minor.patch>` after every other edit.
   `pnpm test` fails until `spec/` holds what the documents say.
2. Tag a commit that holds the cut: `1.2` for 1.2.0, `1.2.1` for a patch. Push
   the tag and `main` in one push:

       git tag -a 1.2 -m "CoffeeJSON 1.2"
       git push --atomic origin main 1.2 <package tags>

   The site serves `/spec/` and `/schema/1.0` from the format tags, and only a
   push to `main` deploys it. After a tag pushed on its own, run
   `gh workflow run deploy-pages.yml --ref main`.
3. When the deploy ends, this prints nothing:

       git show 1.2:docs/schema/coffeejson-1.0.schema.json > /tmp/cj-schema
       curl -s https://coffeejson.org/schema/1.0 | cmp - /tmp/cj-schema

   Do the same for `coffeejson-1.0.authoring.schema.json` and
   `/schema/authoring/1.0`.

## The release pages

Each tag gets a GitHub release, once the tag is pushed. Its notes are that
version's changelog section without the `## [<version>]` heading: the root
`CHANGELOG.md` for a format tag, the package's own for a package tag. In the
format's notes, make each relative link absolute, under
`https://github.com/coffeejson-org/coffeejson/blob/<tag>/`.

    gh release create <package tag> --verify-tag --latest=false \
      --title "@coffeejson/<package> <version>" --notes-file <notes>
    gh release create <format tag> --verify-tag --latest \
      --title "CoffeeJSON <major.minor>" --notes-file <notes>

Only a format release is marked latest.

## The agent skills

The plugin in `plugins/coffeejson/` has its own semver, apart from the format
and the packages. A push that changes the plugin raises `version` in both
manifests. A format release reads the skills for claims it changed;
`pnpm test` checks their paths, section names and version statements.
