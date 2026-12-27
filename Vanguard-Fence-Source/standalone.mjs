import { build } from 'esbuild'
import fs from 'node:fs'
const { outputFiles: files } = await build({
  entryPoints: ['src/standalone.tsx'],
  format: 'iife',
  bundle: true,
  minify: true,
  legalComments: 'inline',
  define: { 'process.env.NODE_ENV': '"production"' },
  outdir: 'dist',
  target: 'es2020',
  treeShaking: true,
  write: false,
  jsx: 'automatic',
  loader: { '.woff2': 'dataurl' },
})
const get = (ex) => files.find((f) => f.path.endsWith(ex)).text
const icon = fs.readFileSync('icon.svg').toString('base64')
const licenses = fs.readFileSync('THIRD-PARTY.txt', 'utf-8').replace(/--/g, '- -')
const html =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#ffffff"><meta name="robots" content="noindex"><link rel="icon" href="data:image/svg+xml;base64,' +
  icon +
  '"><title>Vanguard Perimeter | Commercial Fence Estimator</title><style>' +
  get('.css') +
  '</style></head><body><div id="root"></div><script>' +
  get('.js').replace(/<\/script/gi, '<\\/script') +
  '</script></body></html><!--\n' +
  licenses +
  '\n-->'
fs.mkdirSync('dist', { recursive: true })
fs.writeFileSync('dist/index.html', html)
console.log('Built standalone', html.length)
