# Learning more about Effect

This repository uses the Effect Typescript library.

Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.

If you need to learn more about particular Effect apis and concepts that the
guide doesn't cover, search through the source code in `node_modules/effect/src`.

# Learning more about Angular

The Console's page (`apps/console/src`) and the design system
(`libs/design-system`) are written in Angular and compiled by
`@push-based/vite-plugin-ngp`. There's no Angular CLI and no `angular.json`.

Before writing any Angular code, load the `angular-developer` skill in
`.claude/skills`. The plugin's docs are at
https://push-based.github.io/vite-plugin-ngp/llms.txt.

The page's bundle holds no Effect: it imports only types and constants from
`office-domain/wire`. Effect belongs in `src/app/dev`, the fake Worker for tests
and `vp dev --mode fake`.

# No code comments

Don't add comments in productions code. The code must be self documenting.

Additional required information should be documented in the test cases or in proper docs.
