import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { app } from '../src/app.js';
import { buildOpenApiSpec } from '../src/modules/openapi/index.js';

describe('Modular OpenAPI Specification & Documentation UI', () => {
  test('buildOpenApiSpec compiles all module OpenAPI fragments', () => {
    const spec = buildOpenApiSpec();

    assert.equal(spec.openapi, '3.0.3');
    assert.equal(spec.info.title, 'COFFER Institutional Digital Asset Custody API');
    assert.ok(spec.tags.length >= 10, 'Should contain at least 10 domain tags');
    assert.ok(Object.keys(spec.paths).length >= 40, 'Should contain all 40+ endpoints');
    assert.ok(Object.keys(spec.components.schemas).length >= 10, 'Should contain component schemas');

    // Specific endpoints from modules
    assert.ok(spec.paths['/v1/vault/accounts'], 'Vault accounts endpoint present');
    assert.ok(spec.paths['/v1/transactions'], 'Transactions endpoint present');
    assert.ok(spec.paths['/v1/external_wallets'], 'External wallets endpoint present');
    assert.ok(spec.paths['/v1/tap/active'], 'TAP policy endpoint present');
    assert.ok(spec.paths['/v1/webhooks'], 'Webhooks endpoint present');
    assert.ok(spec.paths['/v1/users'], 'Users endpoint present');
    assert.ok(spec.paths['/v1/estimate_network_fee'], 'Fee estimation endpoint present');
    assert.ok(spec.paths['/v1/gas_station'], 'Gas station endpoint present');
    assert.ok(spec.paths['/health'], 'Health probe endpoint present');
    assert.ok(spec.paths['/api/console/dashboard'], 'Console dashboard endpoint present');
    assert.ok(spec.paths['/api/console/mpc-cluster'], 'MPC cluster telemetry endpoint present');
  });

  test('GET /openapi.json returns HTTP 200 with JSON schema', async () => {
    const server = app.listen(0);
    const port = server.address().port;

    try {
      const res = await fetch(`http://127.0.0.1:${port}/openapi.json`);
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type') || '', /application\/json/);

      const json = await res.json();
      assert.equal(json.openapi, '3.0.3');
      assert.ok(json.paths['/v1/vault/accounts']);
    } finally {
      server.close();
    }
  });

  test('GET /docs returns HTTP 200 with interactive Swagger UI HTML', async () => {
    const server = app.listen(0);
    const port = server.address().port;

    try {
      const res = await fetch(`http://127.0.0.1:${port}/docs`);
      assert.equal(res.status, 200);
      assert.match(res.headers.get('content-type') || '', /text\/html/);

      const html = await res.text();
      assert.ok(html.includes('SwaggerUIBundle'), 'Should embed Swagger UI bundle');
      assert.ok(html.includes('/openapi.json'), 'Should point to /openapi.json');
    } finally {
      server.close();
    }
  });
});

