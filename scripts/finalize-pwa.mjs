import { readFileSync } from 'node:fs'
import { generateSW } from 'workbox-build'

const html = readFileSync('dist/index.html', 'utf8')
const appAssets = Array.from(html.matchAll(/(?:src|href)="\.\/(assets\/[^"]+)"/g), (match) => ({
  url: match[1],
  revision: null,
}))
if (!appAssets.some((entry) => entry.url.endsWith('.js'))) {
  throw new Error('The application JavaScript entry was not found in dist/index.html')
}

const result = await generateSW({
  globDirectory: 'dist',
  globPatterns: ['**/*.{png,woff2,webmanifest}', 'registerSW.js'],
  globIgnores: ['sw.js', 'workbox-*.js'],
  additionalManifestEntries: appAssets,
  swDest: 'dist/sw.js',
  sourcemap: false,
  skipWaiting: true,
  clientsClaim: true,
  navigateFallback: null,
  cleanupOutdatedCaches: true,
  runtimeCaching: [
    {
      urlPattern: ({ request, url }) => request.mode === 'navigate' || /\/$/.test(url.pathname),
      handler: 'NetworkFirst',
      options: {
        cacheName: 'app-navigations',
        networkTimeoutSeconds: 3,
        expiration: { maxEntries: 5, maxAgeSeconds: 60 * 60 * 24 * 30 },
      },
    },
  ],
})

if (result.warnings.length) {
  throw new Error(result.warnings.join('\n'))
}
const worker = readFileSync('dist/sw.js', 'utf8')
for (const asset of appAssets) {
  if (!worker.includes(`url:"${asset.url}"`)) {
    throw new Error(`Offline shell is missing ${asset.url}`)
  }
}
console.log(`Offline shell verified: ${result.count} files, ${result.size} bytes`)
