'use strict';
const fs = require('node:fs');
const read = path => fs.readFileSync(path, 'utf8').replace(/\r\n/g,'\n');
const demo = JSON.stringify(JSON.parse(read('examples/demo.json'))).replaceAll('<','\\u003c');
const source = [read('engine.js'), 'const demo = '+demo+';', read('view.js'), read('app.js')].join('\n');
if (/<\/script/i.test(source)) throw Error('Unexpected script tag');
fs.writeFileSync('index.html', read('shell.html').replace('/*SOURCE*/',()=>source)
  .replaceAll('APPNAME',require('./package.json').name));
