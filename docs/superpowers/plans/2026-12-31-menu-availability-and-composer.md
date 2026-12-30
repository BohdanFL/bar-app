# Menu Availability & Composer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hide drinks missing required ingredients from the guest menu, surface real-time ingredient availability and filters in the bartender menu, and add a preview-based "Скласти зі сховища" batch menu composer dialog.

**Architecture:** Extract all pure drink-availability status, sorting, formatting, and menu-diff planning logic into `utils/menuAvailability.js` on top of existing `calculateDrinkInfo`. Update `state/index.js` to count truly orderable drinks in `fetchRooms` and add a chunked Firestore `writeBatch` action `batchUpdateMenuVisibility`. Update the guest catalog (`app/guest.jsx`, `Components/GuestMenuCard.jsx`) and bartender menu (`app/(barman-tabs)/menu.jsx`, `Components/MenuItem.jsx`, new `Components/ComposeMenuDialog.jsx`) to consume these primitives without adding new Firestore fields.

**Tech Stack:** React Native / Expo Router (`expo@53`, `react@19`), Zustand (`state/index.js`), Firebase Firestore v11 (`writeBatch`, `doc`, `getDocs`, `onSnapshot`), `@rneui/base` (`Dialog`), `@expo/vector-icons/Ionicons`, Node.js 24 built-in test runner (`node --test`).

## Global Constraints

- **No schema changes:** Do not add new fields to Firestore `menu` or `storage` documents; `activeForOrder !== false` remains the bartender curation flag and `calculateDrinkInfo(drink, storage).isAvailable` remains the physical stock check.
- **Guest visibility formula:** A drink is visible to guests if and only if `drink.activeForOrder !== false && drinkInfo.isAvailable === true`.
- **No empty-state flicker:** Both guest menu (`app/guest.jsx`) and bartender menu (`app/(barman-tabs)/menu.jsx`) must wait for `isMenuLoaded && isStorageLoaded` before rendering the menu list or empty state.
- **Existing order detail screen intact:** Do not remove unavailable-drink handling in `app/guest_order.jsx` (needed for "Повторити замовлення" and live stock depletion while viewing).
- **Theme & platform:** Use `BARMAN_THEME` (`constants/barmanTheme.js`), React Native components (`Pressable`, `ScrollView`, `View`, `Text`, `Switch`, `ActivityIndicator`), and `@rneui/base` `Dialog`. Keep responsive layouts working on mobile (`375px`) and desktop (`1280px`).
- **Ukrainian UI copy:** All user-facing labels, buttons, empty states, and error messages must be in Ukrainian as specified in `docs/superpowers/specs/2026-12-31-menu-availability-and-composer-design.md`.
- **Selective git commits:** This working tree contains unrelated pre-existing modifications; always stage ONLY the exact files created/modified by the current task (`git add <paths>`).

---

## File Structure

- Create: `utils/menuAvailability.js` — pure helpers for guest visibility, 4 bartender states, missing-ingredient formatting, sorting, and compose plan generation.
- Create: `tests/menuAvailability.test.mjs` — unit tests for `utils/menuAvailability.js` using `node:test` and `node:assert/strict`.
- Modify: `state/index.js` — import `writeBatch` and `isDrinkVisibleToGuest`/`calculateDrinkInfo`; update `fetchRooms` to account for room `storage`; add `batchUpdateMenuVisibility(changes)`.
- Modify: `app/guest.jsx` — wait for `isStorageLoaded`, filter to guest-visible drinks, remove `onlyAvailable` chip/state and unavailable sorting, add distinct no-available-drinks empty state.
- Modify: `Components/GuestMenuCard.jsx` — clean up catalog-level unavailable badge/dimming UI while preserving card layout and props.
- Modify: `Components/MenuItem.jsx` — accept `drinkInfo` and `barmanState`, display 4 distinct states (`visible`, `missing_active`, `hidden_ready`, `hidden_missing`) with missing-ingredient hints.
- Modify: `app/(barman-tabs)/menu.jsx` — wait for `isStorageLoaded`, enrich & sort menu, add real-time stats subtitle, filter chips, empty-filter reset, and "Скласти зі сховища" button + badge.
- Create: `Components/ComposeMenuDialog.jsx` — preview modal with checkable "Додати в меню" and "Прибрати з меню" sections, select-all toggles, synced state, live resulting count, and inline error banner.

---

### Task 1: Pure Menu Availability & Compose Plan Module (`utils/menuAvailability.js`)

**Files:**
- Create: `utils/menuAvailability.js`
- Test: `tests/menuAvailability.test.mjs`

**Interfaces:**
- Consumes: `calculateDrinkInfo(drink, storage)` from `utils/drinkPricing.js`
- Produces:
  - `BARMAN_DRINK_STATES = { VISIBLE: 'visible', MISSING_ACTIVE: 'missing_active', HIDDEN_READY: 'hidden_ready', HIDDEN_MISSING: 'hidden_missing' }`
  - `isDrinkVisibleToGuest(drink, drinkInfo) => boolean`
  - `getBarmanDrinkState(drink, drinkInfo) => 'visible' | 'missing_active' | 'hidden_ready' | 'hidden_missing'`
  - `formatMissingIngredients(missingIngredients, maxVisible = 2) => string`
  - `enrichMenuWithAvailability(menu = [], storage = []) => Array<{ drink, info, barmanState }>`
  - `sortBarmanMenu(enrichedItems = []) => Array<{ drink, info, barmanState }>`
  - `buildMenuComposePlan(menu = [], storage = []) => { toEnable, toDisable, visibleCount, availableCount, missingActiveCount, totalCount }`

- [ ] **Step 1: Write the failing unit tests**

Create `tests/menuAvailability.test.mjs`:

