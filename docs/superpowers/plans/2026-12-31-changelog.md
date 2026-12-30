# Changelog («Що нового» та `CHANGELOG.md`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Додати в «Притулок бармена» структурований список змін українською мовою (`constants/changelog.js`), автоматично генерований `CHANGELOG.md`, правило підтримки для AI-агентів (`AGENTS.md`) та екран «Що нового» (`/changelog`), доступний зі стартового екрана.

**Architecture:** `constants/changelog.js` слугує єдиним джерелом правди для релізів (`CHANGELOG`, `LATEST_VERSION`). Чистий модуль `utils/changelog.js` забезпечує форматування дат українською, фільтрацію непорожніх секцій та генерацію Markdown для `scripts/generate-changelog-md.mjs` → `CHANGELOG.md`, а `app/changelog.jsx` і `app/index.jsx` рендерять UI в стилі `BARMAN_THEME` без додаткових залежностей і без авто-попапів/бейджів.

**Tech Stack:** Expo 53, Expo Router 5, React Native 0.79 / React Native Web, Node.js 24 (`node --test`), `BARMAN_THEME`.

## Global Constraints

- Єдине джерело даних релізів: `constants/changelog.js` (ESM-експорти `CHANGELOG`, `LATEST_VERSION`).
- Версія синхронізована між `constants/changelog.js` (`LATEST_VERSION`), `package.json` (`version`) та `app.config.js` (`expo.version`) — початкове значення `1.1.0`.
- Жодних нових npm-залежностей, авто-попапів, бейджів непрочитаних версій чи записів у `AsyncStorage` / Firestore.
- Усі користувацькі тексти — живою, зрозумілою українською мовою без технічного жаргону.
- Стилі UI використовують `BARMAN_THEME` з `constants/barmanTheme.js` та `useResponsive` з `hooks/useResponsive.js`.
- Підтримка платформ: web (Vercel SPA через `yarn build:web`) і Android/iOS (Expo Router).
- У робочому дереві можуть бути некомічені зміни з інших задач — завжди робити селективний `git add <exact paths>`.

---

### Task 1: Чисті утиліти списку змін (`utils/changelog.js`)

**Files:**
- Create: `utils/changelog.js`
- Test: `tests/changelog.test.mjs`

**Interfaces:**
- Consumes: none (pure JS module, no React Native or Node built-in dependencies).
- Produces:
  - `CHANGELOG_SECTIONS`: `Array<{ key: 'added' | 'improved' | 'fixed', label: string, tone: 'ready' | 'pending' | 'preparing' }>`
  - `formatChangelogDate(isoDate: string): string` — converts `'YYYY-MM-DD'` to Ukrainian date `'31 грудня 2026'`; returns original string on invalid format or `''` on empty/non-string.
  - `getVisibleChangeSections(entry: { changes?: Record<string, string[]> }): Array<{ key: string, label: string, tone: string, items: string[] }>` — returns only non-empty trimmed sections in fixed order (`added`, `improved`, `fixed`).
  - `formatChangelogMarkdown(entries: Array<{ version: string, date?: string, title?: string, changes?: Record<string, string[]> }>): string` — returns deterministic Ukrainian Markdown with trailing `\n`.

- [ ] **Step 1: Написати failing unit-тести у `tests/changelog.test.mjs`**

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    CHANGELOG_SECTIONS,
    formatChangelogDate,
    getVisibleChangeSections,
    formatChangelogMarkdown,
} from '../utils/changelog.js';

