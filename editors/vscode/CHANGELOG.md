# Changes

## 0.1.0

The first version.

- The language `siox` for `.siox` files: comments, brackets, closing pairs,
  indentation.
- Highlighting from the compiler's lexer and the language specification.
- Snippets for entities, implementations, processes, tests, structs, enums,
  `match` and `for`.
- The language server `siox-lsp`: diagnostics, hover, definitions, references,
  highlights, outline, completion and formatting; found by `siox.server.path`,
  in the extension's `server` folder, or on `PATH`.
- `siox.std.path`, `siox.packages`, `siox.server.extraArgs`,
  `siox.server.extraEnv`, `siox.trace.server`.
- Commands to restart the server, show its version and open its log; its state
  in the status bar.
- The `$sioxc` problem matcher for tasks.
