# Coordination log

## 2026-10-06 — Codex — compiler-backed first LSP

The existing main branch contains an invocation-only stub. Own the LSP stdio
transport, document synchronization, compiler adapter, editor features and
protocol tests in this repository. Reuse `siox::compiler` with in-memory input
and LLVM disabled; update Cargo's compiler lock to the published revision.
Implement live structured diagnostics, hover, definition/type navigation,
references/highlights, document symbols, basic completion and comment-safe
formatting. Verify framed stdio sessions and a headless Neovim client. Do not
change compiler syntax or introduce package discovery/incremental compilation.
The compiler's current documentation lists features that were never present
in this stub; reconcile those claims after verification. Preserve unrelated
compiler AGENTS/chat/.codex changes. No push without a fresh request.

## 2026-10-06 — Codex — server-only completion gate

The user explicitly removes VS Code/Neovim work from scope: focus on a working
server. Own the existing adapter/protocol tests and server-only CI/README.
Remove the uncommitted editor client prototype and editor smoke tests from
this delivery; keep direct framed binary tests as the integration boundary.
Do not change compiler syntax or pipeline. Builds remain in the compiler repo's
guarded services after the verified OOM containment fix. Audit every advertised
capability, document first-version limits, then commit only owned LSP changes.

## 2026-10-06 — Codex — server sign-off

Final guarded job siox-job-3000-1791315418494705615-3652265.service is terminal:
SubState=exited, Result=success, ExecMainStatus=0, MemoryPeak=272818176 bytes.
It fetched the exact published compiler revision from Cargo.lock
(53173bc679d639cfdfe31ffdb07eea4f9c3c9fcf), used that checkout's core/std,
and passed cargo +1.90 build/test/clippy --all-targets -D warnings/fmt --check.
All 14 tests pass: four framing/UTF-16 tests and ten real stdio binary sessions.
The dependency tree contains neither inkwell nor llvm-sys. Tested binary hash:
fbe9f36cede97fb8549b8bb4f4564c94229bf76902a3886348c2b5c88e3d68fc.

Capability audit: transport/lifecycle and malformed requests recover correctly;
unsaved full/incremental edits are atomic, sequential, versioned and UTF-16;
compiler errors, warning codes/help and secondary locations are retained;
repair/close clears stale diagnostics without erasing another open buffer.
Resolved declaration IDs drive local/std/qualified definitions, typed hover,
named-type navigation, shadow-safe references/highlights and flat/hierarchical
outlines. Structs, views, traits, entity ports and named processes are covered.
Completion uses compiler declarations/imports/token spellings, avoids comments
and literals, and handles multibyte prefixes. Compiler formatting is idempotent,
keeps macros and declines comments/error source. CLI errors stay off stdout;
both std-directory and compiler-checkout roots work. No language pipeline fork.

The published resolver does not identify port/member uses for definition;
return null rather than invent a spelling-based binding. Port type navigation
and outlines do work. README/TODO explicitly retain synchronous recompilation,
disk-loaded dependencies, no unsaved dependency overlay/index/cancellation,
comment-preserving formatting and broader semantic queries as follow-ups.
Editor packaging/testing is outside scope per the user's latest instruction.
Only owned server, tests, dependency lock, docs and server-only CI are committed;
no push without a fresh request. Compiler docs are reconciled separately.

## 2026-10-06 — Codex — test the server on existing projects

Own opt-in corpus/project tests in tests/stdio.rs, reusing its existing framed
client. Use the actual sibling siox-tests checkout, not copied source projects.
Check all entries against compiler metadata diagnostics, then exercise FIFO,
SPI, SPI/I2C trait buses, views, UART, RISC-V ALU/decoder and the multi-file
namespaced-identity design. Probe outlines, hover/navigation/references,
comment-safe formatting, unsaved error/repair and simultaneous open buffers.
Do not modify project files, production server/compiler code or editor clients.
Run checks in bounded services and log findings before a test-only commit.

## 2026-10-06 — Codex — real-project server test results

Final guarded job siox-job-3000-1791321379313078361-3708534.service completed:
SubState=exited, Result=success, ExecMainStatus=0, MemoryPeak=257298432 bytes.
Passed 14 regular tests, both opt-in real-project tests, Clippy with warnings
denied, fmt --check, and graphify AST-only update (137 nodes, 302 edges).
The actual sibling corpus remains clean; no copied designs or on-disk edits.

All 225 entry files matched the locked compiler's diagnostic codes/severities/
ranges and supported outlines/close. 224 analyzed without errors. Metadata
analysis of generic_standalone_test.siox reports E-P017 at the generic cast
wide = unsigned[N](a). This is not a server-only false positive: the independent
compiler metadata request produces it too. Earlier native corpus gate
siox-job-3000-1791315097756155865-3634889.service ran this design successfully
and passed all 225 entries. Track the analysis-path discrepancy upstream, not
by discarding a compiler diagnostic in the adapter.

FIFO, SPI, SPI/I2C trait buses, views, UART, RISC-V ALU/decoder and namespaced
identity passed resolved local/external navigation, hover, references/highlights,
outlines, ordinary code completion, comment-safe formatting, incremental unsaved
error insertion/full repair and close isolation with eight buffers open. Final
warm opens ranged 99–193 ms; corpus parity took about 57 seconds for two analyses
per entry. UART additionally exposes a completion-context bug: a preceding
comment ending in '.' suppresses keywords at the next module line. The test
logs that known limitation separately; completion after the module works.