```javascript
import test from 'node:test';
import assert from 'node:assert/strict';
import {
    BARMAN_DRINK_STATES,
    isDrinkVisibleToGuest,
    getBarmanDrinkState,
    formatMissingIngredients,
    enrichMenuWithAvailability,
    sortBarmanMenu,
    buildMenuComposePlan,
} from '../utils/menuAvailability.js';

const makeDrink = ({
    id,
    name,
    activeForOrder = true,
    ingredients = [],
}) => ({
    id,
    name,
    activeForOrder,
    ingredients,
});

const reqMl = (name, quantity = '50') => ({
    id: name,
    name,
    quantity,
    units: 'мл',
    isRequired: true,
});

const optItem = (name, units = 'шт') => ({
    id: name,
    name,
    quantity: '1',
    units,
    isRequired: false,
});

const makeBottle = (name, type, inStock = true) => ({
    id: name,
    name,
    type,
    volume: '0.7',
    price: '500',
    inStock,
});

test('isDrinkVisibleToGuest checks both activeForOrder and info.isAvailable', () => {
    assert.equal(isDrinkVisibleToGuest({ activeForOrder: true }, { isAvailable: true }), true);
    assert.equal(isDrinkVisibleToGuest({ activeForOrder: undefined }, { isAvailable: true }), true);
    assert.equal(isDrinkVisibleToGuest({ activeForOrder: false }, { isAvailable: true }), false);
    assert.equal(isDrinkVisibleToGuest({ activeForOrder: true }, { isAvailable: false }), false);
    assert.equal(isDrinkVisibleToGuest({ activeForOrder: false }, { isAvailable: false }), false);
    assert.equal(isDrinkVisibleToGuest(null, { isAvailable: true }), false);
    assert.equal(isDrinkVisibleToGuest({ activeForOrder: true }, null), false);
});

test('getBarmanDrinkState maps all 4 combinations', () => {
    assert.equal(
        getBarmanDrinkState({ activeForOrder: true }, { isAvailable: true }),
        BARMAN_DRINK_STATES.VISIBLE
    );
    assert.equal(
        getBarmanDrinkState({ activeForOrder: undefined }, { isAvailable: false }),
        BARMAN_DRINK_STATES.MISSING_ACTIVE
    );
    assert.equal(
        getBarmanDrinkState({ activeForOrder: false }, { isAvailable: true }),
        BARMAN_DRINK_STATES.HIDDEN_READY
    );
    assert.equal(
        getBarmanDrinkState({ activeForOrder: false }, { isAvailable: false }),
        BARMAN_DRINK_STATES.HIDDEN_MISSING
    );
});

test('formatMissingIngredients handles 0, 1, 2, 3 and 5 items', () => {
    assert.equal(formatMissingIngredients([]), '');
    assert.equal(formatMissingIngredients(null), '');
    assert.equal(formatMissingIngredients(['джин']), 'джин');
    assert.equal(formatMissingIngredients(['джин', 'тонік']), 'джин, тонік');
    assert.equal(formatMissingIngredients(['джин', 'вермут', 'кампарі']), 'джин, вермут +1');
    assert.equal(
        formatMissingIngredients(['джин', 'вермут', 'кампарі', 'ром', 'кола']),
        'джин, вермут +3'
    );
    assert.equal(
        formatMissingIngredients(['джин', 'вермут', 'кампарі'], 1),
        'джин +2'
    );
});

test('sortBarmanMenu orders groups visible -> missing_active -> hidden_ready -> hidden_missing and alphabetically inside groups', () => {
    const items = [
        { drink: { id: '1', name: 'Яблуко' }, barmanState: BARMAN_DRINK_STATES.HIDDEN_MISSING },
        { drink: { id: '2', name: 'Джин-Тонік' }, barmanState: BARMAN_DRINK_STATES.VISIBLE },
        { drink: { id: '3', name: 'Апероль' }, barmanState: BARMAN_DRINK_STATES.VISIBLE },
        { drink: { id: '4', name: 'Негроні' }, barmanState: BARMAN_DRINK_STATES.MISSING_ACTIVE },
        { drink: { id: '5', name: 'Мохіто' }, barmanState: BARMAN_DRINK_STATES.HIDDEN_READY },
        { drink: { id: '6', name: 'Б-52' }, barmanState: BARMAN_DRINK_STATES.MISSING_ACTIVE },
    ];

    const sorted = sortBarmanMenu(items);
    assert.deepEqual(
        sorted.map((x) => x.drink.id),
        ['3', '2', '6', '4', '5', '1']
    );
    // Does not mutate input array
    assert.equal(items[0].drink.id, '1');
});

test('buildMenuComposePlan splits toEnable and toDisable and computes counts accurately', () => {
    const storage = [
        makeBottle('Beefeater', 'Джин', true),
        makeBottle('Schweppes', 'Тонік', true),
        makeBottle('Bacardi', 'Ром', false),
    ];

    const menu = [
        // visible: active + available
        makeDrink({ id: 'gt', name: 'Джин-Тонік', activeForOrder: true, ingredients: [reqMl('Джин'), reqMl('Тонік')] }),
        // toDisable: active + missing
        makeDrink({ id: 'mojito', name: 'Мохіто', activeForOrder: true, ingredients: [reqMl('Ром'), optItem('Мʼята', 'г')] }),
        // toEnable: hidden + available
        makeDrink({ id: 'gin_neat', name: 'Джин чистий', activeForOrder: false, ingredients: [reqMl('Джин')] }),
        // toEnable: hidden + no required ml ingredients (always available)
        makeDrink({ id: 'lemonade', name: 'Лимонад', activeForOrder: false, ingredients: [optItem('Лайм', 'шт')] }),
        // hidden_missing: hidden + missing
        makeDrink({ id: 'cuba', name: 'Куба Лібре', activeForOrder: false, ingredients: [reqMl('Ром'), reqMl('Кола')] }),
    ];

    const plan = buildMenuComposePlan(menu, storage);
    assert.equal(plan.totalCount, 5);
    assert.equal(plan.visibleCount, 1);
    assert.equal(plan.availableCount, 3);
    assert.equal(plan.missingActiveCount, 1);
    assert.deepEqual(
        plan.toEnable.map((x) => x.drink.id),
        ['gin_neat', 'lemonade']
    );
    assert.deepEqual(
        plan.toDisable.map((x) => x.drink.id),
        ['mojito']
    );
});

test('buildMenuComposePlan handles empty storage and synced menu', () => {
    const menu = [
        makeDrink({ id: 'gt', name: 'Джин-Тонік', activeForOrder: false, ingredients: [reqMl('Джин')] }),
    ];
    const syncedPlan = buildMenuComposePlan(menu, []);
    assert.equal(syncedPlan.toEnable.length, 0);
    assert.equal(syncedPlan.toDisable.length, 0);
    assert.equal(syncedPlan.visibleCount, 0);
    assert.equal(syncedPlan.availableCount, 0);
    assert.equal(syncedPlan.totalCount, 1);

    const enriched = enrichMenuWithAvailability(menu, []);
    assert.equal(enriched.length, 1);
    assert.equal(enriched[0].barmanState, BARMAN_DRINK_STATES.HIDDEN_MISSING);
    assert.deepEqual(enriched[0].info.missingIngredients, ['джин']);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/menuAvailability.test.mjs`
Expected: FAIL with `ERR_MODULE_NOT_FOUND` for `../utils/menuAvailability.js`.

- [ ] **Step 3: Implement `utils/menuAvailability.js`**

Create `utils/menuAvailability.js`:

```javascript
import { calculateDrinkInfo } from './drinkPricing.js';

export const BARMAN_DRINK_STATES = {
    VISIBLE: 'visible',
    MISSING_ACTIVE: 'missing_active',
    HIDDEN_READY: 'hidden_ready',
    HIDDEN_MISSING: 'hidden_missing',
};

const BARMAN_STATE_PRIORITY = {
    [BARMAN_DRINK_STATES.VISIBLE]: 0,
    [BARMAN_DRINK_STATES.MISSING_ACTIVE]: 1,
    [BARMAN_DRINK_STATES.HIDDEN_READY]: 2,
    [BARMAN_DRINK_STATES.HIDDEN_MISSING]: 3,
};

export const isDrinkVisibleToGuest = (drink, drinkInfo) =>
    Boolean(drink && drink.activeForOrder !== false && drinkInfo?.isAvailable);

export const getBarmanDrinkState = (drink, drinkInfo) => {
    const isActive = drink?.activeForOrder !== false;
    const isAvailable = Boolean(drinkInfo?.isAvailable);

    if (isActive && isAvailable) return BARMAN_DRINK_STATES.VISIBLE;
    if (isActive && !isAvailable) return BARMAN_DRINK_STATES.MISSING_ACTIVE;
    if (!isActive && isAvailable) return BARMAN_DRINK_STATES.HIDDEN_READY;
    return BARMAN_DRINK_STATES.HIDDEN_MISSING;
};

export const formatMissingIngredients = (
    missingIngredients,
    maxVisible = 2
) => {
    if (!Array.isArray(missingIngredients) || missingIngredients.length === 0) {
        return '';
    }
    const cleaned = missingIngredients
        .map((item) => (item || '').trim())
        .filter(Boolean);
    if (cleaned.length === 0) return '';

    const visible = cleaned.slice(0, maxVisible);
    const overflow = cleaned.length - visible.length;
    return overflow > 0
        ? `${visible.join(', ')} +${overflow}`
        : visible.join(', ');
};

export const enrichMenuWithAvailability = (menu = [], storage = []) =>
    (Array.isArray(menu) ? menu : []).map((drink) => {
        const info = calculateDrinkInfo(drink, storage);
        const barmanState = getBarmanDrinkState(drink, info);
        return { drink, info, barmanState };
    });

export const sortBarmanMenu = (enrichedItems = []) =>
    [...enrichedItems].sort((a, b) => {
        const prioA = BARMAN_STATE_PRIORITY[a.barmanState] ?? 99;
        const prioB = BARMAN_STATE_PRIORITY[b.barmanState] ?? 99;
        if (prioA !== prioB) return prioA - prioB;

        const nameA = (a.drink?.name || '').trim();
        const nameB = (b.drink?.name || '').trim();
        return nameA.localeCompare(nameB, 'uk');
    });

export const buildMenuComposePlan = (menu = [], storage = []) => {
    const enriched = enrichMenuWithAvailability(menu, storage);
    const toEnable = [];
    const toDisable = [];
    let visibleCount = 0;
    let availableCount = 0;
    let missingActiveCount = 0;

    for (const item of enriched) {
        if (item.info.isAvailable) {
            availableCount += 1;
        }
        if (item.barmanState === BARMAN_DRINK_STATES.VISIBLE) {
            visibleCount += 1;
        } else if (item.barmanState === BARMAN_DRINK_STATES.MISSING_ACTIVE) {
            missingActiveCount += 1;
            toDisable.push({ drink: item.drink, info: item.info });
        } else if (item.barmanState === BARMAN_DRINK_STATES.HIDDEN_READY) {
            toEnable.push({ drink: item.drink, info: item.info });
        }
    }

    const byName = (a, b) =>
        (a.drink?.name || '').localeCompare(b.drink?.name || '', 'uk');
    toEnable.sort(byName);
    toDisable.sort(byName);

    return {
        toEnable,
        toDisable,
        visibleCount,
        availableCount,
        missingActiveCount,
        totalCount: enriched.length,
    };
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/menuAvailability.test.mjs`
Expected: PASS (all 6 tests passing, exit code 0).

