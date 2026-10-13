# LSP follow-ups

Extensions after the server-only first release. Its advertised synchronous
features are verified against the compiler revision pinned in `Cargo.lock`.

- Compiler analysis regression (2026-10-13): `nested_custom_operators_test.siox`
  reports E-P003 because a constrained custom-operator output widens from
  `unsigned[3]` to `unsigned[8]`. All 246 files have diagnostic parity; the
  other 245 analyze without errors. Fix the compiler query rather than
  suppressing its diagnostic in the server.
- Compiler query/cache support before background analysis, cancellation and
  coalescing rapid edits; measure latency and memory on large designs first.
- Loaded-source overlays and dependency invalidation across unsaved buffers;
  package/module discovery belongs to the future project tool.
- Scope/member/import completion and function signatures through semantic APIs,
  not spelling-based approximations.
- Reliable port/field/method reference identities and expansion provenance before
  safe workspace rename, macro expansion views or quick fixes.
- Semantic tokens, signature help/inlay hints, workspace symbols, folding and
  selection ranges when supported by compiler source mappings.
- Comment-preserving compiler formatting before formatting commented source.
- Installation/package tooling for matching `core/` and `std/`; editor distribution
  and Marketplace publication after the client/server packaging is ready.
- Project settings supplied by the future Cargo-like tool through LSP startup/
  configuration; keep package discovery, builds and test orchestration outside
  the language server. Do not invent a competing project manifest here.
- MCP support belongs in a separate repository using the compiler API, not in
  the core LSP. No MCP endpoint is part of this server-only first release.
