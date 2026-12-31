export const PRICING_MODES = {
    AUTO: 'auto',
    MANUAL: 'manual',
    FREE: 'free',
};

export const getDrinkPricingMode = (drink) => {
    const mode = drink?.pricingMode;
    if (
        mode === PRICING_MODES.MANUAL ||
        mode === PRICING_MODES.FREE ||
        mode === PRICING_MODES.AUTO
    ) {
        return mode;
    }
    return PRICING_MODES.AUTO;
};

export const formatPriceRange = (minPrice, maxPrice) => {
    const min = Math.round(Number(minPrice || 0));
    const max = Math.round(Number(maxPrice || 0));
    if (min === max) {
        return `${min} грн`;
    }
    return `${min}–${max} грн`;
};

export const calculateDrinkInfo = (drink, storage = []) => {
    if (!drink) {
        return {
            volume: 0,
            minPrice: 0,
            maxPrice: 0,
            priceText: '0 грн',
            pricingMode: PRICING_MODES.AUTO,
            isFree: false,
            missingIngredients: [],
            isAvailable: true,
            ingredientDetails: [],
        };
    }

    const pricingMode = getDrinkPricingMode(drink);
    let totalMinPrice = 0;
    let totalMaxPrice = 0;
    const missingIngredients = [];
    const ingredients = Array.isArray(drink.ingredients)
        ? drink.ingredients
        : [];

    const ingredientDetails = ingredients.map((ingredient) => {
        const nameLower = (ingredient.name || '').trim().toLowerCase();

        if (ingredient.isRequired && ingredient.units === 'мл') {
            const matchingOptions = storage.filter(
                (option) =>
                    option.inStock === true &&
                    typeof option.type === 'string' &&
                    option.type
                        .split(',')
                        .map((s) => s.trim().toLowerCase())
                        .includes(nameLower)
            );

            if (matchingOptions.length === 0) {
                if (nameLower && !missingIngredients.includes(nameLower)) {
                    missingIngredients.push(nameLower);
                }
                return { ...ingredient, status: 'missing' };
            }

            const prices = matchingOptions
                .map((option) => {
                    const vol = parseFloat(option.volume) * 1000;
                    if (!vol || isNaN(vol)) return null;
                    return (
                        (parseFloat(option.price) *
                            parseFloat(ingredient.quantity)) /
                        vol
                    );
                })
                .filter((v) => v !== null && !isNaN(v));

            if (prices.length > 0) {
                totalMinPrice += Math.min(...prices);
                totalMaxPrice += Math.max(...prices);
            }

            return { ...ingredient, status: 'available' };
        }

        return { ...ingredient, status: 'optional' };
    });

    const volume = ingredients.reduce((acc, ingredient) => {
        if (ingredient.units === 'мл') {
            const qty = parseInt(ingredient.quantity, 10);
            return acc + (isNaN(qty) ? 0 : qty);
        }
        return acc;
    }, 0);

    let minPrice = Number(totalMinPrice.toFixed(2));
    let maxPrice = Number(totalMaxPrice.toFixed(2));
    let priceText = formatPriceRange(minPrice, maxPrice);
    let isFree = false;

    if (pricingMode === PRICING_MODES.FREE) {
        minPrice = 0;
        maxPrice = 0;
        priceText = 'Безкоштовно';
        isFree = true;
    } else if (pricingMode === PRICING_MODES.MANUAL) {
        const parsedManual = Number(drink.manualPrice);
        const manualVal =
            !isNaN(parsedManual) && parsedManual >= 0
                ? Number(parsedManual.toFixed(2))
                : 0;
        minPrice = manualVal;
        maxPrice = manualVal;
        priceText = formatPriceRange(manualVal, manualVal);
    }

    return {
        volume,
        minPrice,
        maxPrice,
        priceText,
        pricingMode,
        isFree,
        missingIngredients,
        isAvailable: missingIngredients.length === 0,
        ingredientDetails,
    };
};

export const parseOrderPriceBounds = (order) => {
    if (
        typeof order.minPrice === 'number' &&
        typeof order.maxPrice === 'number'
    ) {
        return { min: order.minPrice, max: order.maxPrice };
    }

    if (typeof order.price === 'string') {
        const matches = order.price.match(/\d+(?:[.,]\d+)?/g);
        if (matches && matches.length >= 2) {
            const min = parseFloat(matches[0].replace(',', '.'));
            const max = parseFloat(matches[1].replace(',', '.'));
            return { min: isNaN(min) ? 0 : min, max: isNaN(max) ? 0 : max };
        }
        if (matches && matches.length === 1) {
            const val = parseFloat(matches[0].replace(',', '.'));
            return { min: isNaN(val) ? 0 : val, max: isNaN(val) ? 0 : val };
        }
    }

    return { min: 0, max: 0 };
};