- [ ] **Step 5: Commit**

```powershell
git add utils/menuAvailability.js tests/menuAvailability.test.mjs
git commit -m "feat: add menu availability and compose plan utilities"
```

---

### Task 2: Store Updates — Accurate Room Availability & Batch Menu Visibility (`state/index.js`)

**Files:**
- Modify: `state/index.js:1-25` (imports)
- Modify: `state/index.js:215-260` (`fetchRooms`)
- Modify: `state/index.js:400-415` (add `batchUpdateMenuVisibility` after `updateMenuItem`)

**Interfaces:**
- Consumes: `calculateDrinkInfo` from `utils/drinkPricing.js`, `isDrinkVisibleToGuest` from `utils/menuAvailability.js`
- Produces:
  - Updated `fetchRooms()` where each room's `menuCount` counts only drinks matching `isDrinkVisibleToGuest(drink, calculateDrinkInfo(drink, roomStorage))`
  - `batchUpdateMenuVisibility(changes: Array<{ id: string, activeForOrder: boolean }>) => Promise<{ ok: boolean, error?: string }>` on `useBarStore`

- [ ] **Step 1: Add imports in `state/index.js`**

Update the `firebase/firestore` import block and add imports for `calculateDrinkInfo` and `isDrinkVisibleToGuest`:

```javascript
import {
    collection,
    getDocs,
    doc,
    setDoc,
    updateDoc,
    deleteDoc,
    getDoc,
    query,
    where,
    onSnapshot,
    writeBatch,
} from 'firebase/firestore';
```

And right after `import { firestore, storage } from '../Firebase/firebaseConfig';`:

```javascript
import { calculateDrinkInfo } from '../utils/drinkPricing';
import { isDrinkVisibleToGuest } from '../utils/menuAvailability';
```

- [ ] **Step 2: Update `fetchRooms` in `state/index.js`**

Replace lines 220–244 inside `fetchRooms` so `menu` and `storage` are loaded in parallel per room and `menuCount` reflects truly orderable drinks:

```javascript
            const roomsWithCounts = await Promise.all(
                querySnapshot.docs.map(async (barDoc) => {
                    try {
                        const [menuSnap, storageSnap] = await Promise.all([
                            getDocs(
                                collection(
                                    firestore,
                                    `bars/${barDoc.id}/menu`
                                )
                            ),
                            getDocs(
                                collection(
                                    firestore,
                                    `bars/${barDoc.id}/storage`
                                )
                            ),
                        ]);
                        const roomStorage = storageSnap.docs.map((d) => ({
                            ...d.data(),
                            id: d.id,
                        }));
                        const activeMenuCount = menuSnap.docs.filter((d) => {
                            const drink = { ...d.data(), id: d.id };
                            const info = calculateDrinkInfo(drink, roomStorage);
                            return isDrinkVisibleToGuest(drink, info);
                        }).length;
                        return {
                            ...barDoc.data(),
                            id: barDoc.id,
                            menuCount: activeMenuCount,
                        };
                    } catch {
                        return {
                            ...barDoc.data(),
                            id: barDoc.id,
                            menuCount: 0,
                        };
                    }
                })
            );
```

- [ ] **Step 3: Add `batchUpdateMenuVisibility` in `state/index.js`**

Add right after `updateMenuItem` in `useBarStore`:

```javascript
    batchUpdateMenuVisibility: async (changes = []) => {
        if (!Array.isArray(changes) || changes.length === 0) {
            return { ok: true };
        }

        const CHUNK_SIZE = 450;
        try {
            const menuCol = getCollection(COLLECTIONS.menu, getUserPath(''));

            for (let i = 0; i < changes.length; i += CHUNK_SIZE) {
                const chunk = changes.slice(i, i + CHUNK_SIZE);
                const batch = writeBatch(firestore);
                for (const change of chunk) {
                    const itemRef = doc(menuCol, String(change.id));
                    batch.update(itemRef, {
                        activeForOrder: Boolean(change.activeForOrder),
                    });
                }
                await batch.commit();
            }

            const changeMap = new Map(
                changes.map((c) => [String(c.id), Boolean(c.activeForOrder)])
            );
            set((state) => ({
                menu: state.menu.map((item) => {
                    const key = String(item.id);
                    if (!changeMap.has(key)) return item;
                    return { ...item, activeForOrder: changeMap.get(key) };
                }),
            }));

            return { ok: true };
        } catch (error) {
            console.error('Failed to batch update menu visibility:', error);
            return {
                ok: false,
                error: 'Не вдалося зберегти зміни. Перевірте з’єднання та спробуйте ще раз.',
            };
        }
    },
```

- [ ] **Step 4: Verify unit tests and web build**

Run: `node --test tests/menuAvailability.test.mjs; npm run build:web`
Expected: All unit tests PASS and `npm run build:web` finishes with exit code 0.

- [ ] **Step 5: Commit**

```powershell
git add state/index.js
git commit -m "feat: filter room menu counts by availability and add batch menu visibility update"
```

---

### Task 3: Guest Menu Filtering & Card Cleanup (`app/guest.jsx`, `Components/GuestMenuCard.jsx`)

**Files:**
- Modify: `app/guest.jsx:15-175`, `app/guest.jsx:235-250`, `app/guest.jsx:430-605`
- Modify: `Components/GuestMenuCard.jsx`

**Interfaces:**
- Consumes: `isDrinkVisibleToGuest` from `utils/menuAvailability.js`, `isStorageLoaded` from `useBarStore()`
- Produces: Guest menu screen showing only drinks where `isDrinkVisibleToGuest(drink, info) === true`, without empty-state flicker and without the "Лише в наявності" chip.

- [ ] **Step 1: Update `app/guest.jsx` state, filtering, chips, and empty state**

1. Import `isDrinkVisibleToGuest` from `../utils/menuAvailability`:
```javascript
import { isDrinkVisibleToGuest } from '../utils/menuAvailability';
```

2. Remove `const [onlyAvailable, setOnlyAvailable] = useState(false);`.

3. Destructure `isStorageLoaded` from `useBarStore()`:
```javascript
    const {
        menu,
        storage,
        guestOrders,
        guestOrdersError,
        guestOrdersMode,
        barmanEmail,
        guestUsername,
        isMenuLoaded,
        isStorageLoaded,
        isGuestOrdersLoaded,
        subscribeToMenu,
        subscribeToStorage,
        subscribeToGuestOrders,
        cancelGuestOrder,
    } = useBarStore();
```

4. Replace `enrichedMenu`, `popularIngredients`, and `filteredMenu`:
```javascript
    const availableMenu = useMemo(
        () =>
            menu
                .map((drink) => ({
                    drink,
                    info: calculateDrinkInfo(drink, storage),
                }))
                .filter(({ drink, info }) =>
                    isDrinkVisibleToGuest(drink, info)
                ),
        [menu, storage]
    );

    const popularIngredients = useMemo(() => {
        const counts = new Map();
        availableMenu.forEach(({ drink }) => {
            (drink.ingredients || []).forEach((ing) => {
                if (!ing.isRequired) return;
                const clean = (ing.name || '').trim();
                if (!clean) return;
                const key = clean.toLowerCase();
                const entry = counts.get(key) || { label: clean, count: 0 };
                entry.count += 1;
                counts.set(key, entry);
            });
        });

        return Array.from(counts.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 4)
            .map((e) => e.label);
    }, [availableMenu]);

    const filteredMenu = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const ingFilter = selectedIngredient.toLowerCase();

        return availableMenu.filter(({ drink }) => {
            if (ingFilter) {
                const hasIng = (drink.ingredients || []).some(
                    (i) => (i.name || '').trim().toLowerCase() === ingFilter
                );
                if (!hasIng) return false;
            }

            if (q) {
                const nameMatch = (drink.name || '').toLowerCase().includes(q);
                const ingMatch = (drink.ingredients || []).some((i) =>
                    (i.name || '').toLowerCase().includes(q)
                );
                if (!nameMatch && !ingMatch) return false;
            }

            return true;
        });
    }, [availableMenu, searchQuery, selectedIngredient]);
```

5. Update `hasFilters`:
```javascript
    const hasFilters = !!(searchQuery.trim() || selectedIngredient);
```

