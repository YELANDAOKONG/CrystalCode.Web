// import vue from '@vitejs/plugin-vue'
// import { defineConfig } from 'vite'
//
// // https://vite.dev/config/
// export default defineConfig({
//   plugins: [vue()],
// })
import path from 'node:path'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'

function offlineWorker(): Plugin {
  return {
    name: 'crystal-offline-worker',
    apply: 'build',
    enforce: 'post',
    writeBundle(options, bundle) {
      const directory = options.dir
      if (!directory) return
      const worker = readFileSync(new URL('./src/offline-worker.js', import.meta.url), 'utf8')
      const publicFiles = ['manifest.json', 'favicon.svg', 'app-icon-180.png', 'app-icon-192.png', 'app-icon-512.png']
      const entryHtml = readFileSync(path.join(directory, 'index.html'), 'utf8')
      const paths = [...Object.keys(bundle), ...publicFiles].filter(file => file !== 'index.html').sort()
      const manifest = JSON.stringify(paths)
      const hash = createHash('sha256').update(worker).update(entryHtml).update(manifest)
      for (const file of paths) hash.update(readFileSync(path.join(directory, file)))
      const version = hash.digest('hex')
      writeFileSync(path.join(directory, 'offline-worker.js'),
        `const version = ${JSON.stringify(version)};\nconst entryHtml = ${JSON.stringify(entryHtml)};\nconst files = ${manifest};\n${worker}`)
    },
  }
}

export default defineConfig({
  plugins: [vue(), tailwindcss(), offlineWorker()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
