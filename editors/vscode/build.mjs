// Bundles the extension and its tests; `vscode` is the editor's own module.
import { build } from "esbuild";
import * as fs from "node:fs";
import * as path from "node:path";

const shared = {
    outdir: "out",
    bundle: true,
    platform: "node",
    format: "cjs",
    target: "node20",
    external: ["vscode"],
    sourcemap: true,
};

const extension = await build({
    ...shared,
    entryPoints: { main: "src/main.ts" },
    minify: process.argv.includes("--minify"),
    metafile: true,
});
await build({
    ...shared,
    entryPoints: {
        "test/unit.test": "test/unit/unit.test.ts",
        "test/runTest": "test/integration/runTest.ts",
        "test/suite": "test/integration/suite.ts",
    },
});

// The licences of what is bundled into main.js go into the package with it.
const packages = new Set();
for (const input of Object.keys(extension.metafile.inputs)) {
    const at = input.lastIndexOf("node_modules/");
    if (at >= 0) {
        const [scope, name] = input.slice(at + "node_modules/".length).split("/");
        packages.add(input.slice(0, at) + "node_modules/" + (scope.startsWith("@") ? `${scope}/${name}` : scope));
    }
}
const notices = [...packages].sort().map((directory) => {
    const { name, version } = JSON.parse(fs.readFileSync(path.join(directory, "package.json"), "utf8"));
    const licence = fs.readdirSync(directory).find((file) => /^licen[sc]e/i.test(file));
    if (!licence) {
        throw new Error(`${name} is bundled and has no licence file`);
    }
    return `${name} ${version}\n\n${fs.readFileSync(path.join(directory, licence), "utf8").trim()}\n`;
});
fs.writeFileSync(
    "out/ThirdPartyNotices.txt",
    `The siox extension includes these packages.\n\n${notices.join(`\n${"-".repeat(72)}\n\n`)}`,
);
