import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANGELOG } from '../constants/changelog.js';
import { formatChangelogMarkdown } from '../utils/changelog.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const targetPath = path.join(rootDir, 'CHANGELOG.md');

const markdown = formatChangelogMarkdown(CHANGELOG);
fs.writeFileSync(targetPath, markdown, 'utf8');
console.log(`Generated ${targetPath} (${CHANGELOG.length} releases)`);