test('CHANGELOG_SECTIONS defines ordered Ukrainian labels and theme tones', () => {
    assert.deepEqual(
        CHANGELOG_SECTIONS.map((s) => ({ key: s.key, label: s.label, tone: s.tone })),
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
```

- [ ] **Step 2: Запустити тести й переконатися, що вони падають**

Run: `node --test tests/changelog.test.mjs`  
Expected: FAIL із `ERR_MODULE_NOT_FOUND` (модуль `../utils/changelog.js` ще не існує).

- [ ] **Step 3: Реалізувати `utils/changelog.js`**

```javascript
export const CHANGELOG_SECTIONS = [
    { key: 'added', label: 'Нове', tone: 'ready' },
    { key: 'improved', label: 'Покращено', tone: 'pending' },
    { key: 'fixed', label: 'Виправлено', tone: 'preparing' },
];

const UKRAINIAN_MONTHS_GENITIVE = [
    'січня',
    'лютого',
    'березня',
    'квітня',
    'травня',
    'червня',
    'липня',
    'серпня',
    'вересня',
    'жовтня',
    'листопада',
    'грудня',
];

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const formatChangelogDate = (isoDate) => {
    if (typeof isoDate !== 'string') return '';
    const trimmed = isoDate.trim();
    if (!trimmed) return '';

    const match = ISO_DATE_RE.exec(trimmed);
    if (!match) return trimmed;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);

    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return trimmed;
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() !== month - 1 ||
        probe.getUTCDate() !== day
    ) {
        return trimmed;
    }

    return `${day} ${UKRAINIAN_MONTHS_GENITIVE[month - 1]} ${year}`;
};

export const getVisibleChangeSections = (entry) => {
    const changes = entry?.changes;
    if (!changes || typeof changes !== 'object') return [];

    return CHANGELOG_SECTIONS.reduce((acc, section) => {
        const rawItems = changes[section.key];
        if (!Array.isArray(rawItems)) return acc;

        const items = rawItems
            .map((item) => (typeof item === 'string' ? item.trim() : ''))
            .filter(Boolean);

        if (items.length > 0) {
            acc.push({
                ...section,
                items,
            });
        }
        return acc;
    }, []);
};

export const formatChangelogMarkdown = (entries = []) => {
    const lines = [
        '# Список змін — Притулок бармена',
        '',
        '> Цей файл генерується автоматично з `constants/changelog.js` командою `yarn changelog:md`.',
        '',
    ];

    const list = Array.isArray(entries) ? entries : [];
    for (const entry of list) {
        const version = (entry?.version || '').trim();
        const date = (entry?.date || '').trim();
        const title = (entry?.title || '').trim();

        const headingParts = [`v${version}`];
        if (date) headingParts.push(date);
        if (title) headingParts.push(title);

        lines.push(`## ${headingParts.join(' — ')}`);
        lines.push('');

        const sections = getVisibleChangeSections(entry);
        for (const section of sections) {
            lines.push(`### ${section.label}`);
            for (const item of section.items) {
                lines.push(`- ${item}`);
            }
            lines.push('');
        }
    }

    return `${lines.join('\n').trimEnd()}\n`;
};
```

- [ ] **Step 4: Запустити тести й перевірити, що всі проходять**

Run: `node --test tests/changelog.test.mjs`  
Expected: PASS (6 tests passed, 0 failed).

- [ ] **Step 5: Селективний коміт Task 1**

```powershell
git add utils/changelog.js tests/changelog.test.mjs
git commit -m "feat: add changelog formatting and markdown utilities"
```

---

### Task 2: Дані релізів (`constants/changelog.js`), генератор `CHANGELOG.md`, синхронізація версій та `AGENTS.md`

**Files:**
- Create: `constants/changelog.js`
- Create: `scripts/generate-changelog-md.mjs`
- Create: `CHANGELOG.md`
- Create: `AGENTS.md`
- Modify: `package.json:1-12` (bump `"version"` to `"1.1.0"`, add `"changelog:md"` script)
- Modify: `app.config.js:1-8` (bump `version` to `'1.1.0'`)
- Modify: `tests/changelog.test.mjs` (add data integrity, version sync, and `CHANGELOG.md` sync tests)

**Interfaces:**
- Consumes: `formatChangelogMarkdown`, `getVisibleChangeSections` from `utils/changelog.js`.
- Produces:
  - `constants/changelog.js`: `CHANGELOG: Array<{ version: string, date: string, title?: string, changes: { added?: string[], improved?: string[], fixed?: string[] } }>`, `LATEST_VERSION: string`
  - `scripts/generate-changelog-md.mjs`: runnable CLI (`yarn changelog:md`) writing root `CHANGELOG.md`.
  - `AGENTS.md`: project rules instructing AI agents when and how to update `constants/changelog.js`, version fields, and `CHANGELOG.md`.

- [ ] **Step 1: Додати failing тести цілісності даних і синхронізації в `tests/changelog.test.mjs`**

Додати імпорти на початок `tests/changelog.test.mjs`:

```javascript
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHANGELOG, LATEST_VERSION } from '../constants/changelog.js';
import appConfigFactory from '../app.config.js';
```

Та додати тести в кінець `tests/changelog.test.mjs`:

```javascript
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');

