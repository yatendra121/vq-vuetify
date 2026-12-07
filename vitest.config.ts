/// <reference types="vitest" />

import { defineConfig } from 'vite'
import Vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vuetify from 'vite-plugin-vuetify'

export default defineConfig({
    plugins: [Vue(), vueJsx(), vuetify({ autoImport: false, styles: 'none' })],
    test: {
        server: {
            deps: {
                inline: ['vuetify']
            }
        },
        globals: true,
        environment: 'jsdom',
        exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'],
        setupFiles: ['./vitest.setup.ts'],
        coverage: {
            provider: 'v8',
            include: ['src/**'],
            exclude: ['src/**/__tests__/**', 'src/**/*.d.ts'],
            reporter: ['text', 'html'],
            // Every line and branch is tested; a change that leaves one untested fails.
            thresholds: { 100: true }
        }
    }
})
