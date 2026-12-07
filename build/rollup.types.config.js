import fs from 'fs/promises'

import dts from 'rollup-plugin-dts'
import fg from 'fast-glob'
import mm from 'micromatch'

// Every Vq* component a plugin's install() registers, read from the barrel it
// registers from, so the global component types can't fall behind it.
async function registeredComponents(barrel) {
    const source = await fs.readFile(new URL(barrel, import.meta.url), { encoding: 'utf8' })
    const names = []
    for (const [, list] of source.matchAll(/^export\s*\{([^}]*)\}\s*from/gm)) {
        for (const name of list.split(',').map((part) => part.trim())) {
            if (name.startsWith('Vq')) names.push(name)
        }
    }
    return names
}

// Typed by the exported value, not the same-named type alias: some aliases are
// instance types (VqTextField), which templates can't check against.
const globalComponentEntries = (names) =>
    names.map((name) => `        ${name}: typeof ${name}`).join('\n')

const externalsPlugin = () => ({
    resolveId(source, importer) {
        if (importer && (source.endsWith('.sass') || source.endsWith('.scss'))) {
            return {
                id: source,
                external: true,
                moduleSideEffects: false
            }
        }
    }
})

// The published declarations may import only the peer dependencies' public entries. An
// inferred type that TypeScript spells out can pull in Vuetify internals (vuetify/lib/...)
// or vue-router, which break or go missing in an app; fail the build instead.
const peers = Object.keys(
    JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'))
        .peerDependencies
)
const allowedTypeImports = new Set([...peers, 'vue/jsx-runtime', 'vuetify/components'])
const checkTypeImports = (code, file) => {
    const bad = [...code.matchAll(/from\s+['"]([^'"]+)['"]/g)]
        .map((match) => match[1])
        .filter((source) => !source.startsWith('.') && !allowedTypeImports.has(source))
    if (bad.length) {
        throw new Error(`${file} imports types from ${[...new Set(bad)].join(', ')}`)
    }
    return code
}

function createTypesConfig(input, output, renderChunk) {
    input = 'temp-types/' + input
    const files = fg.sync(input)
    return files.map((file) => {
        const outputFile = output.replace('*', mm.capture(input, file)[0])
        return {
            input: file,
            output: [{ file: outputFile, format: 'es' }],
            plugins: [
                dts(),
                externalsPlugin(),
                {
                    async renderChunk(code) {
                        return checkTypeImports(
                            renderChunk ? await renderChunk(code) : code,
                            outputFile
                        )
                    }
                }
            ]
        }
    })
}

async function getShims() {
    const components = globalComponentEntries(
        await registeredComponents('../src/components/index.ts')
    )

    return (
        await fs.readFile(new URL('../src/shims.d.ts', import.meta.url), {
            encoding: 'utf8'
        })
    )
        .replace(/^\s+\/\/ @skip-build\s+.*$/gm, '')
        .replace(/^\s+\/\/ @generate-components$/gm, components)
}

export default [
    createTypesConfig('index.d.ts', 'dist/index.d.ts', async (code) => {
        return code + '\n\n' + (await getShims())
    }),
    createTypesConfig('integrations.d.ts', 'dist/integrations.d.ts', async (code) => {
        const components = globalComponentEntries(
            await registeredComponents('../src/integrations.ts')
        )
        return `${code}\n\ndeclare module 'vue' {\n    export interface GlobalComponents {\n${components}\n    }\n}\n`
    })
].flat()
