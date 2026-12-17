import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { resolve } from 'node:path'
import { readFileSync } from 'node:fs'

const licenses = [
  'react',
  'react-dom',
  'lucide-react',
  'scheduler',
  'manrope',
  'sql.js',
]
  .map((name) => readFileSync('docs/licenses/' + name + '.txt', 'utf8'))
  .join('\n')
export default defineConfig({
  base: './',
  build: { outDir: 'pages' },
  resolve: {
    alias: [{ find: /^\.\/client$/, replacement: resolve('src/browser.ts') }],
  },
  plugins: [
    viteSingleFile(),
    {
      name: 'licenses',
      transformIndexHtml(html) {
        return html.replace(
          '</body>',
          () =>
            '<template id="licenses">' +
            licenses.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
            '</template></body>',
        )
      },
    },
  ],
})
