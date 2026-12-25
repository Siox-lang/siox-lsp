# LSP follow-ups

Extensions after the server-only first release. Its advertised synchronous
features are verified against the compiler revision pinned in `Cargo.lock`.

- Compiler query/cache support before background analysis, cancellation and
  coalescing rapid edits; measure latency and memory on large designs first.
- Loaded-source overlays and dependency invalidation across unsaved buffers;
  package/module discovery belongs to the project tool (Wafer).
- Scope/member/import completion and function signatures through semantic APIs,
  not spelling-based approximations.
- Reliable port/field/method reference identities and expansion provenance before
  safe workspace rename, macro expansion views or quick fixes.
- Semantic tokens, signature help/inlay hints, workspace symbols, folding and
  selection ranges when supported by compiler source mappings.
- Comment-preserving compiler formatting before formatting commented source.
- Installation/package tooling for matching `core/` and `std/`; editor distribution
  and Marketplace publication after the client/server packaging is ready.
- Wafer writing the `packages` settings (README, "Compiled libraries"); keep package
  discovery, builds and test orchestration outside the language server. Do not
  invent a competing project manifest here.
- MCP support belongs in a separate repository using the compiler API, not in
  the core LSP. No MCP endpoint is part of this server-only first release.
