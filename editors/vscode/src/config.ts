// `siox.packages`, checked as the server checks it: one bad entry would fail its start.
import * as path from "node:path";

export interface Package {
    directory: string;
    libraries?: { name: string; path: string }[];
    libraryDirectories?: string[];
    cfg?: string[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

/** The entries that are right, and what is wrong with the others. */
export function packages(
    value: unknown,
    expand: (path: string) => string,
): { packages: Package[]; errors: string[] } {
    const errors: string[] = [];
    const result: Package[] = [];
    if (!Array.isArray(value)) {
        return { packages: [], errors: value == null ? [] : ["siox.packages is not a list"] };
    }
    value.forEach((entry, index) => {
        const at = `siox.packages[${index}]`;
        const before = errors.length;
        // An absolute path, or undefined with the reason recorded.
        const absolute = (text: unknown, where: string): string => {
            const expanded = typeof text === "string" ? expand(text) : "";
            if (typeof text !== "string") {
                errors.push(`${where} is not a string`);
            } else if (!path.isAbsolute(expanded)) {
                errors.push(`${where}: ${text} is not an absolute path`);
            }
            return expanded;
        };
        const list = (key: string): unknown[] => {
            const items = isRecord(entry) ? entry[key] : undefined;
            if (items !== undefined && !Array.isArray(items)) {
                errors.push(`${at}.${key} is not a list`);
            }
            return Array.isArray(items) ? items : [];
        };
        if (!isRecord(entry)) {
            errors.push(`${at} is not an object`);
            return;
        }
        const item: Package = {
            directory: absolute(entry.directory, `${at}.directory`),
            libraries: list("libraries").map((library, n) => {
                const where = `${at}.libraries[${n}]`;
                if (!isRecord(library) || typeof library.name !== "string") {
                    errors.push(`${where}.name is not a string`);
                    return { name: "", path: "" };
                }
                return { name: library.name, path: absolute(library.path, `${where}.path`) };
            }),
            libraryDirectories: list("libraryDirectories").map((directory, n) =>
                absolute(directory, `${at}.libraryDirectories[${n}]`),
            ),
            cfg: list("cfg").map((option, n) => {
                if (typeof option !== "string") {
                    errors.push(`${at}.cfg[${n}] is not a string`);
                }
                return String(option);
            }),
        };
        if (errors.length === before) {
            result.push(item);
        }
    });
    return { packages: result, errors };
}
