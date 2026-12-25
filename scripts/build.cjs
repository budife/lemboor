const fs = require('node:fs');
const { transformSync } = require('esbuild');

const fontRoot = 'node_modules/@fontsource-variable/inter/';
for (const dir of ['js', 'css', 'fonts']) fs.mkdirSync(dir, { recursive: true });
fs.copyFileSync(fontRoot + 'files/inter-latin-wght-normal.woff2', 'fonts/inter.woff2');
fs.copyFileSync(fontRoot + 'LICENSE', 'fonts/Inter-LICENSE.txt');

for (const [loader, files, output] of [
  ['js', ['src/js/app.js', 'src/js/data.js', 'src/js/features.js', 'src/js/timer.js', 'src/js/cat.js', 'src/js/backup.js', 'src/js/views.js'], 'js/app.min.js'],
  ['css', ['src/css/style.css'], 'css/style.min.css']
]) {
  let source = files.map(file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')).join('\n');
  if (loader === 'js') {
    const release = require('node:crypto').createHash('sha256').update(source);
    for (const file of ['index.html','src/css/style.css']) {
      release.update(fs.readFileSync(file,'utf8').replaceAll('\r\n','\n'));
    }
    source = source.replace('__LEMBOOR_RELEASE__', release.digest('hex').slice(0,16));
  }
  // Classic script retains global handler names referenced by HTML.
  const { code } = transformSync(source, { loader, minify: true, charset: 'utf8', target: 'es2020' });
  fs.writeFileSync(output, code);
  console.log(output, Buffer.byteLength(source), '->', Buffer.byteLength(code));
}

// Update the worker only when the offline assets change.
const hash = require('node:crypto').createHash('sha256');
const worker = fs.readFileSync('sw.js','utf8').replaceAll('\r\n','\n');
for (const [,asset] of worker.matchAll(/'\.\/([^']+)'/g)) {
  hash.update(asset.endsWith('.woff2') ? fs.readFileSync(asset) :
    fs.readFileSync(asset,'utf8').replaceAll('\r\n','\n'));
}
fs.writeFileSync('sw.js', worker.replace(/^const CACHE_NAME = .*;/,
  'const CACHE_NAME = "lemboor-' + hash.digest('hex').slice(0,16) + '";'));
