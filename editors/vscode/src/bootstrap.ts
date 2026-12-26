// Where the server and the standard library are. No editor API here, so it is tested alone.
import * as path from "node:path";

export type IsFile = (path: string) => boolean;

/** `${workspaceFolder}` and a leading `~/`, then relative to the workspace folder. */
export function expand(value: string, folder: string | undefined, home: string): string {
    if (value === "") {
        return "";
    }
    let result = value.replaceAll("${workspaceFolder}", folder ?? "");
    if (result === "~" || result.startsWith("~/")) {
        result = path.join(home, result.slice(1));
    }
    return folder === undefined ? result : path.resolve(folder, result);
}

export interface ServerQuery {
    /** `siox.server.path`, expanded; empty if unset. */
    configured: string;
    extensionPath: string;
    /** The `PATH` of the environment. */
    searchPath: string | undefined;
    windows: boolean;
    isFile: IsFile;
}

export type Server = { path: string; from: "setting" | "extension" | "PATH" } | { error: string };

/** The setting, then the binary in the extension's `server` folder, then `PATH`. */
export function findServer(query: ServerQuery): Server {
    const name = query.windows ? "siox-lsp.exe" : "siox-lsp";
    if (query.configured !== "") {
        return query.isFile(query.configured)
            ? { path: query.configured, from: "setting" }
            : { error: `siox.server.path names ${query.configured}, which is not a file.` };
    }
    const bundled = path.join(query.extensionPath, "server", name);
    if (query.isFile(bundled)) {
        return { path: bundled, from: "extension" };
    }
    for (const directory of (query.searchPath ?? "").split(query.windows ? ";" : ":")) {
        if (directory !== "" && query.isFile(path.join(directory, name))) {
            return { path: path.join(directory, name), from: "PATH" };
        }
    }
    return {
        error:
            "The siox language server was not found. Build siox-lsp " +
            "(https://github.com/Siox-lang/siox-lsp: cargo build --release) and " +
            "set siox.server.path to the binary, or put siox-lsp on PATH.",
    };
}

/** As the server does it: the directory itself, or a compiler checkout with `std` in it. */
function isStd(directory: string, isFile: IsFile): boolean {
    return (
        isFile(path.join(directory, "prelude.siox")) ||
        isFile(path.join(directory, "std", "prelude.siox"))
    );
}

export interface StdQuery {
    /** `siox.std.path`, expanded; empty if unset. */
    configured: string;
    extensionPath: string;
    /** The server's working directory, where its default `./std` is looked for. */
    folder: string | undefined;
    isFile: IsFile;
}

/** `path` is what `--std` gets; without one the server uses `./std`. */
export function findStd(query: StdQuery): { path?: string; error?: string } {
    if (query.configured !== "") {
        return isStd(query.configured, query.isFile)
            ? { path: query.configured }
            : {
                  path: query.configured,
                  error: `siox.std.path names ${query.configured}, which has no prelude.siox or std/prelude.siox.`,
              };
    }
    const bundled = path.join(query.extensionPath, "server", "std");
    if (isStd(bundled, query.isFile)) {
        return { path: bundled };
    }
    if (query.folder !== undefined && isStd(path.join(query.folder, "std"), query.isFile)) {
        return {};
    }
    return {
        error:
            "No siox standard library: every `use std::…` is an error (E-P011). Set siox.std.path " +
            "to the std directory of sioxc, of the compiler revision the server was built with.",
    };
}
