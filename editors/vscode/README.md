# siox for Visual Studio Code

Support for the [siox](https://github.com/Siox-lang/sioxc) hardware description
language: highlighting, snippets, the compiler's problems in the editor, and the
[siox-lsp](https://github.com/Siox-lang/siox-lsp) language server.

## What works

| | |
| --- | --- |
| Highlighting | Keywords and operator words, `#[…]` directives, `attr` metadata, types and their `<…>` arguments, `::` paths and attribute reads (`clk::event`, `x::length`), macros, character literals, format placeholders, `x"AB_CD"` bit strings, `0xFF` / `0b1010` / `1_000` numbers and their suffixes (`10ns`), labels, and the names that declarations introduce. |
| Editing | Comments, brackets, closing of `"` and of `'1'` character literals, indentation, `// region` folding. |
| Snippets | `entity`, `impl`, `process`, `clocked`, `test`, `struct`, `enum`, `match`, `for`. |
| Diagnostics | The compiler's errors and warnings with their codes (`E-P003`), notes and help, as you type. |
| Navigation | Hover with the checked type, go to definition (also into `std`), go to type definition, find references, highlights of a name, the outline. |
| Completion | Names of the module, imports and keywords. |
| Formatting | *Format Document* through the compiler's printer. |
| Tasks | The `$sioxc` problem matcher for the output of `sioxc`. |

The language features are the server's. It does not offer rename, signature help,
semantic highlighting, inlay hints, quick fixes, workspace symbols or lenses to run
a test, so neither does this extension. A document with comments or with errors is
not formatted, and member completion (`x.`) gives nothing. The server reads the
other files of a program from the disk: save them to have them seen.

## Requirements

The server and the standard library are not part of the extension yet.

1. Build the server: `cargo build --release` in a checkout of
   [siox-lsp](https://github.com/Siox-lang/siox-lsp). No LLVM is needed.
2. Get the `std` and `core` directories of `sioxc` at the compiler revision the
   server was built with; the server's README has the commands.
3. Tell the extension where they are:

```json
{
    "siox.server.path": "~/siox-lsp/target/release/siox-lsp",
    "siox.std.path": "~/siox-lsp-compiler/std"
}
```

Without `siox.server.path` the extension uses `server/siox-lsp` in its own folder
if there is one, then `siox-lsp` on `PATH`. Without `siox.std.path` it uses the
`std` beside such a server, and else the server looks for `std` in the workspace
folder; if there is none, every `use std::…` is the error E-P011 and the
extension says so.

## Settings

| Setting | |
| --- | --- |
| `siox.server.path` | The `siox-lsp` binary. |
| `siox.server.extraArgs` | Arguments after `--stdio` and `--std`. |
| `siox.server.extraEnv` | Environment variables for the server, for example `SIOX_CACHE_DIR`. |
| `siox.std.path` | The standard library, passed as `--std`: the `std` directory or a compiler checkout. |
| `siox.packages` | The compiled libraries of each package, see below. |
| `siox.trace.server` | `messages` or `verbose`: how much of the protocol is traced when the log level of the *siox Language Server* output channel is *Trace*. |

`${workspaceFolder}` and a leading `~/` are replaced in the paths. A change to
the server or the standard library takes effect when the server starts again;
the extension offers to do that.

Commands: **siox: Restart Server**, **siox: Show Server Version**, **siox: Open
Logs**. The item `siox` in the status bar shows whether the server runs; a click
opens its log.

### Packages and compiled libraries

In a Wafer project nothing is to be set:
`wafer check`, `build` and `test` write `target/siox-packages.json`, the server
finds it in the directories above a document, and the extension tells the server
when that file or a compiled library (`*.smeta`) changes. The editor's file
watcher can miss a file that is written in the same instant as its new `target`
directory; the next build, an edit or *siox: Restart Server* brings it in.

Without Wafer, `siox.packages` says the same in the same form:

```json
{
    "siox.packages": [
        {
            "directory": "${workspaceFolder}",
            "libraries": [{ "name": "math", "path": "${workspaceFolder}/target/libmath.smeta" }],
            "libraryDirectories": ["${workspaceFolder}/target/deps"],
            "cfg": ["feature=\"fast\""]
        }
    ]
}
```

These are `sioxc`'s `--extern`, `-L dependency=` and `--cfg` for the documents
below `directory`. A change reaches the running server at once. An entry that is
wrong (a path that is not absolute, a missing `directory`) is named in a message
and left out.

## Building with `sioxc`

The extension does not build or run designs: that is `sioxc`'s work and, for
packages, Wafer's. To see the compiler's problems in the *Problems* view, give a
task the `$sioxc` problem matcher in `.vscode/tasks.json`:

```json
{
    "version": "2.0.0",
    "tasks": [
        {
            "label": "sioxc: build the tests of this file",
            "type": "process",
            "command": "sioxc",
            "args": [
                "--std", "/path/to/sioxc/std",
                "--test", "${file}",
                "-o", "${fileDirname}/${fileBasenameNoExtension}.tests"
            ],
            "group": "build",
            "problemMatcher": "$sioxc"
        }
    ]
}
```

## Restricted Mode

The server reads the files of a workspace and is not a sandbox, so it does not
start in a workspace that is not trusted. Highlighting and snippets work there.

The extension sends nothing over the network and collects no data.

## Development

The extension is in `editors/vscode` of the server's repository. It is built
and tested with [Bun](https://bun.sh) and Node.js:

```bash
bun install --frozen-lockfile
bun run test:light          # build, type check, unit tests, grammar tests
SIOX_STD=/path/to/sioxc/std xvfb-run -a bun run test    # and VS Code with the real server
bun run package             # siox-0.1.0.vsix
```

`bun run test` needs the server (`cargo build` in the repository, or `SIOX_LSP`)
and the matching `std` (`SIOX_STD`). It downloads VS Code once into
`.vscode-test`; `xvfb-run` is for a machine without a display.

- `test/unit`: where the server and the standard library are found, the check
  of `siox.packages`, and `$sioxc` against what the compiler prints.
- `test/grammar/assert`: scopes asserted case by case; `test/grammar/snap`:
  programs of the [siox-tests](https://github.com/Siox-lang/siox-tests) corpus
  with their highlighting recorded. After a deliberate change to the grammar:
  `bunx vscode-tmgrammar-snap -u "test/grammar/snap/*.siox"` and read the diff.
- `test/integration`: diagnostics, hover, definition, outline, formatting, the
  snippets, `siox.packages`, `target/siox-packages.json` and a restart, in a
  running editor.

To install the package: `code --install-extension siox-0.1.0.vsix`, or
*Extensions: Install from VSIX…*.

## Licence

MIT or Apache-2.0, at your option.