README records reproduction and results; TODO records both findings. These
are analysis/protocol checks, not new native simulation or editor testing.
Production binary SHA256 is unchanged:
fbe9f36cede97fb8549b8bb4f4564c94229bf76902a3886348c2b5c88e3d68fc.
No compiler/server production edits or new dependencies; no push requested.

## 2026-10-13 — Codex — comment-aware completion context

Own the completion context in src/analysis.rs and framed stdio regressions.
Use compiler tokens rather than raw text to distinguish member/module access
from punctuation in comments; retain no-completion behavior inside comments
and literals and for unsupported member/module scopes. Turn the existing UART
project observation into an assertion, then update TODO/README. The future
Cargo-like project tool may supply LSP settings but build/package/test
orchestration stays outside this server. No compiler pipeline, dependency,
editor client or project-tool implementation changes; no push requested.

Verification: baseline474065 reproduced missing UART-boundary suggestions.
After the fix,477188 exited/success/0, peak414531584 bytes:15 regular tests,
strict all-target Clippy/fmt and all8 existing project sessions passed. The12
completion contexts cover comments, CRLF/Unicode, literals and actual access
boundaries. Job479605 exited/success/0, peak254025728:all246 corpus files match
compiler diagnostics/outlines/close;16 have metadata errors with the unchanged
53173bc compiler lock, not adapter mismatches. Track dependency/API refresh
separately rather than suppressing diagnostics. Graphify AST-only refresh
completed (140 nodes/313 edges); no compiler, corpus or editor changes.
Completion estimate:comment-aware completion task100%; the broader LSP roadmap
still needs compiler refresh, semantic queries, overlays and background analysis.
Commit only these owned adapter/tests/docs changes; no push without a request.

## 2026-10-13 — Codex — server-only release compatibility gate

The user defines finalization as a server-only first release, not every future
editor feature. Refresh the compiler Git lock to published main3274566 and
adapt the adapter to its checked type API (array bounds and tuples), then
verify current syntax through framed sessions, all advertised capabilities
and both opt-in corpus/project gates. Preserve compiler-owned regressions as
diagnostics, not adapter suppressions. Do not change compiler/stdlib/corpus.
MCP is a separate repository/follow-up sharing the compiler API, not an LSP
transport or package/build/test orchestration feature. No push requested.

Updated Cargo.lock to3274566. Array hover now preserves nonzero lower bounds
and tuple hover includes singleton commas; no compiler changes were required.
Job502402 is terminal exited/success/0, peak172617728 bytes:17 regular tests,
strict all-target Clippy/fmt, both opt-in tests, all246 diagnostic/outlines/close
comparisons and all8 deeper project sessions pass. Current compiler eliminates
the previous16-file compatibility gap except for nested_custom_operators_test,
whose E-P003 is reproduced independently and preserved in LSP diagnostics.
New stdio regressions verify tuple/range hover and2000-level malformed-source
recovery with exactly1 nesting diagnostic, repair and subsequent completion.
Dependency tree has neither inkwell nor llvm-sys. README records matching-library
startup, current validation and separate MCP/project-tool boundaries. TODO now
contains post-release extensions and the actual remaining compiler finding.

First-release completion audit: framing/lifecycle are covered by protocol units
and lifecycle_and_malformed_requests_recover; sync/save/version/Unicode and
diagnostic isolation by unsaved/related/closing/warning stdio tests; all advertised
navigation/hover/references/outlines/completion by navigation/hardware/flat/type
tests and8 project sessions; safe original-source formatting by its dedicated
test. CLI/library-root startup is covered by cli_arguments, with exact compiler
checkout3274566 verified. Final509952 exited/success/0, peak59248640:locked build,
Clippy/fmt and Graphify refresh pass (143 nodes/328 edges). Binary SHA256:
7eb7e71354c5edfd61cf9f0507484dee8e1be1140927f6dbae60e6a01c2b8381.
Completion estimate:server-only first release100% of advertised scope, backed
by17 regular tests,2 opt-in tests and reproducible matching-library instructions.
This is not completion of the post-release TODO or a compiler correctness claim.
No editor/MCP/package-manager implementation or GitHub push was performed.

## 2026-12-25 - Bob: compiled libraries (`feat/compiled-libraries`)

- The compiler is at current `main`; type names follow the language (`unsigned<8>`,
  `sfixed<8, 4>`), and ports lead to their declaration. All 271 files of siox-tests have
  the compiler's diagnostics, `nested_custom_operators_test` included.
- `settings.rs`: the compiled libraries of each package, from the client's options.
- `core` and `std` come from `sioxc`'s cache directory: 9 ms for an edit, was 22.
- A document keeps its own text. It was taken from the compilation, which has none when
  it fails early, as with a library that is missing: the next edit applied to nothing.
- Needs a compiler with `compiler::cache_directory` (sioxc `feat/library-readers`).
Completion estimate: 100% of the server's side; Wafer does not write the settings yet.

## 2026-12-25 - Bob: no settings in a Wafer project (`feat/wafer-packages`)

- The server reads `target/siox-packages.json` above a document, which Wafer writes in
  every build (its branch `feat/editor-packages`), if the client says nothing.
Completion estimate: 100%.
