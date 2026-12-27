import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import ALL_ANIMATIONS from '../src/animations/index.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const expectedCount = 101
const animationDirectory = join(root, 'src', 'animations')
const [indexSource, files, packageSource, manifestSource, htmlSource] = await Promise.all([
  readFile(join(animationDirectory, 'index.js'), 'utf8'),
  readdir(animationDirectory),
  readFile(join(root, 'package.json'), 'utf8'),
  readFile(join(root, 'public', 'manifest.json'), 'utf8'),
  readFile(join(root, 'index.html'), 'utf8'),
])

const modulePaths = [...indexSource.matchAll(/from\s+['"]\.\/([^'"]+\.js)['"]/g)].map(match => match[1])
assert.equal(ALL_ANIMATIONS.length, expectedCount, 'The curated animation count changed; update release metadata intentionally.')
assert.equal(modulePaths.length, expectedCount, 'The catalogue index must import every curated animation module.')
assert.equal(new Set(modulePaths).size, modulePaths.length, 'The catalogue index contains duplicate module imports.')

const availableFiles = new Set(files)
for (const path of modulePaths) {
  assert(availableFiles.has(path), 'Missing animation module: ' + path)
  const source = await readFile(join(animationDirectory, path), 'utf8')
  assert(/export\s+default\s+/.test(source), 'Animation module has no default export: ' + path)
  assert(!/\\nexport\s+default/.test(source), 'Animation module contains an escaped newline before its export: ' + path)
}

const ids = new Set()
const slugs = new Set()
for (const animation of ALL_ANIMATIONS) {
  assert(animation && typeof animation.id === 'string' && animation.id, 'Every animation needs an id.')
  assert(typeof animation.slug === 'string' && animation.slug, 'Every animation needs a route slug.')
  assert(typeof animation.name === 'string' && animation.name, 'Every animation needs a display name.')
  assert(typeof animation.css === 'string' && animation.css.trim(), 'Every animation needs CSS.')
  assert(typeof animation.html === 'string' && animation.html.trim(), 'Every animation needs preview HTML.')
  assert(!ids.has(animation.id), 'Duplicate animation id: ' + animation.id)
  assert(!slugs.has(animation.slug), 'Duplicate animation slug: ' + animation.slug)
  ids.add(animation.id)
  slugs.add(animation.slug)
}

const packageJson = JSON.parse(packageSource)
const manifest = JSON.parse(manifestSource)
assert.equal(packageJson.name, 'css-animation-studio', 'package metadata should match the product name.')
assert.equal(manifest.name, 'CSS Animation Studio', 'PWA name should match the product name.')
assert.equal(manifest.start_url, './', 'PWA start URL must remain relative for subpath deployment.')
assert.equal(manifest.scope, './', 'PWA scope must remain relative for subpath deployment.')
assert.match(htmlSource, /101 CSS animations/, 'HTML release metadata must match the actual catalogue count.')

console.log('Validated ' + ALL_ANIMATIONS.length + ' animation modules, unique ids/slugs, and release metadata.')
