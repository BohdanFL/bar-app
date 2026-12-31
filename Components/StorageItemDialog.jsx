import { useState } from 'react';
import {
    Text,
    StyleSheet,
    View,
    TextInput,
    Pressable,
    Switch,
    Platform,
} from 'react-native';
import { Dialog } from '@rneui/base';
import AlertDialog from './AlertDialog';
import ConfirmDialog from './ConfirmDialog';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const StorageItemDialog = ({
    isVisible,
    setIsVisible,
    isNew = true,
    storageItem = {},
    onAddStorageItem,
    onUpdateStorageItem,
    onRemoveStorageItem,
}) => {
    const [name, setName] = useState(storageItem.name || '');
    const [type, setType] = useState(storageItem.type || '');
    const [volume, setVolume] = useState(String(storageItem.volume ?? ''));
    const [price, setPrice] = useState(String(storageItem.price ?? ''));
    const [inStock, setInStock] = useState(storageItem.inStock ?? true);
    const [alertVisible, setAlertVisible] = useState(false);
    const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);

    const isValid = () => {
        const maxNameLength = 40;
        const maxTypeLength = 50;
        const maxVolume = 10;
        const maxPrice = 1000000;

        if (name.trim().length === 0 || name.length > maxNameLength)
            return false;
        if (type.trim().length === 0 || type.length > maxTypeLength)
            return false;
        if (
            parseFloat(volume) <= 0 ||
            parseFloat(volume) > maxVolume ||
            isNaN(parseFloat(volume))
        )
            return false;
        if (
            parseFloat(price) <= 0 ||
            parseFloat(price) > maxPrice ||
            isNaN(parseFloat(price))
        )
            return false;
        return true;
    };

    const handleSave = () => {
        if (!isValid()) {
            setAlertVisible(true);
            return;
        }
        const payload = {
            name: name.trim(),
            type: type.trim(),
            volume,
            price,
            inStock,
        };
        if (isNew) {
            onAddStorageItem({ id: Date.now(), ...payload });
        } else {
            onUpdateStorageItem(storageItem.id, payload);
        }
        setIsVisible(false);
    };

    const isMainDialogVisible =
        Platform.OS === 'web'
            ? isVisible
            : isVisible && !alertVisible && !confirmDeleteVisible;

    return (
        <>
            <Dialog
                isVisible={isMainDialogVisible}
                overlayStyle={styles.dialogWindow}
                animationType="fade"
                onBackdropPress={() => setIsVisible(false)}>
                <Text style={styles.dialogTitle}>
                    {isNew ? 'Нова позиція у сховищі' : 'Редагування позиції'}
                </Text>

                <View style={styles.field}>
                    <Text style={styles.label}>Назва</Text>
                    <TextInput
                        value={name}
                        onChangeText={setName}
                        style={styles.input}
                        placeholder="Напр.: Bacardi Carta Blanca"
                        placeholderTextColor={T.textMuted}
                    />
                </View>

                <View style={styles.field}>
                    <Text style={styles.label}>Тип (через кому)</Text>
                    <TextInput
                        value={type}
                        onChangeText={setType}
                        style={styles.input}
                        placeholder="Напр.: Ром, Білий ром"
                        placeholderTextColor={T.textMuted}
                    />
                </View>

                <View style={styles.twoCol}>
                    <View style={[styles.field, { flex: 1 }]}>
                        <Text style={styles.label}>Об’єм (л)</Text>
                        <TextInput
                            keyboardType="numeric"
                            value={volume}
                            onChangeText={setVolume}
                            style={styles.input}
                            placeholder="0.7"
                            placeholderTextColor={T.textMuted}
                        />
                    </View>
                    <View style={[styles.field, { flex: 1 }]}>
                        <Text style={styles.label}>Ціна (грн)</Text>
                        <TextInput
                            keyboardType="numeric"
                            value={price}
                            onChangeText={setPrice}
                            style={styles.input}
                            placeholder="560"
                            placeholderTextColor={T.textMuted}
                        />
                    </View>
                </View>

                <View style={styles.switchRow}>
                    <Text style={styles.label}>У наявності</Text>
                    <Switch
                        value={inStock}
                        onValueChange={setInStock}
                        trackColor={{
                            false: T.bg,
                            true: 'rgba(255, 237, 210, 0.35)',
                        }}
                        thumbColor={inStock ? T.accent : T.textMuted}
                        activeThumbColor={T.accent}
                    />
                </View>

                <View style={styles.actionsRow}>
                    {!isNew && (
                        <Pressable
                            style={({ pressed }) => [
                                styles.dangerBtn,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={() => setConfirmDeleteVisible(true)}>
                            <Text style={styles.dangerBtnText}>Видалити</Text>
                        </Pressable>
                    )}
                    <Pressable
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleSave}>
                        <Text style={styles.primaryBtnText}>
                            {isNew ? 'Додати' : 'Зберегти'}
                        </Text>
                    </Pressable>
                </View>
            </Dialog>
            {alertVisible && (
                <AlertDialog
                    visible={alertVisible}
                    setVisible={setAlertVisible}
                    alertText={
                        "Вимоги до форми:\n1. Назва напою (до 40 символів)\n2. Тип напою (до 50 символів).\n3. Числове значення для об'єму (менше 10).\n4. Числове значення для ціни (менше 1 млн)."
                    }
                    alertTitle={'Неправильно заповнено форму'}
                />
            )}
            {confirmDeleteVisible && (
                <ConfirmDialog
                    visible={confirmDeleteVisible}
                    setVisible={setConfirmDeleteVisible}
                    confirmationText={`Видалити позицію "${storageItem.name}" зі сховища?`}
                    trueOptionText="Видалити"
                    falseOptionText="Ні"
                    callback={() => {
                        onRemoveStorageItem(storageItem.id);
                        setIsVisible(false);
                    }}
                />
            )}
        </>
    );
};

export default StorageItemDialog;

const styles = StyleSheet.create({
    dialogWindow: {
        width: '92%',
        maxWidth: 460,
        borderRadius: 16,
        padding: 22,
        gap: 14,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    dialogTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 20,
        color: T.textPrimary,
        marginBottom: 2,
    },
    field: {
        width: '100%',
        gap: 6,
    },
    twoCol: {
        flexDirection: 'row',
        gap: 12,
        width: '100%',
    },
    label: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
    },
    input: {
        width: '100%',
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textPrimary,
    },
    switchRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 4,
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 6,
    },
    primaryBtn: {
        flex: 1,
        backgroundColor: T.accent,
        paddingVertical: 11,
        borderRadius: 10,
        alignItems: 'center',
    },
    primaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
    dangerBtn: {
        flex: 1,
        backgroundColor: T.dangerSoft,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
        paddingVertical: 11,
        borderRadius: 10,
        alignItems: 'center',
    },
    dangerBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.status.cancelled.text,
    },
});