6. Update loading condition in JSX (`app/guest.jsx`):
Change `} : !isMenuLoaded ? (` to:
```javascript
                    ) : !isMenuLoaded || !isStorageLoaded ? (
```

7. Update desktop subtitle & "Усі" chip to use `availableMenu.length` instead of `menu.length`, and remove the "Лише в наявності" `Pressable` chip:
```jsx
                                        <Text style={styles.pageSubtitle}>
                                            {filteredMenu.length} із{' '}
                                            {availableMenu.length} напоїв
                                        </Text>
```
and in the chips row:
```jsx
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.chip,
                                        isAllActive && styles.chipActive,
                                        pressed && { opacity: 0.85 },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityState={{
                                        selected: isAllActive,
                                    }}
                                    onPress={() => {
                                        setSearchQuery('');
                                        setSelectedIngredient('');
                                    }}>
                                    <Text
                                        style={[
                                            styles.chipText,
                                            isAllActive &&
                                                styles.chipTextActive,
                                        ]}>
                                        Усі ({availableMenu.length})
                                    </Text>
                                </Pressable>
```

8. Update the empty state block when `filteredMenu.length === 0`:
```jsx
                            {filteredMenu.length === 0 ? (
                                <View style={styles.emptyBox}>
                                    <View style={styles.emptyIconWrap}>
                                        <Ionicons
                                            name={
                                                availableMenu.length === 0
                                                    ? 'wine-outline'
                                                    : 'search-outline'
                                            }
                                            size={30}
                                            color={T.textMuted}
                                        />
                                    </View>
                                    <Text style={styles.emptyTitle}>
                                        {menu.length === 0
                                            ? 'Меню поки порожнє'
                                            : availableMenu.length === 0
                                              ? 'Зараз немає доступних напоїв'
                                              : 'Нічого не знайдено'}
                                    </Text>
                                    <Text style={styles.emptySubtitle}>
                                        {menu.length === 0
                                            ? 'Бармен ще не додав доступних напоїв до цієї кімнати.'
                                            : availableMenu.length === 0
                                              ? 'Бармен оновлює запаси інгредієнтів. Зазирніть трохи згодом.'
                                              : 'Спробуйте змінити пошуковий запит або скинути фільтри.'}
                                    </Text>
                                    {hasFilters && availableMenu.length > 0 && (
                                        <Pressable
                                            style={({ pressed }) => [
                                                styles.resetBtn,
                                                pressed && { opacity: 0.88 },
                                            ]}
                                            accessibilityRole="button"
                                            onPress={() => {
                                                setSearchQuery('');
                                                setSelectedIngredient('');
                                            }}>
                                            <Text style={styles.resetBtnText}>
                                                Скинути фільтри
                                            </Text>
                                        </Pressable>
                                    )}
                                </View>
                            ) : ...
```

- [ ] **Step 2: Clean up catalog-level unavailable UI in `Components/GuestMenuCard.jsx`**

Remove unavailable dimming (`cardUnavailable`), compact `"Немає"` tag, and image overlay `"Бракує інгредієнтів"` badge from `Components/GuestMenuCard.jsx` since the guest catalog now exclusively renders available drinks:

```jsx
const GuestMenuCard = ({ drink, drinkInfo, compact = false, onPress }) => {
    const { volume, priceText, isFree } = drinkInfo;
    const ingredientsPreview = useMemo(
        () => getIngredientPreview(drink),
        [drink]
    );

    const a11yLabel = [
        drink.name,
        ingredientsPreview,
        volume > 0 ? `${volume} мл` : null,
        priceText,
    ]
        .filter(Boolean)
        .join(', ');

    if (compact) {
        return (
            <Pressable
                style={({ pressed }) => [
                    styles.compactCard,
                    pressed && styles.cardPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={a11yLabel}
                onPress={onPress}>
                <View style={styles.compactThumbWrap}>
                    {drink.image ? (
                        <Image
                            style={styles.image}
                            source={drink.image}
                            accessibilityLabel={drink.name}
                            contentFit="cover"
                            transition={250}
                        />
                    ) : (
                        <View style={[styles.image, styles.noImage]}>
                            <Ionicons
                                name="wine-outline"
                                size={26}
                                color={T.textMuted}
                            />
                        </View>
                    )}
                </View>

                <View style={styles.compactBody}>
                    <View style={styles.compactTop}>
                        <Text style={styles.compactName} numberOfLines={1}>
                            {drink.name}
                        </Text>
                    </View>

                    {!!ingredientsPreview && (
                        <Text style={styles.ingredientsText} numberOfLines={1}>
                            {ingredientsPreview}
                        </Text>
                    )}

                    <View style={styles.compactMeta}>
                        <Text style={styles.volume}>
                            {volume > 0 ? `${volume} мл` : '—'}
                        </Text>
                        <Text
                            style={[
                                styles.price,
                                isFree && styles.priceFree,
                            ]}>
                            {priceText}
                        </Text>
                    </View>
                </View>
            </Pressable>
        );
    }

    return (
        <Pressable
            style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={a11yLabel}
            onPress={onPress}>
            <View style={styles.imageWrapper}>
                {drink.image ? (
                    <Image
                        style={styles.image}
                        source={drink.image}
                        accessibilityLabel={drink.name}
                        contentFit="cover"
                        transition={300}
                    />
                ) : (
                    <View style={[styles.image, styles.noImage]}>
                        <Ionicons
                            name="wine-outline"
                            size={34}
                            color={T.textMuted}
                        />
                        <Text style={styles.noImageText}>Без фото</Text>
                    </View>
                )}
            </View>

            <View style={styles.body}>
                <View style={styles.textGroup}>
                    <Text style={styles.name} numberOfLines={2}>
                        {drink.name}
                    </Text>
                    {!!ingredientsPreview && (
                        <Text style={styles.ingredientsText} numberOfLines={2}>
                            {ingredientsPreview}
                        </Text>
                    )}
                </View>

                <View style={styles.metaRow}>
                    <Text style={styles.volume}>
                        {volume > 0 ? `${volume} мл` : '—'}
                    </Text>
                    <Text
                        style={[
                            styles.price,
                            isFree && styles.priceFree,
                        ]}>
                        {priceText}
                    </Text>
                </View>
            </View>
        </Pressable>
    );
};
```
Also remove unused styles (`cardUnavailable`, `compactMissingTag`, `compactMissingText`, `badge`, `badgeMissing`, `badgeDot`, `badgeText`, `priceUnavailable`) from `Components/GuestMenuCard.jsx`.

- [ ] **Step 3: Verify web build**

Run: `npm run build:web`
Expected: Build completes with exit code 0 and no bundling errors.

- [ ] **Step 4: Commit**

```powershell
git add app/guest.jsx Components/GuestMenuCard.jsx
git commit -m "feat: hide unavailable drinks from guest menu catalog"
```

---

### Task 4: Bartender Menu Cards, Statuses, Filters & Sorting (`Components/MenuItem.jsx`, `app/(barman-tabs)/menu.jsx`)

**Files:**
- Modify: `Components/MenuItem.jsx`
- Modify: `app/(barman-tabs)/menu.jsx`

**Interfaces:**
- Consumes: `BARMAN_DRINK_STATES`, `formatMissingIngredients`, `enrichMenuWithAvailability`, `sortBarmanMenu`, `buildMenuComposePlan` from `utils/menuAvailability.js`; `isStorageLoaded` from `useBarStore()`
- Produces:
  - `MenuItem` accepting `{ menuItemObj, drinkInfo, barmanState, onMenuItemDialog }`
  - Updated bartender `Menu` screen with live stats, filter chips (`all`, `visible`, `available`, `missing`), sorted grid, and `"Скласти зі сховища"` header button wired to `composeModalVisible` state (ready for Task 5 dialog).

- [ ] **Step 1: Update `Components/MenuItem.jsx` to render all 4 bartender states**

Replace `Components/MenuItem.jsx` with:

