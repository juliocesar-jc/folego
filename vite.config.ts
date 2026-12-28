import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { localCoach } from './scripts/ia/local.mjs'

export default defineConfig({
  plugins: [
    react(),
    localCoach(),
    VitePWA({
      strategies: 'injectManifest', srcDir: 'src', filename: 'sw.ts', manifest: false, injectRegister: false,
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,webmanifest}'], globIgnores: ['**/*{cyrillic,vietnamese,devanagari}*', 'arte/**', 'vitrine/**'] },
    }),
  ],
  server: {
    proxy: { '/api': 'http://localhost:8787' },
    // `.dev.vars` guarda a chave da IA, e o Vite não o esconde sozinho. A lista substitui a de fábrica, por isso repete tudo.
    fs: { deny: ['.env', '.env.*', '.dev.vars', '.dev.vars.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/.wrangler/**'] },
  },
  // As contas de som e de imagem passam de 5 s em computador ocupado.
  test: { include: ['src/**/*.test.ts', 'tests/**/*.test.ts'], testTimeout: 20_000 },
})
