// Inline the preview build's JS and CSS into index.html, so it runs as one self-contained
// document even where a sandboxed frame blocks loading module scripts from separate files.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-preview';
let html = readFileSync(join(dir, 'index.html'), 'utf8');
const assets = [];

html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/(assets\/[^"]+\.css)"[^>]*>/g, (_, file) => {
  assets.push(file);
  return `<style>${readFileSync(join(dir, file), 'utf8')}</style>`;
});
html = html.replace(/<script type="module"[^>]*src="\.\/(assets\/[^"]+\.js)"[^>]*><\/script>/g, (_, file) => {
  assets.push(file);
  // Close-script sequences inside the bundle would end the inline tag early.
  const js = readFileSync(join(dir, file), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script type="module">${js}</script>`;
});
const svg = readFileSync(join(dir, 'favicon.svg'));
html = html.replace('href="./favicon.svg"', `href="data:image/svg+xml;base64,${svg.toString('base64')}"`);

if (assets.length < 2) throw new Error(`Expected a JS and a CSS asset, inlined ${assets.length}.`);
writeFileSync(join(dir, 'index.html'), html);
rmSync(join(dir, 'assets'), { recursive: true });
rmSync(join(dir, 'favicon.svg'));
console.log(`Inlined ${assets.join(', ')} into ${dir}/index.html (${(html.length / 1024).toFixed(0)} KB)`);
