import { build } from 'vite';
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const extDir = resolve(fileURLToPath(new URL('.', import.meta.url)));
const iconsDir = resolve(extDir, '../shared/icons');
const distDir = resolve(extDir, 'dist');
const entries = ['background', 'content-script', 'popup'];

const sharedResolve = {
  alias: {
    '@safelabs/core': resolve(extDir, '../../packages/core/src/index.ts'),
    '@safelabs/ui': resolve(extDir, '../../packages/ui/src/index.ts'),
    '@safelabs/browser-adapter': resolve(extDir, '../../packages/browser-adapter/src/index.ts'),
  },
};

function createConfig(entry) {
  return {
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      sourcemap: true,
      rollupOptions: {
        input: resolve(extDir, `src/${entry}.ts`),
        output: {
          format: 'es',
          entryFileNames: `${entry}.js`,
          inlineDynamicImports: true,
        },
      },
      target: 'es2022',
      minify: false,
    },
    resolve: sharedResolve,
  };
}

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

for (const entry of entries) {
  await build(createConfig(entry));
}

cpSync(resolve(extDir, 'manifest.json'), resolve(distDir, 'manifest.json'));
cpSync(resolve(extDir, 'src/popup.html'), resolve(distDir, 'popup.html'));
mkdirSync(resolve(distDir, 'icons'), { recursive: true });
for (const icon of ['icon-16.png', 'icon-48.png', 'icon-128.png']) {
  cpSync(resolve(iconsDir, icon), resolve(distDir, 'icons', icon));
}

console.log(`Built chromium extension -> ${distDir}`);