```jsx
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import useBarStore from '../state';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import {
    BARMAN_DRINK_STATES,
    formatMissingIngredients,
} from '../utils/menuAvailability';

const MenuItem = ({
    menuItemObj,
    drinkInfo,
    barmanState,
    onMenuItemDialog,
}) => {
    const isActiveForOrder = menuItemObj.activeForOrder !== false;
    const { updateMenuItem } = useBarStore();
    const ingCount = Array.isArray(menuItemObj.ingredients)
        ? menuItemObj.ingredients.length
        : 0;

    const isAvailable = drinkInfo ? drinkInfo.isAvailable : true;
    const isFree = Boolean(drinkInfo?.isFree);
    const priceText =
        drinkInfo && (drinkInfo.isFree || drinkInfo.maxPrice > 0)
            ? drinkInfo.priceText
            : '';
    const missingText = !isAvailable
        ? formatMissingIngredients(drinkInfo?.missingIngredients)
        : '';

    const isMissingActive =
        barmanState === BARMAN_DRINK_STATES.MISSING_ACTIVE;
    const isHiddenReady = barmanState === BARMAN_DRINK_STATES.HIDDEN_READY;
    const isHiddenMissing =
        barmanState === BARMAN_DRINK_STATES.HIDDEN_MISSING;

    const switchLabel = isMissingActive
        ? 'Немає інгр.'
        : isActiveForOrder
          ? 'У меню'
          : 'Сховано';

    const switchLabelColor = isMissingActive
        ? T.status.cancelled.text
        : isActiveForOrder
          ? T.status.ready.text
          : T.textMuted;

    const handleValueChange = (value) => {
        updateMenuItem(menuItemObj.id, {
            ...menuItemObj,
            activeForOrder: value,
        });
    };

    return (
        <View
            style={[
                styles.card,
                isMissingActive && styles.cardMissingActive,
                isHiddenReady && styles.cardHiddenReady,
                isHiddenMissing && styles.cardHiddenMissing,
            ]}>
            <Pressable
                style={({ pressed }) => [
                    styles.pressableContent,
                    pressed && { opacity: 0.85 },
                ]}
                onPress={() => onMenuItemDialog(menuItemObj.id)}>
                {menuItemObj.image ? (
                    <Image
                        style={styles.thumb}
                        source={menuItemObj.image}
                        contentFit="cover"
                        transition={300}
                    />
                ) : (
                    <View style={[styles.thumb, styles.thumbPlaceholder]}>
                        <Ionicons
                            name="wine-outline"
                            size={24}
                            color={T.textMuted}
                        />
                    </View>
                )}

                <View style={styles.info}>
                    <Text style={styles.name} numberOfLines={2}>
                        {menuItemObj.name}
                    </Text>

                    {!!missingText && (
                        <View style={styles.missingRow}>
                            {isMissingActive && (
                                <Ionicons
                                    name="alert-circle-outline"
                                    size={13}
                                    color={T.status.cancelled.text}
                                />
                            )}
                            <Text
                                style={[
                                    styles.missingText,
                                    isMissingActive &&
                                        styles.missingTextAlert,
                                ]}
                                numberOfLines={1}>
                                Бракує: {missingText}
                            </Text>
                        </View>
                    )}

                    <View style={styles.metaRow}>
                        <Text style={styles.metaText}>{ingCount} інгр.</Text>
                        {!!priceText && (
                            <Text
                                style={[
                                    styles.priceText,
                                    isFree && styles.priceFree,
                                ]}>
                                {priceText}
                            </Text>
                        )}
                    </View>
                </View>
            </Pressable>

            <View style={styles.switchCol}>
                <Switch
                    value={isActiveForOrder}
                    onValueChange={handleValueChange}
                    trackColor={{
                        false: T.surfaceElevated,
                        true: isMissingActive
                            ? 'rgba(217, 114, 92, 0.35)'
                            : 'rgba(255, 237, 210, 0.35)',
                    }}
                    thumbColor={
                        isMissingActive
                            ? T.status.cancelled.text
                            : isActiveForOrder
                              ? T.accent
                              : T.textMuted
                    }
                    activeThumbColor={
                        isMissingActive ? T.status.cancelled.text : T.accent
                    }
                />
                <Text
                    style={[styles.switchLabel, { color: switchLabelColor }]}
                    numberOfLines={1}>
                    {switchLabel}
                </Text>
            </View>
        </View>
    );
};

export default MenuItem;

const styles = StyleSheet.create({
    card: {
        width: '100%',
        minHeight: 96,
        backgroundColor: T.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.border,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 12,
        gap: 12,
    },
    cardMissingActive: {
        borderColor: T.status.cancelled.border,
    },
    cardHiddenReady: {
        opacity: 0.72,
    },
    cardHiddenMissing: {
        opacity: 0.6,
    },
    pressableContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minWidth: 0,
    },
    thumb: {
        width: 64,
        height: 64,
        borderRadius: 10,
    },
    thumbPlaceholder: {
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    info: {
        flex: 1,
        gap: 5,
        minWidth: 0,
    },
    name: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        lineHeight: 20,
    },
    missingRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        minWidth: 0,
    },
    missingText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    missingTextAlert: {
        color: T.status.cancelled.text,
        fontWeight: '600',
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    metaText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    priceText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    priceFree: {
        color: T.status.ready.text,
    },
    switchCol: {
        alignItems: 'center',
        gap: 4,
        minWidth: 68,
    },
    switchLabel: {
        fontFamily: T.fontSans,
        fontSize: 11,
        fontWeight: '600',
        textAlign: 'center',
    },
});
```

- [ ] **Step 2: Update `app/(barman-tabs)/menu.jsx` with filters, sorting, stats, and composer button**

Update `app/(barman-tabs)/menu.jsx`:

