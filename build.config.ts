import { defineBuildConfig } from 'unbuild';

/**
 * unbuild configuration for @wql00/xpra-vue-client.
 *
 * Only bundles JS (ESM + CJS). Type declarations are generated separately
 * via `tsc --emitDeclarationOnly` (see package.json `build` script) because
 * rollup-plugin-dts does full type-checking and fails on pre-existing strict
 * errors in the xpra source.
 *
 * Runtime entry for consumers is `src/index.ts` (see package.json
 * `exports.".".import`), because the three `new Worker(new URL('./workers/*.ts',
 * import.meta.url))` calls in Client.ts / protocol-host.ts require the
 * consumer's bundler (Vite / Webpack 5) to see the original `.ts` worker
 * source files.
 */
export default defineBuildConfig({
  entries: ['src/index'],
  declaration: false,
  clean: true,
  failOnWarn: false,
  rollup: {
    emitCJS: true,
  },
});
