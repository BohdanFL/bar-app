import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const getIngredientPreview = (drink) => {
    const list = Array.isArray(drink?.ingredients) ? drink.ingredients : [];
    if (list.length === 0) return '';

    const sorted = [...list].sort((a, b) => {
        const aReq = a.isRequired ? 1 : 0;
        const bReq = b.isRequired ? 1 : 0;
        return bReq - aReq;
    });

    const names = [];
    const seen = new Set();
    for (const ing of sorted) {
        const clean = (ing.name || '').trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        names.push(clean);
        if (names.length === 4) break;
    }

    return names.join(' · ');
};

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

export default GuestMenuCard;

const styles = StyleSheet.create({
    card: {
        width: '100%',
        backgroundColor: T.surface,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: T.border,
        overflow: 'hidden',
    },
    compactCard: {
        width: '100%',
        backgroundColor: T.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.border,
        padding: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    cardPressed: {
        opacity: 0.9,
        borderColor: T.borderStrong,
    },
    compactThumbWrap: {
        width: 84,
        height: 84,
        borderRadius: 11,
        overflow: 'hidden',
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
    },
    compactBody: {
        flex: 1,
        minWidth: 0,
        gap: 5,
    },
    compactTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    compactName: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        lineHeight: 20,
    },
    compactMeta: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        marginTop: 2,
    },
    imageWrapper: {
        width: '100%',
        aspectRatio: 1,
        position: 'relative',
        backgroundColor: T.surfaceElevated,
    },
    image: {
        width: '100%',
        height: '100%',
    },
    noImage: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        backgroundColor: T.surfaceElevated,
    },
    noImageText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
    },
    body: {
        padding: 14,
        gap: 10,
    },
    textGroup: {
        gap: 4,
    },
    name: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        lineHeight: 21,
    },
    ingredientsText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        lineHeight: 17,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        paddingTop: 8,
        borderTopWidth: 1,
        borderTopColor: T.border,
    },
    volume: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    price: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    priceFree: {
        color: T.status.ready.text,
    },
});
