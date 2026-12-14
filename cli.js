#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { check } from './check.js';

const usage = 'Usage: arabic-i18n-check [--json] [--strict] [--no-plurals] source.json ar.json';
function read(file) {
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Invalid JSON in ' + file);
  }
}

function main(args) {
  if (args.includes('--help')) {
    console.log(usage);
    return 0;
  }
  const flags = args.filter(x => x.startsWith('-'));
  const files = args.filter(x => !x.startsWith('-'));
  if (files.length !== 2 || flags.some(x => !['--strict','--json','--no-plurals'].includes(x))) {
    throw new Error(usage);
  }
  const issues = check(read(files[0]), read(files[1]), {
    strict: flags.includes('--strict'),
    plurals: !flags.includes('--no-plurals')
  });
  if (flags.includes('--json')) {
    console.log(JSON.stringify(issues, null, 2));
  } else {
    for (const {path, code, missing, extra} of issues) {
      const detail = missing ? ' ' + JSON.stringify({missing, extra}) : '';
      console.log(code + ' ' + JSON.stringify(path) + detail);
    }
    console.log(issues.length + ' problem(s)');
  }
  return issues.length ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