test('CHANGELOG entries are valid, non-empty, and have unique semver versions', () => {
    assert.ok(Array.isArray(CHANGELOG) && CHANGELOG.length >= 2);

    const seen = new Set();
    for (const entry of CHANGELOG) {
        assert.match(entry.version, /^\d+\.\d+\.\d+$/);
        assert.equal(seen.has(entry.version), false, `Duplicate version: ${entry.version}`);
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
    const actual = fs.readFileSync(changelogMdPath, 'utf8').replace(/\r\n/g, '\n');
    const expected = formatChangelogMarkdown(CHANGELOG);

    assert.equal(actual, expected);
});
```

- [ ] **Step 2: Запустити тести й переконатися, що нові тести падають**

Run: `node --test tests/changelog.test.mjs`  
Expected: FAIL із `ERR_MODULE_NOT_FOUND` (модуль `../constants/changelog.js` ще не існує).

- [ ] **Step 3: Створити `constants/changelog.js` зі стартовою історією версій**

```javascript
export const CHANGELOG = [
    {
        version: '1.1.0',
        date: '2026-12-31',
        title: 'Збереження сесій, керування меню та список змін',
        changes: {
            added: [
                'Додано сторінку «Що нового» зі списком оновлень додатку — відкривається зі стартового екрана.',
                'Додано збереження сесій для клієнтів і бармена, а також швидке повернення до останньої кімнати та вихід із профілю.',
                'Додано архів замовлень у панелі бармена.',
                'Додано керування видимістю напоїв: бармен може вмикати або приховувати коктейлі в гостьовому меню.',
                'Додано текстове відображення наявності інгредієнтів у сховищі.',
            ],
            improved: [
                'Позиція вибраного коктейлю тепер зберігається при поверненні з оформлення замовлення.',
            ],
            fixed: [
                'Виправлено оновлення меню при перемиканні клієнта між різними кімнатами.',
                'Виправлено помилку оновлення стану під час рендеру на екрані гостя.',
            ],
        },
    },
    {
        version: '1.0.0',
        date: '2025-08-03',
        title: 'Перший реліз «Притулку бармена»',
        changes: {
            added: [
                'Створено окремі інтерфейси для гостя та бармена з підключенням до кімнати.',
                'Додано керування меню коктейлів, сховищем інгредієнтів та чергою замовлень у реальному часі.',
                'Додано сторінку оформлення замовлення для гостей та сортування замовлень бармена за часом створення.',
            ],
            improved: [],
            fixed: [
                'Виправлено відображення валюти та оформлення замовлень від імені гостя.',
            ],
        },
    },
];

export const LATEST_VERSION = CHANGELOG[0]?.version || '1.0.0';
```

- [ ] **Step 4: Створити `scripts/generate-changelog-md.mjs`**

```javascript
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
```

- [ ] **Step 5: Оновити версію до `1.1.0` у `package.json` та `app.config.js`, і додати скрипт `changelog:md` у `package.json`**

У `package.json`:
```json
    "name": "bar-app",
    "version": "1.1.0",
    "main": "expo-router/entry",
    "scripts": {
        "start": "expo start",
        "android": "expo run:android",
        "ios": "expo run:ios",
        "web": "expo start --web",
        "build:web": "expo export --platform web && node scripts/fix-web-assets.js",
        "changelog:md": "node scripts/generate-changelog-md.mjs"
    },
```

У `app.config.js`:
```javascript
export default () => ({
    expo: {
        name: 'Притулок бармена',
        slug: 'bar-app',
        version: '1.1.0',
```

- [ ] **Step 6: Згенерувати `CHANGELOG.md` та створити `AGENTS.md`**

Run: `node scripts/generate-changelog-md.mjs`  
Expected: `Generated D:\User\Desktop\IT\projects\bar-app\CHANGELOG.md (2 releases)`

Створити `AGENTS.md` у корені проєкту:

```markdown
# Інструкції для агентів — Притулок бармена (`bar-app`)

## Ведення списку змін (Changelog)

Список змін підтримується автоматично агентами. Єдине джерело даних — `constants/changelog.js`.

### Коли оновлювати
- Після кожної завершеної користувацької фічі, помітного покращення UX/UI або виправлення бага, що впливає на бармена чи гостя.

### Коли НЕ оновлювати
- Суто технічні зміни без ефекту для користувача: дизайн-спеки, плани реалізації, внутрішній рефакторинг, конфігурація розробника чи тести без змін поведінки.

### Як оновлювати
1. Відкрий `constants/changelog.js` і додай 1–2 лаконічні пункти зрозумілою **українською мовою** з точки зору користувача (без назв файлів, компонентів чи технічного жаргону) у відповідну секцію (`added`, `improved` або `fixed`).
2. Якщо зміни входять до поточного оновлення з тією ж датою — допиши їх у верхній запис `CHANGELOG[0]`. Якщо починається новий реліз — додай новий запис на початок масиву `CHANGELOG` і синхронізуй `version` у `package.json` та `app.config.js`.
3. Запусти генерацію `CHANGELOG.md`:
   ```bash
   yarn changelog:md
   ```
4. Перевір тести:
   ```bash
   node --test tests/changelog.test.mjs
   ```
5. Закоміть оновлені `constants/changelog.js` та `CHANGELOG.md` (і за потреби `package.json`, `app.config.js`).
```

- [ ] **Step 7: Запустити всі тести й перевірити, що вони проходять**

Run: `node --test tests/changelog.test.mjs`  
Expected: PASS (9 tests passed, 0 failed).

- [ ] **Step 8: Селективний коміт Task 2**

```powershell
git add constants/changelog.js scripts/generate-changelog-md.mjs CHANGELOG.md AGENTS.md package.json app.config.js tests/changelog.test.mjs
git commit -m "feat: add changelog data, markdown generator, and agent maintenance rules"
```

---

### Task 3: Екран «Що нового» (`app/changelog.jsx`) та точка входу на стартовому екрані (`app/index.jsx`)

**Files:**
- Create: `app/changelog.jsx`
- Modify: `app/index.jsx:1-20,165-205,295-318` (import `LATEST_VERSION`, add centered subtle bottom link `v{LATEST_VERSION} · Що нового` navigating to `/changelog`)

**Interfaces:**
- Consumes:
  - `CHANGELOG`, `LATEST_VERSION` from `constants/changelog.js`
  - `formatChangelogDate`, `getVisibleChangeSections` from `utils/changelog.js`
  - `BARMAN_THEME as T` from `constants/barmanTheme.js`
  - `useResponsive` from `hooks/useResponsive.js`
- Produces:
  - Route `/changelog` (`app/changelog.jsx`) displaying release history in `BARMAN_THEME`.
  - Start screen link in `app/index.jsx` navigating via `router.push('/changelog')`.

- [ ] **Step 1: Створити екран `app/changelog.jsx`**

```jsx
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CHANGELOG, LATEST_VERSION } from '../constants/changelog';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import useResponsive from '../hooks/useResponsive';
import {
    formatChangelogDate,
    getVisibleChangeSections,
} from '../utils/changelog';

const ChangelogScreen = () => {
    const { isDesktop } = useResponsive();
    const releases = Array.isArray(CHANGELOG) ? CHANGELOG : [];

    const handleBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/');
        }
    };

    return (
        <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
            <View
                style={[
                    styles.container,
                    isDesktop && styles.containerDesktop,
                ]}>
                <View style={styles.header}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.backBtn,
                            pressed && { opacity: 0.8 },
                        ]}
                        onPress={handleBack}
                        accessibilityRole="button"
                        accessibilityLabel="Назад">
                        <Ionicons
                            name="arrow-back"
                            size={18}
                            color={T.textPrimary}
                        />
                        <Text style={styles.backBtnText}>Назад</Text>
                    </Pressable>

                    <View style={styles.titleBlock}>
                        <Text
                            style={[
                                styles.pageTitle,
                                isDesktop && styles.pageTitleDesktop,
                            ]}>
                            Що нового
                        </Text>
                        <Text style={styles.pageSubtitle}>
                            Актуальна версія v{LATEST_VERSION}
                        </Text>
                    </View>
                </View>

                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}>
                    {releases.length === 0 ? (
                        <View style={styles.emptyCard}>
                            <Ionicons
                                name="sparkles-outline"
                                size={28}
                                color={T.textMuted}
                            />
                            <Text style={styles.emptyTitle}>
                                Список змін поки порожній
                            </Text>
                            <Text style={styles.emptyText}>
                                Тут з&apos;являтимуться нові можливості та
                                покращення «Притулку бармена».
                            </Text>
                        </View>
                    ) : (
                        releases.map((entry, index) => {
                            const isLatest = index === 0;
                            const formattedDate = formatChangelogDate(
                                entry.date
                            );
                            const sections = getVisibleChangeSections(entry);
                            const releaseTitle = (entry.title || '').trim();

                            return (
                                <View
                                    key={entry.version || String(index)}
                                    style={[
                                        styles.releaseCard,
                                        isLatest && styles.releaseCardLatest,
                                    ]}>
                                    <View style={styles.releaseHeader}>
                                        <View style={styles.versionRow}>
                                            <View
                                                style={[
                                                    styles.versionPill,
                                                    isLatest &&
                                                        styles.versionPillLatest,
                                                ]}>
                                                <Text
                                                    style={[
                                                        styles.versionPillText,
                                                        isLatest &&
                                                            styles.versionPillTextLatest,
                                                    ]}>
                                                    v{entry.version}
                                                </Text>
                                            </View>
                                            {isLatest && (
                                                <Text
                                                    style={styles.latestLabel}>
                                                    Актуальна
                                                </Text>
                                            )}
                                        </View>
                                        {!!formattedDate && (
                                            <Text style={styles.releaseDate}>
                                                {formattedDate}
                                            </Text>
                                        )}
                                    </View>

                                    {!!releaseTitle && (
                                        <Text style={styles.releaseTitle}>
                                            {releaseTitle}
                                        </Text>
                                    )}

                                    <View style={styles.sectionsList}>
                                        {sections.map((section) => {
                                            const palette =
                                                T.status[section.tone] ||
                                                T.status.pending;
                                            return (
                                                <View
                                                    key={section.key}
                                                    style={styles.sectionBlock}>
                                                    <View
                                                        style={[
                                                            styles.categoryBadge,
                                                            {
                                                                backgroundColor:
                                                                    palette.bg,
                                                                borderColor:
                                                                    palette.border,
                                                            },
                                                        ]}>
                                                        <Text
                                                            style={[
                                                                styles.categoryBadgeText,
                                                                {
                                                                    color: palette.text,
                                                                },
                                                            ]}>
                                                            {section.label}
                                                        </Text>
                                                    </View>

                                                    <View
                                                        style={
                                                            styles.itemsList
                                                        }>
                                                        {section.items.map(
                                                            (item, itemIdx) => (
                                                                <View
                                                                    key={`${section.key}-${itemIdx}`}
                                                                    style={
                                                                        styles.itemRow
                                                                    }>
                                                                    <Text
                                                                        style={
                                                                            styles.bullet
                                                                        }>
                                                                        •
                                                                    </Text>
                                                                    <Text
                                                                        style={
                                                                            styles.itemText
                                                                        }>
                                                                        {item}
                                                                    </Text>
                                                                </View>
                                                            )
                                                        )}
                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
};

export default ChangelogScreen;

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: T.bg,
        alignItems: 'center',
    },
    container: {
        flex: 1,
        width: '100%',
        maxWidth: 720,
        paddingHorizontal: 16,
        paddingTop: 12,
    },
    containerDesktop: {
        paddingHorizontal: 24,
        paddingTop: 20,
    },
    header: {
        gap: 14,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: T.border,
    },
    backBtn: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
    },
    backBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    titleBlock: {
        gap: 4,
    },
    pageTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 24,
        color: T.textPrimary,
    },
    pageTitleDesktop: {
        fontSize: 28,
    },
    pageSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingVertical: 18,
        paddingBottom: 36,
        gap: 14,
    },
    emptyCard: {
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 16,
        padding: 28,
        alignItems: 'center',
        gap: 10,
    },
    emptyTitle: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        textAlign: 'center',
    },
    emptyText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        lineHeight: 20,
        color: T.textMuted,
        textAlign: 'center',
    },
    releaseCard: {
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 16,
        padding: 18,
        gap: 14,
    },
    releaseCardLatest: {
        borderColor: T.borderStrong,
    },
    releaseHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
    },
    versionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    versionPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
    },
    versionPillLatest: {
        backgroundColor: T.accent,
        borderColor: T.accent,
    },
    versionPillText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '700',
        color: T.textPrimary,
        fontVariant: ['tabular-nums'],
    },
    versionPillTextLatest: {
        color: T.accentText,
    },
    latestLabel: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
        color: T.textMuted,
    },
    releaseDate: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
    },
    releaseTitle: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        lineHeight: 22,
    },
    sectionsList: {
        gap: 14,
    },
    sectionBlock: {
        gap: 8,
    },
    categoryBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
    },
    categoryBadgeText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '700',
    },
    itemsList: {
        gap: 6,
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
    },
    bullet: {
        fontFamily: T.fontSans,
        fontSize: 14,
        lineHeight: 21,
        color: T.textMuted,
    },
    itemText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 14,
        lineHeight: 21,
        color: T.textSecondary,
    },
});
```

- [ ] **Step 2: Додати стримане посилання `v{LATEST_VERSION} · Що нового` внизу `app/index.jsx`**

1. Додати імпорт на початку `app/index.jsx`:
```javascript
import { LATEST_VERSION } from '../constants/changelog';
```

2. Додати `Pressable` після закриваючого тегу `</View>` блоку `rolesStack` (всередині `styles.content`):
```jsx
                <Pressable
                    style={({ pressed }) => [
                        styles.changelogLink,
                        pressed && { opacity: 0.72 },
                    ]}
                    onPress={() => router.push('/changelog')}
                    accessibilityRole="button"
                    accessibilityLabel={`Версія ${LATEST_VERSION}, список змін`}>
                    <Ionicons
                        name="sparkles-outline"
                        size={15}
                        color={T.textMuted}
                    />
                    <Text style={styles.changelogLinkText}>
                        v{LATEST_VERSION} · Що нового
                    </Text>
                </Pressable>
```

3. Додати стилі у `StyleSheet.create(...)` в `app/index.jsx`:
```javascript
    changelogLink: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
    },
    changelogLinkText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '500',
        color: T.textMuted,
    },
```

- [ ] **Step 3: Перевірити автотести та веб-збірку**

Run: `node --test tests/changelog.test.mjs`  
Expected: PASS (9 tests passed, 0 failed).

Run: `yarn build:web`  
Expected: успішний Expo web export у `dist/` та `scripts/fix-web-assets.js` без помилок (exit code 0).

- [ ] **Step 4: Селективний коміт Task 3**

```powershell
git add app/changelog.jsx app/index.jsx
git commit -m "feat: add what's new changelog screen and start screen link"
```

> Примітка щодо `app/index.jsx`: якщо в робочому дереві на момент коміту є інші некомічені зміни в `app/index.jsx`, перевірити `git diff app/index.jsx` перед `git add`, щоб не зачепити сторонні правки або узгодити це з поточним станом гілки.
