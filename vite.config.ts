import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const icon = 'data:image/svg+xml;base64,' + readFileSync('src/icon.svg', 'base64')
const notices = ['three', '@fontsource/fredoka', '@fontsource/lilita-one']
  .map((name) => name + '\n' + readFileSync('node_modules/' + name + '/LICENSE', 'utf8'))
  .join('\n\n')

export default defineConfig({
  plugins: [
    viteSingleFile(),
    {
      name: 'offline-game',
      apply: 'build',
      writeBundle({ dir }) {
        const output = dir ?? 'dist'
        const files = ['index.html', ...readdirSync('public').sort()]
        const version = createHash('sha256')
        for (const file of files) version.update(readFileSync(join(output, file)))
        const paths = files.map((file) => (file === 'index.html' ? '/' : '/' + file))
        const worker = readFileSync('src/service-worker.js', 'utf8')
          .replace('__BUILD_ID__', version.digest('hex').slice(0, 16))
          .replace('__PRECACHE__', JSON.stringify(paths))
        writeFileSync(join(output, 'sw.js'), worker)
      },
    },
    {
      name: 'inline-icon-and-notices',
      transformIndexHtml() {
        return [
          { tag: 'link', attrs: { rel: 'icon', href: icon }, injectTo: 'head' },
          {
            tag: 'script',
            attrs: { type: 'text/plain', id: 'third-party-licenses' },
            children: notices,
            injectTo: 'body',
          },
        ]
      },
    },
  ],
})
