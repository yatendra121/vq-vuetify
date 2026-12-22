import fs from "fs/promises";

import dts from "rollup-plugin-dts";

const read = (path) => fs.readFile(new URL(path, import.meta.url), "utf8");

// The global component types of every Vq* component a plugin's install() registers, read
// from the file it registers from, so they can't fall behind it. Typed by the exported
// value, not the same-named type alias: some aliases are instance types (VqTextField),
// which templates can't check against.
async function globalComponents(barrel) {
    const source = await read(barrel);
    const names = [...source.matchAll(/^export\s*\{([^}]*)\}\s*from/gm)]
        .flatMap(([, list]) => list.split(",").map((name) => name.trim()))
        .filter((name) => name.startsWith("Vq"));
    const entries = names.map((name) => `        ${name}: typeof ${name}`).join("\n");
    return `declare module 'vue' {\n    export interface GlobalComponents {\n${entries}\n    }\n}\n`;
}

// The published declarations may import only the peer dependencies' public entries. An
// inferred type that TypeScript spells out can pull in Vuetify internals (vuetify/lib/...)
// or vue-router, which break or go missing in an app; fail the build instead.
const peers = Object.keys(JSON.parse(await read("../package.json")).peerDependencies);
const allowedTypeImports = new Set([
    ...peers,
    "vue/jsx-runtime",
    "vuetify/components",
    "vuetify/types"
]);
const checkTypeImports = (code, file) => {
    const bad = [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)]
        .map((match) => match[1])
        .filter((source) => !source.startsWith(".") && !allowedTypeImports.has(source));
    if (bad.length) {
        throw new Error(`${file} imports types from ${[...new Set(bad)].join(", ")}`);
    }
};

// A component typed by what `defineComponent` infers has its props spelled out here, where
// those with a default lose their JSDoc. `OwnComponent` in src/types keeps it.
const checkComponentTypes = (code, file) => {
    const [, name] = code.match(/const (\w+): vue\.DefineComponent<vue\.ExtractPropTypes</) ?? [];
    if (name) throw new Error(`${file}: type ${name} with OwnComponent, to keep its docs`);
};

const typesConfig = (name, barrel) => ({
    input: `temp-types/${name}.d.ts`,
    output: { file: `dist/${name}.d.ts`, format: "es" },
    plugins: [
        dts(),
        {
            async renderChunk(code, { fileName }) {
                checkTypeImports(code, fileName);
                checkComponentTypes(code, fileName);
                return `${code}\n${await globalComponents(barrel)}`;
            }
        }
    ]
});

export default [
    typesConfig("index", "../src/components/index.ts"),
    typesConfig("integrations", "../src/integrations.ts")
];
