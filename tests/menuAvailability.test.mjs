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

test('handles null/whitespace edge cases gracefully', () => {
    assert.equal(formatMissingIngredients(['  ', '']), '');
    assert.equal(formatMissingIngredients([' джин ', ' тонік '], 0), '+2');
    assert.deepEqual(enrichMenuWithAvailability(null, null), []);
    assert.deepEqual(sortBarmanMenu(null), []);

    const emptyPlan = buildMenuComposePlan(null, null);
    assert.deepEqual(emptyPlan, {
        toEnable: [],
        toDisable: [],
        visibleCount: 0,
        availableCount: 0,
        missingActiveCount: 0,
        totalCount: 0,
    });
});

