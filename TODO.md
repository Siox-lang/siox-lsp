# LSP follow-ups

Remaining extensions for the synchronous compiler-backed server.

- Refresh the pinned compiler and matching `core/`/`std/`, adapting semantic
  queries and hover types to the current API. The 2026-10-13 corpus check has
  diagnostic parity for all 246 files, but the old locked compiler cannot
  analyze 16 of them cleanly. This is not a server diagnostic mismatch.
- Corpus findings (2026-10-06): upstream metadata analysis rejects the generic
  cast in `generic_standalone_test.siox` with E-P017, unlike native test compilation.
  Preserve/report compiler diagnostics; fix the compiler query rather than
  suppressing the error in the server.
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
