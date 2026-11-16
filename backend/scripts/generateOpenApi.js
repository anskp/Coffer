/**
 * @file scripts/generateOpenApi.js
 * @description Compiles modular OpenAPI specifications from backend/src/modules/
 * into backend/openapi.json and root openapi.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildOpenApiSpec } from '../src/modules/openapi/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const spec = buildOpenApiSpec();
const jsonContent = JSON.stringify(spec, null, 2);

const backendOutputPath = path.resolve(__dirname, '../openapi.json');
const rootOutputPath = path.resolve(__dirname, '../../openapi.json');

fs.writeFileSync(backendOutputPath, jsonContent, 'utf8');
fs.writeFileSync(rootOutputPath, jsonContent, 'utf8');

console.log('✅ Compiled Modular OpenAPI specification:');
console.log(`   - Total Tags: ${spec.tags.length}`);
console.log(`   - Total Endpoints: ${Object.keys(spec.paths).length}`);
console.log(`   - Total Schemas: ${Object.keys(spec.components.schemas).length}`);
console.log(`   - Written to: ${backendOutputPath}`);
console.log(`   - Written to: ${rootOutputPath}`);

