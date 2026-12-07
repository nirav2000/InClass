# AI / coding-agent instructions

This app uses the shared Apps Version Lab. Read and obey https://nirav2000.github.io/Apps/version-lab/AI_AGENT_CONTRACT.md. Do not implement or maintain local versioning, snapshots or Version Lab UI.

## Shared PWA adoption (mandatory)

- Read the canonical [Apps PWA v1 installation contract](https://github.com/nirav2000/Apps/blob/main/pwa/v1/INSTALLATION.md) before changing Home Screen install behaviour.
- Do **not** implement app-local installation/update policy or add a second overlapping service worker.
- InClass identity/configuration is `pwa.config.json`, and its shared SVG icon source is generated with `Apps/pwa/v1/icon-factory.mjs`.
- Use the existing `.github/workflows/pwa-assets.yml` to generate Apple 180, PWA 192/512, maskable 512, favicon and manifest. Run `tests/pwa-assets.test.mjs` and existing lesson tests before accepting generated changes.
- Preserve earlier homework and all learning data; shared PWA adoption must not modify lesson content.
- App Monitor's PWA audit is a public-file check, **not** proof of iPhone/iPad Home Screen installation. Record physical-device testing separately.

## Printed homework option (mandatory for every new lesson)

Read and obey [the paper worksheet standard](docs/PAPER_WORKSHEET_STANDARD.md) before adding any lesson to `window.INCLASS_WEEKS`. Every version needs a **curated** A4, single-sided child worksheet with clear writing space and a **separate adult answer/marking guide**. Preserve the exact teacher assignment and its source, add clear term/prerequisite explanations and independent why/how questions, unseen transfer, and backward/forward/cross-topic connections. Register the pack's ID in `worksheets/worksheet-builder.js`, load the data in `worksheets/print.html`, precache it with the **existing** shared service worker, and run the mandatory `tests/worksheets.test.mjs` plus lesson/PWA regressions. Do not declare a new homework lesson complete unless both modes render legibly and its worksheet audit passes. Keep paper results separate from interactive test results.

## Canonical new-homework workflow (mandatory)

When asked to **add latest French homework**, **add latest English homework**, or **add latest French/english homework**, first read and execute [the approved saved prompt](prompts/add-latest-french-english-homework.md). Preserve the school worksheet and source, audit prerequisites, reuse previous learning, supply an interactive lesson and curated child/parent paper worksheets, test their marking and layout, and verify deployment. A GitHub-stored prompt is not the same as configuring a ChatGPT Saved Prompt shortcut.
