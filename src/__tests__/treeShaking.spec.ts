import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const srcDir = join(__dirname, "..");

const sourceFiles = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) return name === "__tests__" ? [] : sourceFiles(path);
        return /\.tsx?$/.test(name) && !name.endsWith(".d.ts") ? [path] : [];
    });

// The library is bundled into one file, so `sideEffects: false` can't drop unused modules
// from it: an app's bundler drops a top-level call only when it is marked pure. Unmarked,
// every store and field ends up in each app that imports anything from the package.
describe("tree-shaking", () => {
    const calls =
        /^(?:export )?const \w+(?:\s*:[^=]+)?\s*=\s*(.*\b(?:defineStore|defineVqField|reactive)(?:<[^(]*>)?\()/;

    const topLevelCalls = sourceFiles(srcDir).flatMap((file) =>
        readFileSync(file, "utf8")
            .split("\n")
            .map((line, i) => ({ line, where: `${relative(srcDir, file)}:${i + 1}` }))
            .filter(({ line }) => calls.test(line))
    );

    it("finds the calls it checks", () => {
        // 4 stores, 6 fields, the locale and the TinyMCE config.
        expect(topLevelCalls.length).toBeGreaterThanOrEqual(12);
    });

    it("marks every top-level store, field and reactive call as pure", () => {
        const unmarked = topLevelCalls
            .filter(({ line }) => !line.match(calls)![1]!.startsWith("/* @__PURE__ */"))
            .map(({ where }) => where);
        expect(unmarked).toEqual([]);
    });
});
