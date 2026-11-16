import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const modulesDir = path.join(__dirname, '../src/modules');
const routeFiles = [];

function findRoutes(dir) {
  for (const item of fs.readdirSync(dir)) {
    const full = path.join(dir, item);
    if (fs.statSync(full).isDirectory()) findRoutes(full);
    else if (item.endsWith('.routes.js') || item === 'index.js') routeFiles.push(full);
  }
}
findRoutes(modulesDir);

const routesFound = [];
for (const file of routeFiles) {
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const match = line.match(/\.(get|post|put|patch|delete)\(\s*(\[[^\]]+\]|'[^']+'|"[^"]+")/);
    if (match) {
      const method = match[1].toUpperCase();
      let rawPath = match[2].trim();
      if (rawPath.startsWith('[')) {
        try {
          const clean = rawPath.replace(/'/g, '"');
          const arr = JSON.parse(clean);
          arr.forEach((p) => routesFound.push({ file: path.basename(file), method, path: p }));
        } catch {
          routesFound.push({ file: path.basename(file), method, path: rawPath });
        }
      } else {
        routesFound.push({ file: path.basename(file), method, path: rawPath.replace(/['"]/g, '') });
      }
    }
  }
}

fs.writeFileSync(path.join(__dirname, '../registered_routes.json'), JSON.stringify(routesFound, null, 2));
console.log('Total extracted routes:', routesFound.length);
