import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', manifest: false, injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest}'], globIgnores: ['**/*{cyrillic,vietnamese,devanagari}*', 'arte/**', 'vitrine/**', 'coach/**', '**/understand.worker-*.js'] },
    }),
  ],
  server: {
    proxy: { '/api': 'http://localhost:8787' },
    // `.dev.vars` pode guardar chaves, e o Vite não o esconde sozinho. A lista substitui a de fábrica, por isso repete tudo.
    fs: { deny: ['.env', '.env.*', '.dev.vars', '.dev.vars.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/.wrangler/**'] },
  },
  // A versão final é testada com as mesmas travas da hospedagem.
  preview: { headers: Object.fromEntries(readFileSync('public/_headers', 'utf8').split('\n').slice(1).filter(Boolean).map((l) => [l.slice(0, l.indexOf(':')).trim(), l.slice(l.indexOf(':') + 1).trim()])) },
  // As contas de som e de imagem passam de 5 s em computador ocupado.
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts'], testTimeout: 20_000 },
})
