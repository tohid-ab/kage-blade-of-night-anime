import { build } from 'vite'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { heroes } from '../src/data.js'

const data = (name, mime) => 'data:' + mime + ';base64,' + readFileSync('public/' + name).toString('base64')
const licenses = ['three', '@fontsource-variable/vazirmatn']
  .map((name) => name + '\n\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')
const compiled = await build({
  logLevel: 'error',
  build: {
    write: false,
    assetsInlineLimit: 10000000,
    cssCodeSplit: false,
    rolldownOptions: { input: 'src/main.js', output: { format: 'iife', codeSplitting: false } },
  },
})
const code = compiled.output.find((f) => f.type === 'chunk').code
const css = compiled.output.find((f) => f.fileName.endsWith('.css')).source
const images = Object.fromEntries(
  [...heroes.map((h) => h.key), 'stone', 'moss', 'cedar', 'night'].map((key) => [
    key,
    data('art/' + key + '.webp', 'image/webp'),
  ]),
)
const intro =
  'window.kageArt=Object.fromEntries(Object.entries(' +
  JSON.stringify(images) +
  ').map(([key,image])=>[key,URL.createObjectURL(new Blob([Uint8Array.from(atob(image.split(",")[1]),ch=>ch.charCodeAt(0))],{type:"image/webp"}))]));'
const html = readFileSync('index.html', 'utf8')
  .replace(/<link rel="preload".*?>/, '')
  .replace('/art/logo.webp', data('art/logo.webp', 'image/webp'))
  .replace('/mark.svg', data('mark.svg', 'image/svg+xml'))
  .replace('</head>', () => '<style>' + css + '</style>\n</head>')
  .replace(
    /<script type="module".*?<\/script>/,
    () => '<script>' + intro + code.replaceAll('</script', '<\\/script') + '</script>',
  )
  .replace(
    '</body>',
    () => '<script type="text/plain" id="third-party-licenses">' + licenses + '</script>\n</body>',
  )
mkdirSync('dist', { recursive: true })
writeFileSync('dist/KAGE.html', html)
writeFileSync('dist/licenses.txt', licenses)
console.log('Standalone build saved to dist/KAGE.html')