```jsx
import { useMemo, useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    View,
    Text,
    TextInput,
    Pressable,
    ActivityIndicator,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MenuItemDialog from '../../Components/MenuItemDialog';
import MenuItem from '../../Components/MenuItem';
import useBarStore from '../../state';
import useResponsive from '../../hooks/useResponsive';
import { BARMAN_THEME as T } from '../../constants/barmanTheme';
import {
    BARMAN_DRINK_STATES,
    buildMenuComposePlan,
    enrichMenuWithAvailability,
    sortBarmanMenu,
} from '../../utils/menuAvailability';

const Menu = () => {
    const { isDesktop, columns } = useResponsive();
    const [addModalVisible, setAddModalVisible] = useState(false);
    const [updateModalVisible, setUpdateModalVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [availabilityFilter, setAvailabilityFilter] = useState('all'); // 'all' | 'visible' | 'available' | 'missing'
    const {
        menu,
        storage,
        addMenuItem,
        updateMenuItem,
        removeMenuItem,
        isMenuLoaded,
        isStorageLoaded,
    } = useBarStore();
    const [currentItemId, setCurrentItemId] = useState('');

    const openMenuItemDialog = (menuItemId) => {
        setCurrentItemId(menuItemId);
        setUpdateModalVisible(true);
    };

    const enrichedMenu = useMemo(
        () => sortBarmanMenu(enrichMenuWithAvailability(menu, storage)),
        [menu, storage]
    );

    const composePlan = useMemo(
        () => buildMenuComposePlan(menu, storage),
        [menu, storage]
    );

    const missingCount = composePlan.totalCount - composePlan.availableCount;

    const filterTabs = useMemo(
        () => [
            { key: 'all', label: `Усі (${composePlan.totalCount})` },
            {
                key: 'visible',
                label: `Бачать гості (${composePlan.visibleCount})`,
            },
            {
                key: 'available',
                label: `Можна приготувати (${composePlan.availableCount})`,
            },
            { key: 'missing', label: `Бракує інгр. (${missingCount})` },
        ],
        [
            composePlan.totalCount,
            composePlan.visibleCount,
            composePlan.availableCount,
            missingCount,
        ]
    );

    const filteredMenu = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return enrichedMenu.filter(({ drink, info, barmanState }) => {
            if (
                availabilityFilter === 'visible' &&
                barmanState !== BARMAN_DRINK_STATES.VISIBLE
            ) {
                return false;
            }
            if (availabilityFilter === 'available' && !info.isAvailable) {
                return false;
            }
            if (availabilityFilter === 'missing' && info.isAvailable) {
                return false;
            }
            if (q) {
                const nameMatch = (drink.name || '').toLowerCase().includes(q);
                const ingMatch = (drink.ingredients || []).some((ing) =>
                    (ing.name || '').toLowerCase().includes(q)
                );
                if (!nameMatch && !ingMatch) return false;
            }
            return true;
        });
    }, [enrichedMenu, searchQuery, availabilityFilter]);

    const hasActiveFilters =
        availabilityFilter !== 'all' || searchQuery.trim().length > 0;
    const isLoaded = isMenuLoaded && isStorageLoaded;

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    !isDesktop && styles.scrollContentMobile,
                ]}>
                <View style={styles.container}>
                    <View style={styles.headerRow}>
                        <View>
                            <Text style={styles.pageTitle}>Меню</Text>
                            <Text style={styles.pageSubtitle}>
                                {isLoaded
                                    ? `${composePlan.visibleCount} бачать гості · ${composePlan.availableCount} доступних із ${composePlan.totalCount}`
                                    : 'Завантаження...'}
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.headerControls,
                                !isDesktop && styles.headerControlsMobile,
                            ]}>
                            <View
                                style={[
                                    styles.searchBox,
                                    !isDesktop && styles.searchBoxMobile,
                                ]}>
                                <Ionicons
                                    name="search"
                                    size={16}
                                    color={T.textMuted}
                                />
                                <TextInput
                                    style={styles.searchInput}
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    placeholder="Пошук напою..."
                                    placeholderTextColor={T.textMuted}
                                />
                                {searchQuery.length > 0 && (
                                    <Pressable
                                        onPress={() => setSearchQuery('')}>
                                        <Ionicons
                                            name="close-circle"
                                            size={16}
                                            color={T.textMuted}
                                        />
                                    </Pressable>
                                )}
                            </View>

                            <Pressable
                                style={({ pressed }) => [
                                    styles.primaryBtn,
                                    pressed && { opacity: 0.88 },
                                ]}
                                onPress={() => setAddModalVisible(true)}>
                                <Ionicons
                                    name="add"
                                    size={18}
                                    color={T.accentText}
                                />
                                <Text style={styles.primaryBtnText}>
                                    {isDesktop ? 'Додати напій' : 'Додати'}
                                </Text>
                            </Pressable>
                        </View>
                    </View>

                    {isLoaded && menu.length > 0 && (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipsRow}>
                            {filterTabs.map((tab) => {
                                const active = availabilityFilter === tab.key;
                                return (
                                    <Pressable
                                        key={tab.key}
                                        style={({ pressed }) => [
                                            styles.chip,
                                            active && styles.chipActive,
                                            pressed && { opacity: 0.85 },
                                        ]}
                                        accessibilityRole="button"
                                        accessibilityState={{
                                            selected: active,
                                        }}
                                        onPress={() =>
                                            setAvailabilityFilter(tab.key)
                                        }>
                                        <Text
                                            style={[
                                                styles.chipText,
                                                active && styles.chipTextActive,
                                            ]}>
                                            {tab.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    )}

                    {!isLoaded ? (
                        <ActivityIndicator
                            size="large"
                            color={T.accent}
                            style={{ marginTop: 64 }}
                        />
                    ) : filteredMenu.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <Ionicons
                                name="wine-outline"
                                size={36}
                                color={T.textMuted}
                            />
                            <Text style={styles.emptyTitle}>
                                {menu.length === 0
                                    ? 'Меню ще порожнє'
                                    : 'Нічого не знайдено'}
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                {menu.length === 0
                                    ? 'Додайте перший коктейль, щоб гості могли робити замовлення.'
                                    : 'Спробуйте інший фільтр або пошуковий запит.'}
                            </Text>
                            {hasActiveFilters && menu.length > 0 && (
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.resetBtn,
                                        pressed && { opacity: 0.88 },
                                    ]}
                                    onPress={() => {
                                        setSearchQuery('');
                                        setAvailabilityFilter('all');
                                    }}>
                                    <Text style={styles.resetBtnText}>
                                        Скинути фільтри
                                    </Text>
                                </Pressable>
                            )}
                        </View>
                    ) : (
                        <View style={styles.grid}>
                            {filteredMenu.map(
                                ({ drink, info, barmanState }, key) => (
                                    <View
                                        key={drink.id ?? key}
                                        style={[
                                            styles.gridItem,
                                            { width: `${100 / columns}%` },
                                        ]}>
                                        <MenuItem
                                            menuItemObj={drink}
                                            drinkInfo={info}
                                            barmanState={barmanState}
                                            onMenuItemDialog={
                                                openMenuItemDialog
                                            }
                                        />
                                    </View>
                                )
                            )}
                        </View>
                    )}
                </View>
            </ScrollView>

            {addModalVisible && (
                <MenuItemDialog
                    isVisible={addModalVisible}
                    setIsVisible={setAddModalVisible}
                    onAddMenuItem={addMenuItem}
                />
            )}

            {updateModalVisible && (
                <MenuItemDialog
                    isVisible={updateModalVisible}
                    setIsVisible={setUpdateModalVisible}
                    isNew={false}
                    menuItem={menu.find(
                        (menuItem) => menuItem.id === currentItemId
                    )}
                    onUpdateMenuItem={updateMenuItem}
                    onRemoveMenuItem={removeMenuItem}
                />
            )}
        </View>
    );
};
```

Add the chip and reset button styles to `app/(barman-tabs)/menu.jsx`:

```javascript
    chipsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 2,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 36,
        paddingHorizontal: 13,
        paddingVertical: 7,
        borderRadius: 999,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
    },
    chipActive: {
        backgroundColor: T.accent,
        borderColor: T.accent,
    },
    chipText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
        fontVariant: ['tabular-nums'],
    },
    chipTextActive: {
        color: T.accentText,
    },
    resetBtn: {
        marginTop: 6,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: T.accent,
    },
    resetBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
```

- [ ] **Step 3: Verify unit tests and web build**

Run: `node --test tests/menuAvailability.test.mjs; npm run build:web`
Expected: Unit tests PASS and web build exits 0.

- [ ] **Step 4: Commit**

```powershell
git add Components/MenuItem.jsx "app/(barman-tabs)/menu.jsx"
git commit -m "feat: add ingredient status badges, filters, and sorting to barman menu"
```

---

### Task 5: Menu Composer Dialog (`Components/ComposeMenuDialog.jsx`) & Barman Menu Wiring

**Files:**
- Create: `Components/ComposeMenuDialog.jsx`
- Modify: `app/(barman-tabs)/menu.jsx`

**Interfaces:**
- Consumes:
  - `buildMenuComposePlan`, `formatMissingIngredients` from `utils/menuAvailability.js`
  - `batchUpdateMenuVisibility(changes)` from `useBarStore()`
- Produces:
  - `ComposeMenuDialog` accepting `{ isVisible, setIsVisible, menu, storage, onApplyChanges }`
  - Header button `"Скласти зі сховища"` / `"Зі сховища"` with change-count badge in `app/(barman-tabs)/menu.jsx`

- [ ] **Step 1: Create `Components/ComposeMenuDialog.jsx`**

Create `Components/ComposeMenuDialog.jsx`:

