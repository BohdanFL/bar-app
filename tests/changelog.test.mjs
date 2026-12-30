import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    CHANGELOG_SECTIONS,
    formatChangelogDate,
    getVisibleChangeSections,
    formatChangelogMarkdown,
} from '../utils/changelog.js';
import { CHANGELOG, LATEST_VERSION } from '../constants/changelog.js';
import appConfigFactory from '../app.config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

test('CHANGELOG_SECTIONS defines ordered Ukrainian labels and theme tones', () => {
    assert.deepEqual(
        CHANGELOG_SECTIONS.map((s) => ({
            key: s.key,
            label: s.label,
            tone: s.tone,
        })),
        [
            { key: 'added', label: 'Нове', tone: 'ready' },
            { key: 'improved', label: 'Покращено', tone: 'pending' },
            { key: 'fixed', label: 'Виправлено', tone: 'preparing' },
        ]
    );
});

test('formatChangelogDate formats valid ISO dates in Ukrainian without timezone drift', () => {
    assert.equal(formatChangelogDate('2026-12-31'), '31 грудня 2026');
    assert.equal(formatChangelogDate('2025-08-03'), '3 серпня 2025');
    assert.equal(formatChangelogDate('2026-01-09'), '9 січня 2026');
});

test('formatChangelogDate safely handles invalid or empty dates', () => {
    assert.equal(formatChangelogDate(''), '');
    assert.equal(formatChangelogDate(null), '');
    assert.equal(formatChangelogDate(undefined), '');
    assert.equal(formatChangelogDate('2026-13-40'), '2026-13-40');
    assert.equal(formatChangelogDate('soon'), 'soon');
});

test('getVisibleChangeSections omits empty sections and trims whitespace', () => {
    const entry = {
        version: '1.1.0',
        date: '2026-12-31',
        changes: {
            added: ['  Нова сторінка змін  ', '   ', ''],
            improved: [],
            fixed: ['Виправлено баг меню'],
        },
    };

    const sections = getVisibleChangeSections(entry);
    assert.deepEqual(sections, [
        {
            key: 'added',
            label: 'Нове',
            tone: 'ready',
            items: ['Нова сторінка змін'],
        },
        {
            key: 'fixed',
            label: 'Виправлено',
            tone: 'preparing',
            items: ['Виправлено баг меню'],
        },
    ]);
});

test('getVisibleChangeSections handles missing changes object safely', () => {
    assert.deepEqual(getVisibleChangeSections(null), []);
    assert.deepEqual(getVisibleChangeSections({ version: '1.0.0' }), []);
});

test('formatChangelogMarkdown renders deterministic Ukrainian Markdown', () => {
    const md = formatChangelogMarkdown([
        {
            version: '1.1.0',
            date: '2026-12-31',
            title: 'Оновлення додатку',
            changes: {
                added: ['Додано екран «Що нового».'],
                improved: [],
                fixed: ['Виправлено оновлення меню.'],
            },
        },
        {
            version: '1.0.0',
            date: '2025-08-03',
            changes: {
                added: ['Перший реліз.'],
            },
        },
    ]);

    const expected = [
        '# Список змін — Притулок бармена',
        '',
        '> Цей файл генерується автоматично з `constants/changelog.js` командою `yarn changelog:md`.',
        '',
        '## v1.1.0 — 2026-12-31 — Оновлення додатку',
        '',
        '### Нове',
        '- Додано екран «Що нового».',
        '',
        '### Виправлено',
        '- Виправлено оновлення меню.',
        '',
        '## v1.0.0 — 2025-08-03',
        '',
        '### Нове',
        '- Перший реліз.',
        '',
    ].join('\n');

    assert.equal(md, expected);
});

test('CHANGELOG entries are valid, non-empty, and have unique semver versions', () => {
    assert.ok(Array.isArray(CHANGELOG) && CHANGELOG.length >= 2);

    const seen = new Set();
    for (const entry of CHANGELOG) {
        assert.match(entry.version, /^\d+\.\d+\.\d+$/);
        assert.equal(
            seen.has(entry.version),
            false,
            `Duplicate version: ${entry.version}`
        );
        seen.add(entry.version);
        assert.match(entry.date, /^\d{4}-\d{2}-\d{2}$/);
        assert.ok(
            getVisibleChangeSections(entry).length > 0,
            `Release v${entry.version} must have at least one change item`
        );
    }

    assert.equal(LATEST_VERSION, CHANGELOG[0].version);
});

test('LATEST_VERSION is synced with package.json and app.config.js', () => {
    const pkg = JSON.parse(
        fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8')
    );
    const appConfig = appConfigFactory();

    assert.equal(pkg.version, LATEST_VERSION);
    assert.equal(appConfig.expo.version, LATEST_VERSION);
});

test('CHANGELOG.md in repo root matches generated markdown from constants/changelog.js', () => {
    const changelogMdPath = path.join(ROOT_DIR, 'CHANGELOG.md');
    const actual = fs
        .readFileSync(changelogMdPath, 'utf8')
        .replace(/\r\n/g, '\n');
    const expected = formatChangelogMarkdown(CHANGELOG);

    assert.equal(actual, expected);
});
