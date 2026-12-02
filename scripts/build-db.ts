import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseTrelloBoard } from '../src/parser/trelloParser.ts';
import type { RawTrelloBoard } from '../src/parser/trelloParser.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Automatically locate the Trello JSON export in the workspace root
const files = fs.readdirSync(rootDir).filter((f) => f.endsWith('.json') && /trello/i.test(f));
if (files.length === 0) {
  console.error('No Trello .json file found in workspace root.');
  process.exit(1);
}

const sourceFile = path.join(rootDir, files[0]);
console.log(`Reading Trello export: ${files[0]}`);
const raw = JSON.parse(fs.readFileSync(sourceFile, 'utf8')) as RawTrelloBoard;

const db = parseTrelloBoard(raw, files[0]);
const outPath = path.join(rootDir, 'src', 'data', 'seed-db.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(db, null, 2), 'utf8');

console.log(`Generated ${outPath}`);
console.log({
  units: db.units.length,
  activeUnits: db.units.filter((u) => !u.archived).length,
  materials: db.materials.length,
  accessories: db.accessories.length,
  zones: db.zones.length,
  raids: db.raids.length,
  synergies: db.synergies.length,
  weapons: db.weapons.length,
  gamepasses: db.gamepasses.length,
  codes: db.codes.length,
  auditFixes: db.meta.auditFixesApplied.length,
});