```jsx
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { Dialog } from '@rneui/base';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import useResponsive from '../hooks/useResponsive';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import {
    buildMenuComposePlan,
    formatMissingIngredients,
} from '../utils/menuAvailability';

const ComposeRow = ({ drink, subtitle, subtitleAlert = false, checked, onToggle }) => (
    <Pressable
        style={({ pressed }) => [
            styles.row,
            checked && styles.rowSelected,
            pressed && { opacity: 0.85 },
        ]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        onPress={onToggle}>
        {drink.image ? (
            <Image
                style={styles.thumb}
                source={drink.image}
                contentFit="cover"
                transition={200}
            />
        ) : (
            <View style={[styles.thumb, styles.thumbPlaceholder]}>
                <Ionicons name="wine-outline" size={18} color={T.textMuted} />
            </View>
        )}

        <View style={styles.rowBody}>
            <Text style={styles.rowName} numberOfLines={1}>
                {drink.name}
            </Text>
            {!!subtitle && (
                <Text
                    style={[
                        styles.rowSubtitle,
                        subtitleAlert && styles.rowSubtitleAlert,
                    ]}
                    numberOfLines={1}>
                    {subtitle}
                </Text>
            )}
        </View>

        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
            {checked && (
                <Ionicons name="checkmark" size={15} color={T.accentText} />
            )}
        </View>
    </Pressable>
);

const ComposeMenuDialog = ({
    isVisible,
    setIsVisible,
    menu,
    storage,
    onApplyChanges,
}) => {
    const { width, height } = useResponsive();
    const isCompact = width < 600;

    const [snapshotPlan, setSnapshotPlan] = useState(() =>
        buildMenuComposePlan(menu, storage)
    );
    const [selectedEnableIds, setSelectedEnableIds] = useState(
        () => new Set(snapshotPlan.toEnable.map((x) => String(x.drink.id)))
    );
    const [selectedDisableIds, setSelectedDisableIds] = useState(
        () => new Set(snapshotPlan.toDisable.map((x) => String(x.drink.id)))
    );
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');

    useEffect(() => {
        if (!isVisible) return;
        const plan = buildMenuComposePlan(menu, storage);
        setSnapshotPlan(plan);
        setSelectedEnableIds(
            new Set(plan.toEnable.map((x) => String(x.drink.id)))
        );
        setSelectedDisableIds(
            new Set(plan.toDisable.map((x) => String(x.drink.id)))
        );
        setIsSubmitting(false);
        setSubmitError('');
    }, [isVisible]);

    const plan = snapshotPlan;

    const toggleEnableId = (id) => {
        const key = String(id);
        setSelectedEnableIds((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
        if (submitError) setSubmitError('');
    };

    const toggleDisableId = (id) => {
        const key = String(id);
        setSelectedDisableIds((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
        if (submitError) setSubmitError('');
    };

    const allEnableSelected =
        plan.toEnable.length > 0 &&
        selectedEnableIds.size === plan.toEnable.length;
    const allDisableSelected =
        plan.toDisable.length > 0 &&
        selectedDisableIds.size === plan.toDisable.length;

    const handleToggleAllEnable = () => {
        if (allEnableSelected) {
            setSelectedEnableIds(new Set());
        } else {
            setSelectedEnableIds(
                new Set(plan.toEnable.map((x) => String(x.drink.id)))
            );
        }
        if (submitError) setSubmitError('');
    };

    const handleToggleAllDisable = () => {
        if (allDisableSelected) {
            setSelectedDisableIds(new Set());
        } else {
            setSelectedDisableIds(
                new Set(plan.toDisable.map((x) => String(x.drink.id)))
            );
        }
        if (submitError) setSubmitError('');
    };

    const enableCount = selectedEnableIds.size;
    const disableCount = selectedDisableIds.size;
    const totalSelected = enableCount + disableCount;
    const hasSuggestions =
        plan.toEnable.length > 0 || plan.toDisable.length > 0;
    const resultingVisibleCount = plan.visibleCount + enableCount;

    const summaryParts = [];
    if (enableCount > 0) summaryParts.push(`↑${enableCount}`);
    if (disableCount > 0) summaryParts.push(`↓${disableCount}`);
    const applyLabel =
        summaryParts.length > 0
            ? `Застосувати (${summaryParts.join(' / ')})`
            : 'Застосувати';

    const handleClose = () => {
        if (isSubmitting) return;
        setIsVisible(false);
    };

    const handleApply = async () => {
        if (totalSelected === 0 || isSubmitting) return;
        setIsSubmitting(true);
        setSubmitError('');

        const changes = [
            ...Array.from(selectedEnableIds).map((id) => ({
                id,
                activeForOrder: true,
            })),
            ...Array.from(selectedDisableIds).map((id) => ({
                id,
                activeForOrder: false,
            })),
        ];

        const result = await onApplyChanges(changes);
        setIsSubmitting(false);

        if (result?.ok) {
            setIsVisible(false);
        } else {
            setSubmitError(
                result?.error ||
                    'Не вдалося зберегти зміни. Перевірте з’єднання та спробуйте ще раз.'
            );
        }
    };

    return (
        <Dialog
            isVisible={isVisible}
            overlayStyle={[
                styles.dialogWindow,
                isCompact && styles.dialogWindowCompact,
                { maxHeight: Math.round(height * 0.88) },
            ]}
            onBackdropPress={handleClose}
            animationType="fade">
            <View style={styles.header}>
                <View style={styles.headerTextWrap}>
                    <Text style={styles.dialogTitle}>Скласти зі сховища</Text>
                    <Text style={styles.dialogSubtitle}>
                        Оберіть позиції, які потрібно увімкнути або прибрати з
                        меню
                    </Text>
                </View>
                <Pressable
                    style={styles.closeBtn}
                    onPress={handleClose}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                    accessibilityLabel="Закрити">
                    <Ionicons name="close" size={20} color={T.textSecondary} />
                </Pressable>
            </View>

            {!hasSuggestions ? (
                <View style={styles.syncedBox}>
                    <View style={styles.syncedIconWrap}>
                        <Ionicons
                            name="checkmark-circle-outline"
                            size={34}
                            color={T.status.ready.text}
                        />
                    </View>
                    <Text style={styles.syncedTitle}>
                        Меню вже відповідає сховищу
                    </Text>
                    <Text style={styles.syncedDesc}>
                        Зараз гості бачать {plan.visibleCount} напоїв із{' '}
                        {plan.totalCount}. Усі доступні позиції вже увімкнені, а
                        недоступні вимкнені.
                    </Text>
                    <Pressable
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            styles.syncedCloseBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleClose}>
                        <Text style={styles.primaryBtnText}>Закрити</Text>
                    </Pressable>
                </View>
            ) : (
                <>
                    <ScrollView
                        style={[
                            styles.listScroll,
                            { maxHeight: Math.round(height * 0.5) },
                        ]}
                        contentContainerStyle={styles.listContent}
                        nestedScrollEnabled>
                        {plan.toEnable.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        Додати в меню ({plan.toEnable.length})
                                    </Text>
                                    <Pressable
                                        onPress={handleToggleAllEnable}
                                        disabled={isSubmitting}>
                                        <Text style={styles.toggleAllText}>
                                            {allEnableSelected
                                                ? 'Зняти всі'
                                                : 'Обрати всі'}
                                        </Text>
                                    </Pressable>
                                </View>

                                {plan.toEnable.map(({ drink, info }) => {
                                    const key = String(drink.id);
                                    const priceHint =
                                        info.isFree || info.maxPrice > 0
                                            ? info.priceText
                                            : 'Інгредієнти в наявності';
                                    return (
                                        <ComposeRow
                                            key={key}
                                            drink={drink}
                                            subtitle={priceHint}
                                            checked={selectedEnableIds.has(key)}
                                            onToggle={() => toggleEnableId(key)}
                                        />
                                    );
                                })}
                            </View>
                        )}

                        {plan.toDisable.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        Прибрати з меню — бракує інгр. (
                                        {plan.toDisable.length})
                                    </Text>
                                    <Pressable
                                        onPress={handleToggleAllDisable}
                                        disabled={isSubmitting}>
                                        <Text style={styles.toggleAllText}>
                                            {allDisableSelected
                                                ? 'Зняти всі'
                                                : 'Обрати всі'}
                                        </Text>
                                    </Pressable>
                                </View>

                                {plan.toDisable.map(({ drink, info }) => {
                                    const key = String(drink.id);
                                    const missing = formatMissingIngredients(
                                        info.missingIngredients
                                    );
                                    return (
                                        <ComposeRow
                                            key={key}
                                            drink={drink}
                                            subtitle={
                                                missing
                                                    ? `Бракує: ${missing}`
                                                    : 'Бракує інгредієнтів'
                                            }
                                            subtitleAlert
                                            checked={selectedDisableIds.has(
                                                key
                                            )}
                                            onToggle={() =>
                                                toggleDisableId(key)
                                            }
                                        />
                                    );
                                })}
                            </View>
                        )}
                    </ScrollView>

                    {!!submitError && (
                        <View style={styles.errorBanner}>
                            <Ionicons
                                name="alert-circle-outline"
                                size={16}
                                color={T.status.cancelled.text}
                            />
                            <Text style={styles.errorBannerText}>
                                {submitError}
                            </Text>
                        </View>
                    )}

                    <View style={styles.footerSummary}>
                        <Ionicons
                            name="eye-outline"
                            size={15}
                            color={T.status.ready.text}
                        />
                        <Text style={styles.footerSummaryText}>
                            Після застосування гості бачитимуть:{' '}
                            <Text style={styles.footerSummaryCount}>
                                {resultingVisibleCount}
                            </Text>{' '}
                            напоїв
                        </Text>
                    </View>

                    <View style={styles.actionsRow}>
                        <Pressable
                            style={({ pressed }) => [
                                styles.secondaryBtn,
                                isSubmitting && styles.btnDisabled,
                                pressed && !isSubmitting && { opacity: 0.85 },
                            ]}
                            disabled={isSubmitting}
                            onPress={handleClose}>
                            <Text style={styles.secondaryBtnText}>
                                Скасувати
                            </Text>
                        </Pressable>

                        <Pressable
                            style={({ pressed }) => [
                                styles.primaryBtn,
                                (totalSelected === 0 || isSubmitting) &&
                                    styles.btnDisabled,
                                pressed &&
                                    totalSelected > 0 &&
                                    !isSubmitting && { opacity: 0.88 },
                            ]}
                            disabled={totalSelected === 0 || isSubmitting}
                            onPress={handleApply}>
                            {isSubmitting ? (
                                <ActivityIndicator
                                    size="small"
                                    color={T.accentText}
                                />
                            ) : (
                                <Text style={styles.primaryBtnText}>
                                    {applyLabel}
                                </Text>
                            )}
                        </Pressable>
                    </View>
                </>
            )}
        </Dialog>
    );
};

export default ComposeMenuDialog;

const styles = StyleSheet.create({
    dialogWindow: {
        width: '94%',
        maxWidth: 560,
        borderRadius: 16,
        padding: 20,
        gap: 14,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    dialogWindowCompact: {
        padding: 15,
        gap: 12,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
    },
    headerTextWrap: {
        flex: 1,
        gap: 3,
    },
    dialogTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 20,
        color: T.textPrimary,
    },
    dialogSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        lineHeight: 18,
    },
    closeBtn: {
        padding: 4,
    },
    listScroll: {
        width: '100%',
    },
    listContent: {
        gap: 16,
        paddingBottom: 4,
    },
    section: {
        gap: 8,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    sectionTitle: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '700',
        color: T.textSecondary,
    },
    toggleAllText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '700',
        color: T.accent,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 9,
        borderRadius: 11,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
    },
    rowSelected: {
        borderColor: T.borderStrong,
        backgroundColor: T.surfaceElevated,
    },
    thumb: {
        width: 40,
        height: 40,
        borderRadius: 8,
    },
    thumbPlaceholder: {
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rowBody: {
        flex: 1,
        minWidth: 0,
        gap: 2,
    },
    rowName: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.textPrimary,
    },
    rowSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    rowSubtitleAlert: {
        color: T.status.cancelled.text,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: T.borderStrong,
        backgroundColor: T.bg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxChecked: {
        backgroundColor: T.accent,
        borderColor: T.accent,
    },
    syncedBox: {
        alignItems: 'center',
        paddingVertical: 20,
        gap: 10,
    },
    syncedIconWrap: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: T.status.ready.bg,
        borderWidth: 1,
        borderColor: T.status.ready.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    syncedTitle: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        textAlign: 'center',
    },
    syncedDesc: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        textAlign: 'center',
        lineHeight: 19,
        maxWidth: 360,
    },
    syncedCloseBtn: {
        flex: 0,
        marginTop: 6,
        paddingHorizontal: 28,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.status.cancelled.bg,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    errorBannerText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.status.cancelled.text,
        lineHeight: 17,
    },
    footerSummary: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
    },
    footerSummaryText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textSecondary,
    },
    footerSummaryCount: {
        fontWeight: '700',
        color: T.status.ready.text,
        fontVariant: ['tabular-nums'],
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 10,
        width: '100%',
    },
    secondaryBtn: {
        flex: 1,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingVertical: 11,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    secondaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    primaryBtn: {
        flex: 1.4,
        backgroundColor: T.accent,
        paddingVertical: 11,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
    btnDisabled: {
        opacity: 0.45,
    },
});
```

