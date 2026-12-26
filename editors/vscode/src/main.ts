// The siox extension: starts siox-lsp for `.siox` documents and says what state it is in.
import * as fs from "node:fs";
import * as os from "node:os";
import * as vscode from "vscode";
import {
    CloseAction,
    type CloseHandlerResult,
    type ErrorHandler,
    LanguageClient,
    State,
} from "vscode-languageclient/node";
import { expand, findServer, findStd } from "./bootstrap";
import { packages } from "./config";

let client: LanguageClient | undefined;
let output: vscode.LogOutputChannel;
let status: vscode.StatusBarItem;
/** What the last start used, for the status item's tooltip. */
let serverPath = "";

const isFile = (path: string): boolean =>
    fs.statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

const folder = (): string | undefined => vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;

const expandPath = (path: string): string => expand(path, folder(), os.homedir());

function show(text: string, tooltip: string, problem?: "warning" | "error"): void {
    status.text = text;
    status.tooltip = `${tooltip}\nClick for the log.`;
    status.backgroundColor = problem
        ? new vscode.ThemeColor(`statusBarItem.${problem}Background`)
        : undefined;
}

/** A message with what can be done about it. */
function report(message: string, level: "error" | "warning", ...actions: string[]): void {
    output[level === "error" ? "error" : "warn"](message);
    const ask = level === "error" ? vscode.window.showErrorMessage : vscode.window.showWarningMessage;
    void ask(message, ...actions).then((choice) => {
        if (choice === "Open Settings") {
            void vscode.commands.executeCommand("workbench.action.openSettings", "siox.");
        } else if (choice === "Open Logs") {
            output.show();
        } else if (choice === "Restart Server") {
            void vscode.commands.executeCommand("siox.restartServer");
        }
    });
}

/** `siox.packages` as the server takes it; what is wrong is reported, not sent. */
function checkedPackages(): object {
    const setting = vscode.workspace.getConfiguration("siox").get("packages");
    const checked = packages(setting, expandPath);
    if (checked.errors.length > 0) {
        report(`siox.packages: ${checked.errors.join("; ")}`, "error", "Open Settings");
    }
    return { packages: checked.packages };
}

async function start(context: vscode.ExtensionContext): Promise<void> {
    if (!vscode.workspace.isTrusted) {
        show("$(shield) siox", "The language server does not run in Restricted Mode.");
        return;
    }
    const settings = vscode.workspace.getConfiguration("siox");
    const server = findServer({
        configured: expandPath(settings.get("server.path", "")),
        extensionPath: context.extensionPath,
        searchPath: process.env.PATH,
        windows: process.platform === "win32",
        isFile,
    });
    if ("error" in server) {
        show("$(error) siox", server.error, "error");
        report(server.error, "error", "Open Settings");
        return;
    }
    const std = findStd({
        configured: expandPath(settings.get("std.path", "")),
        extensionPath: context.extensionPath,
        folder: folder(),
        isFile,
    });
    if (std.error) {
        report(std.error, "warning", "Open Settings");
    }
    serverPath = server.path;
    const args = [
        "--stdio",
        ...(std.path ? ["--std", std.path] : []),
        ...settings.get<string[]>("server.extraArgs", []),
    ];
    output.info(`${server.path} ${args.join(" ")} (from ${server.from})`);

    // The library restarts a server that stops, four times; then this says so.
    let fallback: ErrorHandler | undefined;
    const errorHandler: ErrorHandler = {
        error: (error, message, count) => fallback!.error(error, message, count),
        closed: async (): Promise<CloseHandlerResult> => {
            const result = await fallback!.closed();
            if (result.action === CloseAction.DoNotRestart) {
                report(
                    "The siox language server keeps stopping and was not started again. " +
                        "The log has what it wrote.",
                    "error",
                    "Open Logs",
                    "Restart Server",
                );
                return { ...result, handled: true };
            }
            return result;
        },
    };
    const started = new LanguageClient(
        "siox",
        "siox Language Server",
        {
            command: server.path,
            args,
            options: {
                cwd: folder(),
                env: { ...process.env, ...settings.get<Record<string, string>>("server.extraEnv", {}) },
            },
        },
        {
            // The server reads documents from the local disk only.
            documentSelector: [{ scheme: "file", language: "siox" }],
            outputChannel: output,
            initializationOptions: checkedPackages,
            errorHandler,
            synchronize: {
                // Open documents are analysed again when a library is built, Wafer writes
                // what a package uses, or another file of the program is saved.
                fileEvents: [
                    vscode.workspace.createFileSystemWatcher("**/*.{siox,smeta}"),
                    vscode.workspace.createFileSystemWatcher("**/target/siox-packages.json"),
                ],
            },
        },
    );
    fallback = started.createDefaultErrorHandler();
    started.onDidChangeState(({ newState }) => {
        if (newState === State.Running) {
            show("siox", `${version()}\n${serverPath}`, std.error ? "warning" : undefined);
        } else if (newState === State.Starting) {
            show("$(sync~spin) siox", `Starting ${serverPath}`);
        } else {
            show("$(error) siox", `siox-lsp is not running.\n${serverPath}`, "error");
        }
    });
    client = started;
    try {
        await started.start();
    } catch (error) {
        show("$(error) siox", `siox-lsp did not start.\n${serverPath}`, "error");
        report(
            `The siox language server did not start: ${error instanceof Error ? error.message : error}`,
            "error",
            "Open Logs",
            "Open Settings",
        );
    }
}

