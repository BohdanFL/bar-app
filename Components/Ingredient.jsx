import { useState, useEffect } from 'react';
import { StyleSheet, View, Pressable, Text, TextInput } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const UNITS = ['мл', 'шт', 'г'];

const Ingredient = ({ item, onDelete, onUpdateIngredient }) => {
    const [isChecked, setChecked] = useState(item.isRequired || false);

    useEffect(
        () => onUpdateIngredient(item.id, 'isRequired', isChecked),
        [isChecked]
    );

    const currentUnit = UNITS.includes(item.units) ? item.units : 'мл';

    const cycleUnit = () => {
        const idx = UNITS.indexOf(currentUnit);
        const nextUnit = UNITS[(idx + 1) % UNITS.length];
        onUpdateIngredient(item.id, 'units', nextUnit);
    };

    return (
        <View style={styles.row}>
            <TextInput
                value={item.name}
                style={styles.nameInput}
                onChangeText={(text) =>
                    onUpdateIngredient(item.id, 'name', text)
                }
                placeholder="Назва"
                placeholderTextColor={T.textMuted}
            />

            <View style={styles.amountGroup}>
                <TextInput
                    keyboardType="numeric"
                    value={String(item.quantity ?? '')}
                    style={styles.qtyInput}
                    onChangeText={(text) => {
                        const sanitized = text.replace(/[^0-9.]/g, '');
                        onUpdateIngredient(item.id, 'quantity', sanitized);
                    }}
                    placeholder="0"
                    placeholderTextColor={T.textMuted}
                />
                <Pressable
                    style={({ pressed }) => [
                        styles.unitChip,
                        pressed && { opacity: 0.75 },
                    ]}
                    onPress={cycleUnit}
                    accessibilityLabel="Змінити одиницю виміру">
                    <Text style={styles.unitText}>{currentUnit}</Text>
                    <Ionicons
                        name="chevron-expand"
                        size={12}
                        color={T.accent}
                    />
                </Pressable>
            </View>

            <Pressable
                style={({ pressed }) => [
                    styles.reqBtn,
                    isChecked && styles.reqBtnActive,
                    pressed && { opacity: 0.8 },
                ]}
                onPress={() => setChecked(!isChecked)}
                accessibilityLabel="Перевіряти наявність">
                <Ionicons
                    name={
                        isChecked
                            ? 'checkmark-circle'
                            : 'checkmark-circle-outline'
                    }
                    size={18}
                    color={isChecked ? T.accent : T.textMuted}
                />
            </Pressable>

            <Pressable
                style={({ pressed }) => [
                    styles.deleteBtn,
                    pressed && { opacity: 0.75 },
                ]}
                onPress={() => onDelete(item.id)}
                accessibilityLabel="Видалити інгредієнт">
                <Ionicons
                    name="close"
                    size={16}
                    color={T.status.cancelled.text}
                />
            </Pressable>
        </View>
    );
};

export default Ingredient;

const styles = StyleSheet.create({
    row: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 6,
        borderBottomWidth: 1,
        borderBottomColor: T.border,
    },
    nameInput: {
        flex: 1,
        minWidth: 0,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 7,
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textPrimary,
    },
    amountGroup: {
        width: 102,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 8,
        overflow: 'hidden',
    },
    qtyInput: {
        flex: 1,
        minWidth: 0,
        paddingHorizontal: 6,
        paddingVertical: 7,
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textPrimary,
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    unitChip: {
        flexDirection: 'row',
        gap: 2,
        paddingHorizontal: 7,
        paddingVertical: 7,
        backgroundColor: T.surfaceElevated,
        borderLeftWidth: 1,
        borderLeftColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
        minWidth: 46,
    },
    unitText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '700',
        color: T.accent,
    },
    reqBtn: {
        width: 30,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
    },
    reqBtnActive: {
        backgroundColor: T.accentSoft,
        borderColor: T.borderStrong,
    },
    deleteBtn: {
        width: 28,
        height: 32,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: T.dangerSoft,
    },
});
