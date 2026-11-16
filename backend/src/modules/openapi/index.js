/**
 * @file modules/openapi/index.js
 * @description Dynamic OpenAPI 3.0 Aggregator and Interactive Swagger Documentation UI.
 * Reads modular *.openapi.json files from all module folders and combines them into
 * a canonical OpenAPI 3.0.3 specification.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MODULES_DIR = path.resolve(__dirname, '..');

export function buildOpenApiSpec() {
  const baseSpec = {
    openapi: '3.0.3',
    info: {
      title: 'COFFER Institutional Digital Asset Custody API',
      version: '0.5.0',
      description:
        'Enterprise self-hosted digital asset custody platform and transaction control plane. Implements 100% compliant Fireblocks Platform API v2 facade and institutional console endpoints powered by MPCIUM threshold signing.',
      contact: {
        name: 'COFFER Engineering & Cryptographic Operations',
      },
      license: {
        name: 'Apache-2.0',
        url: 'https://www.apache.org/licenses/LICENSE-2.0',
      },
    },
    servers: [
      {
        url: 'http://localhost:3000',
        description: 'Local COFFER Server',
      },
      {
        url: 'http://localhost:3000/v1',
        description: 'Fireblocks API v2 Direct Prefix',
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Fireblocks v2 Bearer JWT containing bodyChecksum SHA-256 hash claim signed with API Principal private key.',
        },
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
          description: 'Client API Principal identifier UUID.',
        },
        IdempotencyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'Idempotency-Key',
          description: 'Unique UUID to guarantee mutation idempotency.',
        },
      },
      schemas: {},
    },
    tags: [],
    paths: {},
  };

  const moduleDirs = fs.readdirSync(MODULES_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== 'openapi')
    .map((entry) => entry.name);

  for (const moduleName of moduleDirs) {
    const dirPath = path.join(MODULES_DIR, moduleName);
    const files = fs.readdirSync(dirPath);
    const openApiFile = files.find((f) => f.endsWith('.openapi.json') || f === 'openapi.json');

    if (openApiFile) {
      try {
        const filePath = path.join(dirPath, openApiFile);
        const content = JSON.parse(fs.readFileSync(filePath, 'utf8'));

        // Merge Tags
        if (Array.isArray(content.tags)) {
          for (const tag of content.tags) {
            if (!baseSpec.tags.some((t) => t.name === tag.name)) {
              baseSpec.tags.push(tag);
            }
          }
        }

        // Merge Paths
        if (content.paths && typeof content.paths === 'object') {
          Object.assign(baseSpec.paths, content.paths);
        }

        // Merge Schemas
        if (content.components?.schemas && typeof content.components.schemas === 'object') {
          Object.assign(baseSpec.components.schemas, content.components.schemas);
        }
      } catch (err) {
        console.error(`[OPENAPI] Error parsing ${openApiFile} in module ${moduleName}:`, err.message);
      }
    }
  }

  return baseSpec;
}

export const openapiRouter = express.Router();

// Serves the full merged OpenAPI JSON
openapiRouter.get('/openapi.json', (req, res) => {
  const spec = buildOpenApiSpec();
  res.setHeader('Content-Type', 'application/json');
  res.json(spec);
});

// Interactive Swagger UI documentation view
openapiRouter.get('/docs', (req, res) => {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>COFFER API Documentation | Swagger UI</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui.css" />
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%233b82f6' stroke-width='2'><path d='M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z'/></svg>" />
  <style>
    body { margin: 0; background-color: #0B101B; }
    .swagger-ui .topbar { display: none; }
    .swagger-ui { filter: invert(88%) hue-rotate(180deg); max-width: 1200px; margin: 0 auto; padding: 20px; }
    .swagger-ui .info { margin: 20px 0; }
    .swagger-ui .info .title { color: #000; font-family: ui-sans-serif, system-ui, sans-serif; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5.11.0/swagger-ui-bundle.js"></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/openapi.json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [
          SwaggerUIBundle.presets.apis,
          SwaggerUIBundle.SwaggerUIStandalonePreset
        ],
        layout: "BaseLayout"
      });
    };
  </script>
</body>
</html>`;
  res.setHeader('Content-Type', 'text/html');
  res.send(html);
});

