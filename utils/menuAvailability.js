import { calculateDrinkInfo } from './drinkPricing.js';

/** Barman menu availability & visibility states. */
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

const compareDrinksByName = (a, b) => {
    const nameA = (a?.drink?.name || '').trim();
    const nameB = (b?.drink?.name || '').trim();
    return nameA.localeCompare(nameB, 'uk');
};

/** Returns true when a drink is enabled for ordering and all required ingredients are in stock. */
export const isDrinkVisibleToGuest = (drink, drinkInfo) =>
    Boolean(drink && drink.activeForOrder !== false && drinkInfo?.isAvailable);

/** Maps a drink and its calculated info to one of BARMAN_DRINK_STATES. */
export const getBarmanDrinkState = (drink, drinkInfo) => {
    const isActive = drink?.activeForOrder !== false;
    const isAvailable = Boolean(drinkInfo?.isAvailable);

    if (isActive && isAvailable) return BARMAN_DRINK_STATES.VISIBLE;
    if (isActive && !isAvailable) return BARMAN_DRINK_STATES.MISSING_ACTIVE;
    if (!isActive && isAvailable) return BARMAN_DRINK_STATES.HIDDEN_READY;
    return BARMAN_DRINK_STATES.HIDDEN_MISSING;
};

/** Formats missing ingredient names up to maxVisible items with an overflow count suffix. */
export const formatMissingIngredients = (
    missingIngredients,
    maxVisible = 2
) => {
    if (!Array.isArray(missingIngredients) || missingIngredients.length === 0) {
        return '';
    }
    const cleaned = missingIngredients
        .map((item) => (item ?? '').toString().trim())
        .filter(Boolean);
    if (cleaned.length === 0) return '';

    const limit = Math.max(0, maxVisible);
    const visible = cleaned.slice(0, limit);
    const overflow = cleaned.length - visible.length;
    if (visible.length === 0) return overflow > 0 ? `+${overflow}` : '';
    return overflow > 0
        ? `${visible.join(', ')} +${overflow}`
        : visible.join(', ');
};

/** Enriches each menu drink with calculateDrinkInfo output and its barmanState. */
export const enrichMenuWithAvailability = (menu = [], storage = []) => {
    const safeMenu = Array.isArray(menu) ? menu : [];
    const safeStorage = Array.isArray(storage) ? storage : [];
    return safeMenu.map((drink) => {
        const info = calculateDrinkInfo(drink, safeStorage);
        const barmanState = getBarmanDrinkState(drink, info);
        return { drink, info, barmanState };
    });
};

/** Sorts enriched menu items by barman state priority, then alphabetically in Ukrainian locale. */
export const sortBarmanMenu = (enrichedItems = []) => {
    const safeItems = Array.isArray(enrichedItems) ? [...enrichedItems] : [];
    return safeItems.sort((a, b) => {
        const prioA = BARMAN_STATE_PRIORITY[a?.barmanState] ?? 99;
        const prioB = BARMAN_STATE_PRIORITY[b?.barmanState] ?? 99;
        if (prioA !== prioB) return prioA - prioB;

        return compareDrinksByName(a, b);
    });
};

/** Builds a compose plan splitting drinks to enable/disable along with availability counts. */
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

    toEnable.sort(compareDrinksByName);
    toDisable.sort(compareDrinksByName);

    return {
        toEnable,
        toDisable,
        visibleCount,
        availableCount,
        missingActiveCount,
        totalCount: enriched.length,
    };
};
