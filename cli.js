#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const {solve,parse} = require('./engine');
const name = require('./package.json').name;
async function main() {
  const input = process.argv[2];
  if (input === '--help' || input === '-h') {
    console.log('Usage: node cli.js INPUT.json | use - for stdin. Exit 0 = report, 2 = error.');
    return;
  }
  if (process.argv.length !== 3) throw new Error('Provide one file or - for stdin');
  const stream = input === '-' ? process.stdin : fs.createReadStream(input);
  const chunks = [];
  let bytes = 0;
  for await (const chunk of stream) {
    bytes += chunk.length;
    if (bytes > 4000000) throw new Error('Input exceeds 4 MB');
    chunks.push(chunk);
  }
  const text = new TextDecoder('utf-8', {fatal:true}).decode(Buffer.concat(chunks));
  process.stdout.write(JSON.stringify(solve(parse(text)), null, 2) + '\n');
}
main().catch(err => {
  console.error(name + ': ' + (err.code ? 'Unable to read UTF-8 input' : err.message));
  process.exitCode = 2;
});
