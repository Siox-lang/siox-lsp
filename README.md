# siox-lsp

Language Server Protocol implementation for
[siox](https://github.com/Siox-lang/sioxc).

The server uses `siox::compiler::Compiler` directly: unsaved source → parse →
resolve → type check → elaboration/IR diagnostics. It never shells out to
`sioxc`, generates native code, or runs the design. The compiler is a Cargo Git
dependency with LLVM disabled; `Cargo.lock` pins its revision.

## Build and run

```bash
git clone git@github.com:Siox-lang/siox-lsp.git
cd siox-lsp
cargo build --locked
```

Run over standard input/output:

```bash
target/debug/siox-lsp --stdio --std /path/to/sioxc/std
```

`--std` accepts the standard-library directory or a compiler checkout (default
`./std`). Its `std/` and sibling `core/` must match the locked compiler revision.
Cargo does not install those language-source libraries beside the binary.
Analysis can read compile-time fixture files through the compiler. Use it on
trusted source; the server is not a sandbox.

To obtain matching libraries in a new sibling checkout, use the same revision
as the server (this is also what CI does):

```bash
rev=$(sed -n 's@source = "git+https://github.com/Siox-lang/sioxc.git#\(.*\)"@\1@p' Cargo.lock)
test -n "$rev"
git init ../siox-lsp-compiler
git -C ../siox-lsp-compiler fetch --depth=1 https://github.com/Siox-lang/sioxc.git "$rev"
git -C ../siox-lsp-compiler checkout --detach FETCH_HEAD
target/debug/siox-lsp --stdio --std ../siox-lsp-compiler/std
```

## First-version features

- Diagnostics on open, change and save, with compiler codes, notes, help and
  related locations; stale diagnostics clear on repair/close.
- Full and incremental unsaved edits, ordered versions and UTF-16 positions,
  including non-BMP text and percent-encoded file paths.
- Hover with resolved identity and checked expression type, including tuples
  and nonzero indexed bounds.
- Go to definition, including std; go to type definition for named values.
- References/highlights within the selected compilation's loaded source set;
  compiler declaration IDs distinguish shadowed names.
- Document outline (structs, views, enums, entity ports, impl members/processes,
  functions, traits, constants and aliases). Flat-symbol fallback for older clients.
- Basic top-level/import/keyword completion; punctuation in comments does not
  change the completion context. Unsupported member/module scopes return no
  guessed suggestions, including when comments separate access tokens.
- Canonical whole-document formatting via the compiler. Comments or source
  errors yield no edit; formatting retains original macros/imports, not expansion
  output. Printer style is fixed, so editor indentation options are not applied.

This is a synchronous first version, not an incremental compiler or package
manager. Each open buffer retains one compilation and each accepted change
recompiles it. Dependencies load from disk; there is no overlay for other
unsaved files, workspace/package index, live dependency watcher or asynchronous
cancellation. Navigation only covers bindings/types the compiler exposes. No
guessed member completions, rename, signature help, semantic tokens, inlay
hints, quick fixes, folding or selection ranges are advertised yet. Only local
`file://` documents are supported. Port/member uses without a compiler-resolved
identity return no definition or references; checked named types can still be
navigated. UTF-16 columns past the line end clamp to that end, while invalid
lines and edits splitting surrogate pairs are rejected. See [TODO.md](TODO.md).
The transport rejects headers over 8 KiB and messages over 64 MiB; malformed
framing terminates the connection rather than guessing where the next frame starts.

Package discovery, dependency resolution, builds and test orchestration belong to
the project tool (Wafer), not the core LSP; no project manifest or build runner is
implemented here. The tool or the client says which libraries a package uses.

## Compiled libraries

The server reads libraries that `sioxc` compiled (`--emit metadata`), and does not
build them. In a Wafer project it needs no settings: `wafer check`, `build` and `test`
write what each package uses to `target/siox-packages.json`, and the server looks for
that file in the directories above a document. Run `wafer check` after a change to a
dependency or to the dependencies of a package.

Without Wafer, or with a target directory elsewhere, the client's
`initializationOptions` name them, in the form of that file. They come first:

```json
{
  "packages": [
    {
      "directory": "/work/app",
      "libraries": [{ "name": "math", "path": "/work/target/debug/deps/libmath.smeta" }],
      "libraryDirectories": ["/work/target/debug/deps"],
      "cfg": ["feature=\"fast\""]
    }
  ]
}
```

- They are `sioxc`'s `--extern math=…`, `-L dependency=…` and `--cfg` for every
  document below `directory`; the innermost package counts. Only `directory` is
  required, and every path is absolute.
- `workspace/didChangeConfiguration` with `packages` in its `settings` replaces them.
- `workspace/didChangeWatchedFiles` reads the libraries again. The client chooses what
  is watched: `**/*.smeta`.
- Go to definition leads to the source a library was compiled from. Compile it with an
  absolute path: a relative one is taken from the server's working directory.
- The server and `sioxc` must be built from the same compiler revision. A library of
  another one is an error in the document that says so.

`core` and `std` are checked once and kept in `sioxc`'s cache directory
(`~/.cache/siox`; `SIOX_CACHE_DIR` sets another, empty is off). An edit then takes 9 ms
where it took 22 (small programs, release build).
An MCP adapter is likewise a separate repository using the compiler API, not
another transport or endpoint inside this server.

## Verification

```bash
# SIOX_STD defaults to ../siox/std in the test harness, not in the server.
export SIOX_STD=/path/to/sioxc/std
cargo test --locked
cargo clippy --locked --all-targets -- -D warnings
```

Rust tests spawn the binary and check framing/lifecycle, malformed messages,
unsaved diagnostics, Unicode edits, versions, scoped navigation, std navigation,
completion, outlines, and safe/idempotent formatting. These tests use direct LSP
sessions, not editor plugins or GUI automation. Editor-specific packaging and
validation are outside this server-only delivery. CI retrieves libraries at the
exact compiler commit from `Cargo.lock`; no LLVM installation is needed.

To exercise the server against the existing design corpus (no source copies or
on-disk edits), run the opt-in project tests:

```bash
# Defaults to the sibling ../siox-tests checkout.
export SIOX_CORPUS=/path/to/siox-tests
cargo test --locked --test stdio real_ -- --ignored --nocapture --test-threads=1
```

These compare diagnostic codes, severities and ranges with the locked compiler
for every root `.siox` file, check outlines and closing documents, and report
compiler metadata failures separately. Eight designs—FIFO, SPI, SPI/I²C trait
buses, views, UART, RISC-V ALU/decoder and a multi-file namespace example—also
exercise navigation, hover, references, completion, comment-safe formatting,
unsaved error/repair and eight simultaneous open buffers. This tests analysis
and protocol behavior, not native simulation or editor integration. On the
shared development host, launch the command through the compiler checkout's
`scripts/guarded-run.sh` resource guard.

The server-only first-release gate (2026-10-13) uses compiler `3274566` and
matching libraries: 17 regular tests, both opt-in tests (all 246 corpus files
and eight deeper project sessions), strict Clippy and formatting checks pass.
The tests also verify recovery from 2,000 nested source parentheses without a
server crash or diagnostic cascade. The dependency tree has no LLVM backend.

All 246 corpus files match the compiler's diagnostics, outlines and close
behavior; 245 analyze without errors. `nested_custom_operators_test.siox`
reports an upstream constrained-operator output error (E-P003), preserved by
the server and tracked in [TODO.md](TODO.md). Diagnostic parity does not hide
compiler errors or claim successful native simulation. Historical validation
and resolved compatibility findings are recorded in [chat.md](chat.md).