async function stop(): Promise<void> {
    const running = client;
    client = undefined;
    // A server that is already gone has nothing to shut down.
    await running?.dispose().catch(() => undefined);
}

/** `siox-lsp 0.1.0`, from the server's answer to `initialize`. */
function version(): string {
    const info = client?.initializeResult?.serverInfo;
    return info ? `${info.name} ${info.version ?? ""}`.trim() : "siox-lsp is not running";
}

export async function activate(context: vscode.ExtensionContext): Promise<void> {
    output = vscode.window.createOutputChannel("siox Language Server", { log: true });
    status = vscode.window.createStatusBarItem("siox.server", vscode.StatusBarAlignment.Left);
    status.name = "siox Language Server";
    status.command = "siox.openLogs";
    const showForEditor = (editor: vscode.TextEditor | undefined): void =>
        editor?.document.languageId === "siox" ? status.show() : status.hide();
    showForEditor(vscode.window.activeTextEditor);

    context.subscriptions.push(
        output,
        status,
        { dispose: () => void stop() },
        vscode.window.onDidChangeActiveTextEditor(showForEditor),
        vscode.commands.registerCommand("siox.restartServer", async () => {
            await stop();
            await start(context);
        }),
        vscode.commands.registerCommand("siox.showServerVersion", () => {
            const text = version();
            void vscode.window.showInformationMessage(text);
            return text;
        }),
        vscode.commands.registerCommand("siox.openLogs", () => output.show()),
        vscode.workspace.onDidGrantWorkspaceTrust(() => start(context)),
        vscode.workspace.onDidChangeConfiguration((change) => {
            // The server does not ask for its settings: it is told.
            if (change.affectsConfiguration("siox.packages") && client?.state === State.Running) {
                void client.sendNotification("workspace/didChangeConfiguration", {
                    settings: checkedPackages(),
                });
            }
            if (change.affectsConfiguration("siox.server") || change.affectsConfiguration("siox.std")) {
                void vscode.window
                    .showInformationMessage("These siox settings take effect when the server starts again.", "Restart Server")
                    .then((choice) => choice && vscode.commands.executeCommand("siox.restartServer"));
            }
        }),
    );
    await start(context);
}

export async function deactivate(): Promise<void> {
    await stop();
}
