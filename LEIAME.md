# Gradus, app

```
npm install
npm run dev          # http://localhost:5173/?demo=meio para ver com dados de exemplo
npm test             # motor de regras (Vitest)
npx playwright install chromium   # uma vez
npm run e2e          # ponta a ponta (Playwright) contra o build, com GitHub falso
npm run build        # dist/ para o GitHub Pages (base /rotina-ferias/)
npx vite preview --port 4173
python3 tools/telas.py http://localhost:4173/rotina-ferias/ ../replica/clone-screens   # capturas
python3 tools/fluxo.py http://localhost:4173/rotina-ferias/                            # fluxo só com teclado
```

Sem `?demo`, o app usa os dados reais deste aparelho e o relógio real.
