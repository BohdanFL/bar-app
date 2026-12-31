import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import useBarStore from '../state';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const StorageItem = ({ storageItemObj, onStorageItemDialog }) => {
    const inStock = storageItemObj.inStock === true;
    const { updateStorageItem } = useBarStore();

    const handleToggleStock = (value) => {
        updateStorageItem(storageItemObj.id, {
            ...storageItemObj,
            inStock: value,
        });
    };

    return (
        <View style={[styles.card, !inStock && styles.cardOutOfStock]}>
            <Pressable
                style={({ pressed }) => [
                    styles.bodyPressable,
                    pressed && { opacity: 0.85 },
                ]}
                onPress={() => onStorageItemDialog(storageItemObj.id)}>
                <View style={styles.topRow}>
                    <Text style={styles.name} numberOfLines={2}>
                        {storageItemObj.name}
                    </Text>
                </View>

                <Text style={styles.typeText} numberOfLines={2}>
                    {storageItemObj.type}
                </Text>

                <View style={styles.footerRow}>
                    <Text style={styles.volumeText}>
                        Об’єм: {storageItemObj.volume} л
                    </Text>
                    <Text style={styles.priceText}>
                        {storageItemObj.price} грн
                    </Text>
                </View>
            </Pressable>

            <View style={styles.switchCol}>
                <Switch
                    value={inStock}
                    onValueChange={handleToggleStock}
                    trackColor={{
                        false: T.surfaceElevated,
                        true: 'rgba(255, 237, 210, 0.35)',
                    }}
                    thumbColor={inStock ? T.accent : T.textMuted}
                    activeThumbColor={T.accent}
                />
                <Text
                    style={[
                        styles.switchLabel,
                        {
                            color: inStock
                                ? T.status.ready.text
                                : T.status.cancelled.text,
                        },
                    ]}>
                    {inStock ? 'Є' : 'Немає'}
                </Text>
            </View>
        </View>
    );
};

export default StorageItem;

const styles = StyleSheet.create({
    card: {
        width: '100%',
        minHeight: 112,
        backgroundColor: T.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.border,
        padding: 14,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    cardOutOfStock: {
        opacity: 0.72,
    },
    bodyPressable: {
        flex: 1,
        minWidth: 0,
        justifyContent: 'space-between',
        gap: 8,
    },
    topRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 8,
    },
    name: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        flex: 1,
        lineHeight: 21,
    },
    typeText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textSecondary,
    },
    footerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 6,
        borderTopWidth: 1,
        borderTopColor: T.border,
    },
    volumeText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    priceText: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    switchCol: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
    },
    switchLabel: {
        fontFamily: T.fontSans,
        fontSize: 11,
        fontWeight: '600',
    },
});
