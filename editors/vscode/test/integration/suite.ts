// Runs inside VS Code: the extension, the real server and a workspace of fixtures.
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import * as vscode from "vscode";
import snippets from "../../snippets/siox.json";

const root = (): string => vscode.workspace.workspaceFolders![0]!.uri.fsPath;
const uri = (name: string): vscode.Uri => vscode.Uri.file(path.join(root(), name));

async function until<T>(what: string, probe: () => T | undefined | false, ms = 60_000): Promise<T> {
    const end = Date.now() + ms;
    for (;;) {
        const value = probe();
        if (value !== undefined && value !== false) {
            return value;
        }
        if (Date.now() > end) {
            throw new Error(`timed out waiting for ${what}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
    }
}

const codeOf = (diagnostic: vscode.Diagnostic): string =>
    String(typeof diagnostic.code === "object" ? diagnostic.code.value : diagnostic.code);
const codes = (name: string): string[] => vscode.languages.getDiagnostics(uri(name)).map(codeOf);

async function open(name: string): Promise<vscode.TextDocument> {
    const document = await vscode.workspace.openTextDocument(uri(name));
    await vscode.window.showTextDocument(document);
    return document;
}

/** The outline answers after the server has analysed the document and published. */
const outline = (document: vscode.TextDocument) =>
    vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
        "vscode.executeDocumentSymbolProvider",
        document.uri,
    );

/** A snippet's text: placeholders by their defaults or `values`, `$0` by `body`. */
function expanded(name: keyof typeof snippets, body = "", values: Record<string, string> = {}): string {
    return snippets[name].body
        .join("\n")
        .replace(/\$\{(\d+):([^}]*)\}/g, (_, index: string, initial: string) => values[index] ?? initial)
        .replace("$0", body);
}

const tests: Record<string, () => Promise<void>> = {
    async "the extension activates, the server starts and its diagnostics arrive"() {
        const document = await open("bad.siox");
        assert.equal(document.languageId, "siox");
        await until("E-P003 in bad.siox", () => codes("bad.siox").includes("E-P003"));
        assert.equal(vscode.extensions.getExtension("siox-lang.siox")?.isActive, true);

        const found = vscode.languages.getDiagnostics(document.uri);
        assert.deepEqual(found.map(codeOf).sort(), ["E-P001", "E-P003"]);
        const mismatch = found.find((diagnostic) => codeOf(diagnostic) === "E-P003")!;
        assert.equal(mismatch.severity, vscode.DiagnosticSeverity.Error);
        assert.equal(mismatch.source, "sioxc");
        assert.match(mismatch.message, /cannot assign Bit to unsigned<8>/);
        // `a` in `y = a;`
        assert.deepEqual(
            [mismatch.range.start.line, mismatch.range.start.character, mismatch.range.end.character],
            [11, 8, 9],
        );
    },

    async "the server's version"() {
        const version = await vscode.commands.executeCommand<string>("siox.showServerVersion");
        assert.match(version, /^siox-lsp \d+\.\d+\.\d+$/);
    },

    async "hover, go to definition (also into std) and the outline"() {
        const document = await open("bad.siox");
        const use = new vscode.Position(11, 8);
        const hovers = await vscode.commands.executeCommand<vscode.Hover[]>(
            "vscode.executeHoverProvider",
            document.uri,
            use,
        );
        const text = hovers
            .flatMap((hover) => hover.contents)
            .map((content) => (typeof content === "string" ? content : content.value))
            .join("\n");
        assert.match(text, /std::logic::Bit/);

        const definition = async (position: vscode.Position): Promise<vscode.Location> => {
            const [found] = await vscode.commands.executeCommand<(vscode.Location | vscode.LocationLink)[]>(
                "vscode.executeDefinitionProvider",
                document.uri,
                position,
            );
            assert.ok(found, "a definition");
            return "targetUri" in found ? new vscode.Location(found.targetUri, found.targetRange) : found;
        };
        // The port `a: Bit in`.
        const port = await definition(use);
        assert.equal(port.uri.fsPath, document.uri.fsPath);
        assert.deepEqual([port.range.start.line, port.range.start.character], [6, 4]);
        // `Bit` is declared in the standard library.
        const bit = await definition(new vscode.Position(6, 8));
        assert.equal(path.basename(bit.uri.fsPath), "logic.siox");

        const symbols = await outline(document);
        assert.deepEqual(
            symbols.map((symbol) => symbol.name),
            ["Bad", "impl Bad"],
        );
        assert.deepEqual(
            symbols[0]!.children.map((symbol) => symbol.name),
            ["a", "y"],
        );
    },

    async "an edit is analysed without saving"() {
        const document = await open("bad.siox");
        const edit = new vscode.WorkspaceEdit();
        edit.delete(document.uri, document.lineAt(12).rangeIncludingLineBreak); // `z = 1;`
        await vscode.workspace.applyEdit(edit);
        await until("E-P001 to go", () => !codes("bad.siox").includes("E-P001"));
        assert.deepEqual(codes("bad.siox"), ["E-P003"]);
        await vscode.commands.executeCommand("workbench.action.files.revert");
        await until("E-P001 to return", () => codes("bad.siox").includes("E-P001"));
    },

    async "the document is formatted by the compiler's printer"() {
        const document = await open("layout.siox");
        const format = () =>
            vscode.commands.executeCommand<vscode.TextEdit[] | undefined>(
                "vscode.executeFormatDocumentProvider",
                document.uri,
                { tabSize: 4, insertSpaces: true },
            );
        const edits = await format();
        assert.ok(edits && edits.length > 0, "edits for an unformatted document");
        const edit = new vscode.WorkspaceEdit();
        edit.set(document.uri, edits);
        await vscode.workspace.applyEdit(edit);
        assert.match(document.getText(), /^entity Layout \{\n    a: integer in,\n/m);
        assert.deepEqual((await format()) ?? [], [], "formatted text stays as it is");
        await vscode.commands.executeCommand("workbench.action.files.revert");
    },

    async "the snippets are programs the compiler accepts"() {
        const text = [
            "module snippets;",
            expanded("Struct"),
            expanded("Enum"),
            expanded("Entity"),
            expanded(
                "Implementation",
                [
                    "let count: unsigned<8> = 0;",
                    "let twice: unsigned<8>;",
                    "let state: State = State::Idle;",
                    "q = count;",
                    expanded(
                        "Clocked process",
                        [
                            "count = count + 1;",
                            expanded("Match", "state = State::Busy;", { 1: "state", 2: "State::Idle" }),
                        ].join("\n"),
                    ),
                    expanded("Process", "twice = count + count;"),
                ].join("\n"),
            ),
            expanded(
                "Test entity",
                [
                    "let total: integer = 0;",
                    expanded("For", "total = total + i;"),
                    'assert!(total == 6, "0..3 is inclusive");',
                ].join("\n"),
            ),
        ].join("\n\n");
        assert.equal(Object.keys(snippets).length, 9, "every snippet is in the program");
        fs.writeFileSync(uri("snippets.siox").fsPath, text);
        const document = await open("snippets.siox");
        const symbols = await outline(document);
        assert.ok(symbols.some((symbol) => symbol.name === "CounterTest"), "analysed");
        const errors = vscode.languages
            .getDiagnostics(document.uri)
            .filter((diagnostic) => diagnostic.severity === vscode.DiagnosticSeverity.Error);
        assert.deepEqual(
            errors.map((error) => `${error.range.start.line + 1}: ${error.message}`),
            [],
            text,
        );
    },

    async "siox.packages reaches the server when it changes"() {
        await open("wide.siox");
        await until("E-P001 without the feature", () => codes("wide.siox").includes("E-P001"));
        const settings = vscode.workspace.getConfiguration("siox");
        await settings.update("packages", [{ directory: "${workspaceFolder}", cfg: ['feature="wide"'] }]);
        await until("the feature from the setting", () => codes("wide.siox").length === 0);
        await settings.update("packages", undefined);
        await until("E-P001 without the setting", () => codes("wide.siox").includes("E-P001"));
    },

    async "what Wafer wrote is read again when the file changes"() {
        await open("wide.siox");
        const written = path.join(root(), "target/siox-packages.json");
        fs.writeFileSync(
            written,
            JSON.stringify({ packages: [{ directory: root(), cfg: ['feature="wide"'] }] }),
        );
        await until("the feature from target/siox-packages.json", () => codes("wide.siox").length === 0);
        fs.rmSync(written);
        await until("E-P001 without the file", () => codes("wide.siox").includes("E-P001"));
    },

    async "the server restarts and analyses the open documents again"() {
        await open("bad.siox");
        await vscode.commands.executeCommand("siox.restartServer");
        await until("E-P003 after the restart", () => codes("bad.siox").includes("E-P003"));
        assert.match(await vscode.commands.executeCommand<string>("siox.showServerVersion"), /^siox-lsp /);
    },
};

export async function run(): Promise<void> {
    const failed: string[] = [];
    for (const [name, test] of Object.entries(tests)) {
        try {
            await test();
            console.log(`ok   ${name}`);
        } catch (error) {
            failed.push(name);
            console.error(`FAIL ${name}\n${error instanceof Error ? error.stack : error}`);
        }
    }
    if (failed.length > 0) {
        throw new Error(`${failed.length} of ${Object.keys(tests).length} failed: ${failed.join("; ")}`);
    }
    console.log(`${Object.keys(tests).length} integration tests passed`);
}
