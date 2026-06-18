import { createWriteStream } from 'node:fs';
import { mkdir, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import archiver from 'archiver';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const target = process.argv[2];

if (!target || !['chromium', 'firefox'].includes(target)) {
  console.error('Usage: node scripts/package.mjs <chromium|firefox>');
  process.exit(1);
}

const distDir = path.join(root, 'extensions', target, 'dist');
const outDir = path.join(root, 'dist-packages');
const outFile = path.join(outDir, `safelabs-report-${target}.zip`);

await mkdir(outDir, { recursive: true });

const output = createWriteStream(outFile);
const archive = archiver('zip', { zlib: { level: 9 } });

archive.pipe(output);
archive.directory(distDir, false);
await archive.finalize();

await new Promise((resolve, reject) => {
  output.on('close', resolve);
  output.on('error', reject);
});

const files = await readdir(distDir);
const info = await stat(outFile);
console.log(`Packaged ${target} extension (${files.length} files) -> ${outFile} (${info.size} bytes)`);
