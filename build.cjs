const fs = require('node:fs');
const { transformSync } = require('esbuild');

for (const [loader, files, output] of [
  ['js', ['js/app.js', 'js/views.js'], 'js/app.min.js'],
  ['css', ['css/style.css'], 'css/style.min.css']
]) {
  const source = files.map(file => fs.readFileSync(file, 'utf8').replaceAll('\r\n', '\n')).join('\n');
  // Classic script retains global handler names referenced by HTML.
  const { code } = transformSync(source, { loader, minify: true, charset: 'utf8', target: 'es2020' });
  fs.writeFileSync(output, code);
  console.log(output, Buffer.byteLength(source), '->', Buffer.byteLength(code));
}
