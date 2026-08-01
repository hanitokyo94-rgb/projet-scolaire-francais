## 2026-07-20T10:49:39Z
The previous iteration for Milestone 4 (Unified i18n) was rejected due to massive TypeScript compilation errors (`npm run check`).

Review feedback from Challengers and Reviewers:
1. `useTranslation()` is not imported in many files where `t` is used.
2. In arrays and maps (e.g. `{["text", "embed"].map(t => ... t("text") ... )}`), the variable `t` is shadowed, causing `TypeError: t is not a function`.
3. Some components pass `_={_}` as a prop, but `_` is no longer destructured from `useTranslation`, causing `_ is not defined`.
4. There are legacy `_("ar", "en")` functions still defined and used in components like `TicketList.tsx`, `TicketOverview.tsx`, and `ImagePreview.tsx`.

Your task is to analyze these failures and formulate a strategy to fix the TypeScript errors across the codebase. Since there are hundreds of errors, you may want to write an AST fix script using `ts-morph` to automatically add imports, rename shadowed variables, and fix the `_={_}` props, or propose an iterative manual fix plan. Provide a concrete handoff document with instructions for the Worker.
