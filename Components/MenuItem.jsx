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
