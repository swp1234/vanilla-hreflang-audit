#!/usr/bin/env node
import { auditHreflangDirectory } from '../index.js';

const target = process.argv[2] || '.';
const originArg = process.argv.find((a) => a.startsWith('--origin='))?.split('=')[1];
const basePathArg = process.argv.find((a) => a.startsWith('--base-path='))?.split('=')[1];
const result = auditHreflangDirectory(target, { origin: originArg, basePath: basePathArg });
console.log(JSON.stringify(result, null, 2));
if (!result.ok) process.exitCode = 1;
