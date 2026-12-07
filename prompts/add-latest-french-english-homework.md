# Saved prompt: Add latest French/english homework

**Trigger phrases:** "Add latest French homework", "Add latest English homework", "Add latest French/english homework", or a new homework attachment for InClass.

**Goal:** Add the new assignment to InClass as a separately dated and fully tested school lesson, supported by a curated A4 child worksheet and separate parent guide. Do the work in the current interaction without unnecessary confirmation. Preserve every historical lesson, version, score and parent review.

## 1. Establish the school source of truth

- Read every attached screenshot/page, PDF, document or supplied URL, plus the latest relevant InClass repository instructions and previous homework packs.
- Record teacher, class, subject, date, submission deadline, exact question wording, supporting charts, vocabulary, official assessment structure, physical-book work, and the teacher's stated expectations.
- Preserve the original source and the *exact school task* independently of the new teaching or mock questions. Never invent missing pages or school questions, and mark genuine ambiguities explicitly.
- Distinguish what is teacher-authored, what is an inference and what is optional InClass-created teaching or practice.
- Determine whether a new pack or a version of an existing pack is appropriate; retain prior versions and links.

## 2. Run the first-principles prerequisite audit

For **every new term, symbol, rule, technique and assumed prerequisite**, teach at a Year 5-accessible level. Do not assume understanding because a term appears in the school's homework or in an older lesson.

Answer six questions for every major concept:
1. What is it? Explain unfamiliar terminology.
2. Why does it exist? What purpose or problem does it address?
3. How does it work? Show worked examples, visuals, comparisons and non-examples.
4. How does it fit? Position it among alternatives or neighbouring concepts without unnecessarily teaching them in depth.
5. When and why would we use it? How do we recognise the right rule?
6. Can Sai use it independently? Ask a new transfer or explanation question not directly taught.

Teaching sequence: **meaning → purpose → model → guided practice → independent retrieval → exact school task/assessment → unfamiliar transfer → delayed retrieval**. Keep a short diagnosis only when useful.

For French, explicitly combine pronunciation and listening, meaning, grammar, sentence construction, reading, handwriting and spelling; compare with English when it illuminates the idea. Use audio alongside each item, explain pronouns, articles, forms, tenses, agreements and accents when relevant, and support iPad Pencil/Scribble without automatically treating transcription mistakes as linguistic mistakes.

For English, distinguish letters from speech sounds; teach word meanings, spelling patterns, exceptions, precise vocabulary and context; scaffold written explanations using evidence and effect when relevant. Do not force a word into a rule it does not follow.

## 3. Clearly separate three layers

- **Required school homework:** prominent and faithful to the teacher, including exact item counts and directions. Keep physical-book and Teams submission instructions visible. If test questions are unknown, InClass questions are labelled *mock*, never official.
- **Conceptual understanding:** explain why, with short checks such as "what changes?", "what stays the same?", "which rule applies?" and constructive feedback on misconceptions.
- **Optional connections and transfer:** enrichment must never inflate the mandatory work.

Each lesson should make three meaningful, clearly optional connections:
- **Backward:** retrieve previously learnt material in the new context.
- **Forward:** show a small, correct building block for future topics.
- **Cross-topic:** combine language sound, grammar, vocabulary, reading, writing or reasoning.

At least one activity should demand an independently created unfamiliar solution, not rehearsed repetition. Recombine known words and structures, as with animals + *avoir* + *être* + opinions.

## 4. Practice, evidence, adaptive learning and marking

- Provide appropriate listening/speaking, recognition, guided transformation, independent writing and a faithful school-format test.
- For key items, record first-attempt correctness separately from retries, hints, adult help and corrected answers.
- Keep **school recall**, **conceptual explanation**, **unseen transfer** and **paper work** separate in saved learner-scoped data and parent summaries.
- Mark exact spelling/accents when school requires it, but accept legitimately equivalent responses when meaning is tested. Never claim automatic correctness for free writing using only a substring check.
- Give constructive explanation on wrong answers, allow retries, and protect any independent test from premature answer revelation.
- Adapt repetition to evidence of uncertainty rather than a preset quota. Where feasible revisit at 1, 3 and 7 days. Distinguish accuracy, independence, retention and transfer.
- Surface not-attempted work, repeated misconceptions, prompts needed and actionable next practice in the parent view.

## 5. Always build paper alternatives

Read `docs/PAPER_WORKSHEET_STANDARD.md`. Add an **ID-specific** worksheet entry in `worksheets/worksheet-builder.js`, and include its data script in `worksheets/print.html`. Create a readable, printable **A4, single-sided child worksheet with real handwriting space** and a **separate parent marking/answer guide**. Preserve the school item wording, required test structure, prerequisite explanation, worked example, why/how tasks, optional transfer and three connections.

Use a clean print layout with no clipping, truncated accents, accidentally exposed test answers, or needless ink. Keep adult-entered paper results apart from automatically marked interactive results. For an original sheet pasted into an exercise book, printouts are additional revision, **not** a substitute for the physical book task unless the teacher explicitly permits.

## 6. Implement in existing InClass structure

Before editing, read `AGENTS.md`, the canonical Apps Version Lab contract and PWA contract. Reuse the app's existing lesson, pronunciation, auth, notes, data, worksheet and shared PWA facilities.

- Give the new pack a unique, stable date-based ID and complete source metadata.
- Keep all previous packs, alternate versions, scores and lessons intact.
- Implement a concise, usable mobile-friendly UI with clear buttons, explanations and optional sections, rather than duplicate infrastructure.
- Keep source, lesson, child printout, parent answer guide, progress UI and navigation consistent.
- Do not make unrelated edits to App Monitor, other apps or their workers.
- Follow normal `main`/publication workflow and Version Lab requirements. Do not use new branches or repeated approvals without a specific reason.
- Provide a *direct lesson link* with `?lesson=<packId>` as well as direct child and parent worksheet URLs.

## 7. Mandatory automated and browser QA

- Check exact school item count, wording, correct forms, assessment split and date; test all expected answers, incorrect/confusable answers and valid alternatives.
- Run syntax, lesson marking tests, previous regression tests, paper audits and real Chromium rendering of both child and adult PDFs, plus relevant mobile and shared PWA tests.
- Verify navigation, inputs, pronunciation buttons, accents, hints, retries, progress, parent review and offline resource updating.
- Record any failures and fix/re-run. Check GitHub Actions publication/deployment instead of equating a pushed commit with a successful release.
- Do not claim physical iPad, microphone, Firebase/cloud sync or Teams hand-in was tested without actual evidence.

## 8. Report briefly

Only once implementation and verifications have been performed, report: **what school set**, **the deadline**, **the teaching and meaningful connections added**, **direct lesson/worksheet/parent links**, **what passed**, and **precise unfinished/untested limitations**.

Before calling a lesson complete, ask: **Could an intelligent Year 5 learner meeting these ideas for the first time explain their terminology, purpose, workings, alternatives and independently apply them to an unseen example?** If not, improve the teaching first.

This Markdown file is the canonical reusable prompt for InClass. It is a repository-stored prompt; it is not a claim that ChatGPT's app-level Saved Prompts UI was configured.
