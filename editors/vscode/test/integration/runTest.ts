// Starts VS Code with the extension and a scratch workspace, and runs suite.ts in it.
//
//   SIOX_LSP  the server binary   (default: target/debug/siox-lsp of this repository)
//   SIOX_STD  the matching std    (default: ../siox/std beside this repository, as the
//                                  server's own tests)
//   VSCODE_VERSION                (default: 1.140.0)
//   SIOX_EXTENSION  an unpacked .vsix's `extension` folder, to test what was packaged
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { runTests } from "@vscode/test-electron";

async function main(): Promise<void> {
    const extension = path.resolve(__dirname, "../..");
    const repository = path.resolve(extension, "../..");
    const server = path.resolve(process.env.SIOX_LSP ?? path.join(repository, "target/debug/siox-lsp"));
    const std = path.resolve(process.env.SIOX_STD ?? path.join(repository, "../siox/std"));
    if (!fs.existsSync(server)) {
        throw new Error(`no server at ${server}: run cargo build, or set SIOX_LSP`);
    }
    if (!fs.existsSync(path.join(std, "prelude.siox"))) {
        throw new Error(`no standard library at ${std}: set SIOX_STD (see the README)`);
    }

    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "siox-vscode-"));
    const workspace = path.join(scratch, "workspace");
    fs.cpSync(path.join(extension, "test/integration/fixtures"), workspace, { recursive: true });
    fs.mkdirSync(path.join(workspace, ".vscode"));
    // As in a project that was built before: Wafer's file is written into a directory that exists.
    fs.mkdirSync(path.join(workspace, "target"));
    fs.writeFileSync(
        path.join(workspace, ".vscode/settings.json"),
        JSON.stringify({ "siox.server.path": server, "siox.std.path": std }),
    );
    try {
        await runTests({
            version: process.env.VSCODE_VERSION ?? "1.140.0",
            extensionDevelopmentPath: path.resolve(process.env.SIOX_EXTENSION ?? extension),
            extensionTestsPath: path.join(__dirname, "suite.js"),
            launchArgs: [
                workspace,
                "--disable-extensions",
                `--user-data-dir=${path.join(scratch, "user-data")}`,
            ],
            // The checked std goes to a cache of this run, not to the user's.
            extensionTestsEnv: { SIOX_CACHE_DIR: path.join(scratch, "cache") },
        });
    } finally {
        fs.rmSync(scratch, { recursive: true, force: true });
    }
}

main().catch((error) => {
    console.error(error);
    process.exit(1);
});
