import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import { test } from "node:test";
import { expand, findServer, findStd } from "../../src/bootstrap";
import { packages } from "../../src/config";

const files = (...present: string[]) => (candidate: string) => present.includes(candidate);
const query = { extensionPath: "/ext", searchPath: "/usr/bin:/opt/siox/bin", windows: false };

test("the setting comes before the extension's server and PATH", () => {
    const isFile = files("/my/siox-lsp", "/ext/server/siox-lsp", "/usr/bin/siox-lsp");
    assert.deepEqual(findServer({ ...query, configured: "/my/siox-lsp", isFile }), {
        path: "/my/siox-lsp",
        from: "setting",
    });
});

test("a setting that names no file is an error, not a silent fallback", () => {
    const isFile = files("/ext/server/siox-lsp", "/usr/bin/siox-lsp");
    const found = findServer({ ...query, configured: "/gone/siox-lsp", isFile });
    assert.match("error" in found ? found.error : "", /siox\.server\.path names \/gone\/siox-lsp/);
});

test("the extension's server comes before PATH", () => {
    const isFile = files("/ext/server/siox-lsp", "/usr/bin/siox-lsp");
    assert.deepEqual(findServer({ ...query, configured: "", isFile }), {
        path: "/ext/server/siox-lsp",
        from: "extension",
    });
});

test("PATH is searched in order, with .exe on Windows", () => {
    assert.deepEqual(
        findServer({ ...query, configured: "", isFile: files("/opt/siox/bin/siox-lsp") }),
        { path: "/opt/siox/bin/siox-lsp", from: "PATH" },
    );
    const windows = findServer({
        configured: "",
        extensionPath: "C:\\ext",
        searchPath: "C:\\bin;D:\\tools",
        windows: true,
        isFile: (candidate) => candidate === path.join("D:\\tools", "siox-lsp.exe"),
    });
    assert.deepEqual(windows, { path: path.join("D:\\tools", "siox-lsp.exe"), from: "PATH" });
});

test("no server anywhere says how to get one", () => {
    const found = findServer({ ...query, configured: "", searchPath: undefined, isFile: files() });
    assert.match("error" in found ? found.error : "", /siox\.server\.path.*PATH/);
});

test("the standard library: setting, beside the extension's server, the workspace's std", () => {
    const base = { extensionPath: "/ext", folder: "/work" };
    // A compiler checkout is as good as its std directory, as for the server.
    assert.deepEqual(
        findStd({ ...base, configured: "/sioxc", isFile: files("/sioxc/std/prelude.siox") }),
        { path: "/sioxc" },
    );
    assert.deepEqual(
        findStd({ ...base, configured: "", isFile: files("/ext/server/std/prelude.siox") }),
        { path: "/ext/server/std" },
    );
    // The server's own default, `./std`: nothing is passed.
    assert.deepEqual(findStd({ ...base, configured: "", isFile: files("/work/std/prelude.siox") }), {});
    assert.match(findStd({ ...base, configured: "", isFile: files() }).error ?? "", /siox\.std\.path/);
    const wrong = findStd({ ...base, configured: "/empty", isFile: files() });
    assert.equal(wrong.path, "/empty");
    assert.match(wrong.error ?? "", /\/empty, which has no prelude\.siox/);
});

test("paths in settings: ${workspaceFolder}, ~/ and relative to the workspace", () => {
    assert.equal(expand("${workspaceFolder}/bin/siox-lsp", "/work", "/home/u"), "/work/bin/siox-lsp");
    assert.equal(expand("~/sioxc/std", "/work", "/home/u"), "/home/u/sioxc/std");
    assert.equal(expand("tools/siox-lsp", "/work", "/home/u"), "/work/tools/siox-lsp");
    assert.equal(expand("/abs/siox-lsp", undefined, "/home/u"), "/abs/siox-lsp");
    assert.equal(expand("", "/work", "/home/u"), "");
});

test("siox.packages: what the server would refuse is left out and named", () => {
    const same = (text: string) => text;
    const good = {
        directory: "/work/app",
        libraries: [{ name: "math", path: "/work/target/libmath.smeta" }],
        libraryDirectories: ["/work/target/deps"],
        cfg: ['feature="fast"'],
    };
    assert.deepEqual(packages([good], same), { packages: [good], errors: [] });
    assert.deepEqual(packages([{ directory: "/work/app" }], same).packages, [
        { directory: "/work/app", libraries: [], libraryDirectories: [], cfg: [] },
    ]);
    assert.deepEqual(packages(undefined, same), { packages: [], errors: [] });

    const checked = packages(
        [
            good,
            { directory: "app" },
            { libraries: [] },
            { directory: "/a", libraries: [{ name: "m", path: "m.smeta" }] },
            { directory: "/b", cfg: "fast" },
            "text",
        ],
        same,
    );
    assert.deepEqual(checked.packages, [good]);
    assert.deepEqual(checked.errors, [
        "siox.packages[1].directory: app is not an absolute path",
        "siox.packages[2].directory is not a string",
        "siox.packages[3].libraries[0].path: m.smeta is not an absolute path",
        "siox.packages[4].cfg is not a list",
        "siox.packages[5] is not an object",
    ]);
    // `${workspaceFolder}` makes a path absolute before it is checked.
    const expanded = packages([{ directory: "${workspaceFolder}/app" }], (text) =>
        expand(text, "/work", "/home/u"),
    );
    assert.equal(expanded.packages[0]?.directory, "/work/app");
});

test("$sioxc matches the compiler's diagnostics", () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "../../package.json"), "utf8"));
    const [headline, location] = manifest.contributes.problemMatchers[0].pattern;
    // What `sioxc` printed for three wrong programs, 2026-12-26.
    const printed = [
        "== stage 4: typecheck == complete",
        "error[E-P003]: cannot assign Bit to unsigned<8> without an explicit conversion",
        "  --> bad.siox:12:9",
        "   |",
        "12 |     y = a;",
        "   |         ^",
        "   = help: no `From<Bit> for unsigned<8>` exists; add one, or produce a unsigned<8> another way",
        "error[E-P001]: unknown value `z`",
        "  --> bad.siox:13:5",
        "semantic analysis failed: 2 error(s); later stages skipped",
        "warning[W-P012]: input port `a` of `Sub` is not connected; it holds its default value",
        "  --> warn.siox:10:5",
        "   = note: `#[warn(unconnected_input)]` on by default",
        "compiled -> warn.o (3 signals)",
        "error: unterminated string literal",
        "  --> /work/str.siox:3:14",
        "parse failed: 3 error(s); later stages skipped",
    ];
    const found: string[][] = [];
    printed.forEach((line, index) => {
        const first = new RegExp(headline.regexp).exec(line);
        const second = new RegExp(location.regexp).exec(printed[index + 1] ?? "");
        if (first && second) {
            found.push([first[1], first[2] ?? "", first[3], second[1], second[2], second[3]]);
        }
    });
    assert.deepEqual(found, [
        ["error", "E-P003", "cannot assign Bit to unsigned<8> without an explicit conversion", "bad.siox", "12", "9"],
        ["error", "E-P001", "unknown value `z`", "bad.siox", "13", "5"],
        ["warning", "W-P012", "input port `a` of `Sub` is not connected; it holds its default value", "warn.siox", "10", "5"],
        ["error", "", "unterminated string literal", "/work/str.siox", "3", "14"],
    ]);
});
