Have fun with bode-sketch at https://many-question.github.io/bode-sketch/

### Nyquist regression test

With Node.js installed, run:

```sh
npm install --no-save --no-package-lock playwright
npx playwright install chromium
node tests/nyquist-browser.cjs
```

Set `CHROMIUM_PATH` to use an existing Chromium installation. The test opens
the standalone page and imports YAML transfer functions through its file input.