- [ ] **Step 2: Wire `ComposeMenuDialog` and header button into `app/(barman-tabs)/menu.jsx`**

1. Import `ComposeMenuDialog` in `app/(barman-tabs)/menu.jsx`:
```javascript
import ComposeMenuDialog from '../../Components/ComposeMenuDialog';
```

2. Add state `const [composeModalVisible, setComposeModalVisible] = useState(false);` and destructure `batchUpdateMenuVisibility` from `useBarStore()`.

3. Compute `suggestedChangesCount`:
```javascript
const suggestedChangesCount =
    composePlan.toEnable.length + composePlan.toDisable.length;
```

4. In `headerControls`, render the composer button right before `"Додати напій"` (on mobile wrap search + buttons cleanly so nothing overflows on `375px` — search on row 1, action buttons side-by-side on row 2):

```jsx
                        <View
                            style={[
                                styles.headerControls,
                                !isDesktop && styles.headerControlsMobile,
                            ]}>
                            <View
                                style={[
                                    styles.searchBox,
                                    !isDesktop && styles.searchBoxMobile,
                                ]}>
                                <Ionicons
                                    name="search"
                                    size={16}
                                    color={T.textMuted}
                                />
                                <TextInput
                                    style={styles.searchInput}
                                    value={searchQuery}
                                    onChangeText={setSearchQuery}
                                    placeholder="Пошук напою..."
                                    placeholderTextColor={T.textMuted}
                                />
                                {searchQuery.length > 0 && (
                                    <Pressable
                                        onPress={() => setSearchQuery('')}>
                                        <Ionicons
                                            name="close-circle"
                                            size={16}
                                            color={T.textMuted}
                                        />
                                    </Pressable>
                                )}
                            </View>

                            <View
                                style={[
                                    styles.headerActionsRow,
                                    !isDesktop && styles.headerActionsRowMobile,
                                ]}>
                                {isLoaded && menu.length > 0 && (
                                    <Pressable
                                        style={({ pressed }) => [
                                            styles.secondaryBtn,
                                            !isDesktop &&
                                                styles.mobileActionBtn,
                                            pressed && { opacity: 0.85 },
                                        ]}
                                        accessibilityRole="button"
                                        onPress={() =>
                                            setComposeModalVisible(true)
                                        }>
                                        <Ionicons
                                            name="sparkles-outline"
                                            size={16}
                                            color={T.accent}
                                        />
                                        <Text
                                            style={styles.secondaryBtnText}
                                            numberOfLines={1}>
                                            {isDesktop
                                                ? 'Скласти зі сховища'
                                                : 'Зі сховища'}
                                        </Text>
                                        {suggestedChangesCount > 0 && (
                                            <View style={styles.changeBadge}>
                                                <Text
                                                    style={
                                                        styles.changeBadgeText
                                                    }>
                                                    {suggestedChangesCount}
                                                </Text>
                                            </View>
                                        )}
                                    </Pressable>
                                )}

                                <Pressable
                                    style={({ pressed }) => [
                                        styles.primaryBtn,
                                        !isDesktop && styles.mobileActionBtn,
                                        pressed && { opacity: 0.88 },
                                    ]}
                                    onPress={() => setAddModalVisible(true)}>
                                    <Ionicons
                                        name="add"
                                        size={18}
                                        color={T.accentText}
                                    />
                                    <Text style={styles.primaryBtnText}>
                                        {isDesktop ? 'Додати напій' : 'Додати'}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
```

5. Mount `ComposeMenuDialog` next to `MenuItemDialog` at the bottom of `Menu`:
```jsx
            {composeModalVisible && (
                <ComposeMenuDialog
                    isVisible={composeModalVisible}
                    setIsVisible={setComposeModalVisible}
                    menu={menu}
                    storage={storage}
                    onApplyChanges={batchUpdateMenuVisibility}
                />
            )}
```

6. Add styles for the responsive button row and secondary button with badge:
```javascript
    headerControlsMobile: {
        width: '100%',
        flexDirection: 'column',
        alignItems: 'stretch',
    },
    searchBoxMobile: {
        width: '100%',
        minWidth: 0,
    },
    headerActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    headerActionsRowMobile: {
        width: '100%',
    },
    mobileActionBtn: {
        flex: 1,
        justifyContent: 'center',
    },
    secondaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
    },
    secondaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    changeBadge: {
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        paddingHorizontal: 6,
        backgroundColor: T.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
    changeBadgeText: {
        fontFamily: T.fontSans,
        fontSize: 11,
        fontWeight: '700',
        color: T.accentText,
        fontVariant: ['tabular-nums'],
    },
```

- [ ] **Step 3: Run unit tests and web build**

Run: `node --test tests/menuAvailability.test.mjs; npm run build:web`
Expected: All unit tests PASS and `npm run build:web` exits 0.

- [ ] **Step 4: Live browser verification (desktop 1280px & mobile 375px)**

Start Expo web (`npm run web` or serve `dist` locally) and verify with Playwright:
- Guest menu hides drinks missing required ingredients, shows no "Лише в наявності" chip, updates popular ingredients & counters from available drinks only, and renders cleanly at `1280px` and `375px`.
- Barman menu shows real-time stats subtitle, filter chips (`Усі`, `Бачать гості`, `Можна приготувати`, `Бракує інгр.`), card missing-ingredient indicators, `"Скласти зі сховища"` button with badge, and `ComposeMenuDialog` with working checkboxes and apply action at `1280px` and `375px`.

- [ ] **Step 5: Commit**

```powershell
git add Components/ComposeMenuDialog.jsx "app/(barman-tabs)/menu.jsx"
git commit -m "feat: add compose-from-storage menu dialog for barman"
```
