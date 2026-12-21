// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { build, type Rolldown } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const root = join(__dirname, "../..");

// What an app's bundle gets from the package, built as it is published. The components
// import Vuetify's, so a build that ties them together makes one import cost all of them.
describe("bundle of an app", () => {
    let dir: string;

    beforeAll(async () => {
        // Inside node_modules, so the app resolves the peer dependencies.
        mkdirSync(join(root, "node_modules/.cache"), { recursive: true });
        dir = mkdtempSync(join(root, "node_modules/.cache/vq-bundle-"));
        await build({
            root,
            configFile: join(root, "vite.config.ts"),
            logLevel: "error",
            build: { outDir: join(dir, "package"), emptyOutDir: true }
        });
        writeFileSync(
            join(dir, "package/package.json"),
            JSON.stringify({ name: "package", type: "module", sideEffects: false })
        );
    }, 60_000);
    afterAll(() => rmSync(dir, { recursive: true, force: true }));

    /** The Vuetify components bundled with an app that imports only `names`. */
    const vuetifyComponents = async (...names: string[]) => {
        const entry = join(dir, `${names.join("-")}.js`);
        writeFileSync(
            entry,
            `import { ${names.join(", ")} } from "./package/index.js";\nglobalThis.used = [${names.join(", ")}];`
        );
        const result = (await build({
            root: dir,
            configFile: false,
            logLevel: "error",
            build: { write: false, minify: false, rolldownOptions: { input: entry } }
        })) as Rolldown.RolldownOutput;
        const modules = result.output.flatMap((file) =>
            file.type === "chunk" ? Object.keys(file.modules) : []
        );
        expect(modules.length).toBeGreaterThan(0);
        return new Set(
            modules.flatMap((id) => /vuetify\/lib\/components\/(V\w+)\//.exec(id)?.[1] ?? [])
        );
    };

    it("has only the Vuetify components a field needs", async () => {
        const components = await vuetifyComponents("VqTextField");
        expect(components).toContain("VTextField");
        for (const other of ["VDataTable", "VDatePicker", "VDialog", "VBtn"]) {
            expect(components).not.toContain(other);
        }
    }, 60_000);

    it("has no Vuetify component for a composable", async () => {
        expect(await vuetifyComponents("useMessageInstance", "useVqListControls")).toEqual(
            new Set()
        );
    }, 60_000);
});
