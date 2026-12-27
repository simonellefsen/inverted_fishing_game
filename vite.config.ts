import { readFileSync } from 'node:fs'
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
