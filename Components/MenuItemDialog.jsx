import { useEffect, useState } from 'react';
import {
    Text,
    Pressable,
    StyleSheet,
    View,
    ScrollView,
    TextInput,
    Platform,
} from 'react-native';
import { Dialog } from '@rneui/base';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import Ingredient from './Ingredient';
import AlertDialog from './AlertDialog';
import ConfirmDialog from './ConfirmDialog';
import useResponsive from '../hooks/useResponsive';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import { getDrinkPricingMode, PRICING_MODES } from '../utils/drinkPricing';

const PRICING_MODE_OPTIONS = [
    {
        key: PRICING_MODES.AUTO,
        label: 'З інгредієнтів',
        shortLabel: 'Авто',
    },
    {
        key: PRICING_MODES.MANUAL,
        label: 'Вручну',
        shortLabel: 'Вручну',
    },
    {
        key: PRICING_MODES.FREE,
        label: 'Безкоштовно',
        shortLabel: 'Безкоштовно',
    },
];

const MenuItemDialog = ({
    isVisible,
    setIsVisible,
    isNew = true,
    menuItem = {},
    onAddMenuItem,
    onUpdateMenuItem,
    onRemoveMenuItem,
}) => {
    const { width, height } = useResponsive();
    const isCompact = width < 600;

    const [name, setName] = useState(menuItem.name || '');
    const [image, setImage] = useState(menuItem.image || null);
    const [ingredients, setIngredient] = useState([]);
    const [pricingMode, setPricingMode] = useState(
        getDrinkPricingMode(menuItem)
    );
    const [manualPrice, setManualPrice] = useState(
        menuItem.manualPrice !== undefined && menuItem.manualPrice !== null
            ? String(menuItem.manualPrice)
            : ''
    );
    const [activeForOrder] = useState(menuItem.activeForOrder ?? true);
    const [alertVisible, setAlertVisible] = useState(false);
    const [validationError, setValidationError] = useState('');
    const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);

    const arrayOfUnits = ['г', 'шт', 'мл'];

    useEffect(() => {
        setIngredient(menuItem.ingredients || []);
    }, [menuItem.ingredients]);

    useEffect(() => {
        setPricingMode(getDrinkPricingMode(menuItem));
        setManualPrice(
            menuItem.manualPrice !== undefined && menuItem.manualPrice !== null
                ? String(menuItem.manualPrice)
                : ''
        );
    }, [menuItem.id, menuItem.pricingMode, menuItem.manualPrice]);

    const addIngredient = () => {
        const newIngredient = {
            id: Date.now(),
            name: '',
            quantity: '',
            units: 'мл',
            isRequired: true,
        };
        setIngredient([...ingredients, newIngredient]);
    };

    const updateIngredient = (id, field, value) => {
        setIngredient((prevIngredients) =>
            prevIngredients.map((ingredient) =>
                ingredient.id === id
                    ? { ...ingredient, [field]: value }
                    : ingredient
            )
        );
    };

    const removeIngredient = (id) => {
        setIngredient((prevIngredients) =>
            prevIngredients.filter((ingredient) => ingredient.id !== id)
        );
    };

    const pickImage = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.6,
        });

        if (!result.canceled) {
            setImage(result.assets[0].uri);
        }
    };

    const parseManualPrice = (value) => {
        const cleaned = String(value ?? '')
            .trim()
            .replace(',', '.');
        if (!cleaned) return NaN;
        const parsed = Number(cleaned);
        return parsed;
    };

    const getValidationError = () => {
        const maxCharactersLength = 40;
        if (name.trim().length === 0 || name.length > maxCharactersLength) {
            return 'Вкажіть назву напою (від 1 до 40 символів).';
        }

        if (pricingMode === PRICING_MODES.MANUAL) {
            const parsedPrice = parseManualPrice(manualPrice);
            if (isNaN(parsedPrice) || parsedPrice <= 0 || parsedPrice > 100000) {
                return 'Для ручної ціни вкажіть число більше 0 грн (до 100 000) або оберіть режим «Безкоштовно».';
            }
        }

        const hasInvalidIngredient = ingredients.some(
            (ingredient) =>
                (ingredient.name || '').trim().length === 0 ||
                ingredient.name.length > maxCharactersLength ||
                isNaN(ingredient.quantity) ||
                Number(ingredient.quantity) <= 0 ||
                Number(ingredient.quantity) > 1000 ||
                !arrayOfUnits.includes(ingredient.units)
        );
        if (hasInvalidIngredient) {
            return 'Перевірте інгредієнти: назва (до 40 символів), числова кількість (> 0) та одиниці виміру.';
        }

        return '';
    };

    const handleSave = () => {
        const errorMessage = getValidationError();
        if (errorMessage) {
            setValidationError(errorMessage);
            setAlertVisible(true);
            return;
        }
        setValidationError('');
        const pricingFields = {
            pricingMode,
            manualPrice:
                pricingMode === PRICING_MODES.MANUAL
                    ? Number(parseManualPrice(manualPrice).toFixed(2))
                    : null,
        };
        if (isNew) {
            onAddMenuItem({
                id: Date.now(),
                name: name.trim(),
                image,
                ingredients,
                activeForOrder: true,
                ...pricingFields,
            });
        } else {
            onUpdateMenuItem(menuItem.id, {
                name: name.trim(),
                image,
                ingredients,
                activeForOrder,
                ...pricingFields,
            });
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
                overlayStyle={[
                    styles.dialogWindow,
                    isCompact && styles.dialogWindowCompact,
                    { maxHeight: Math.round(height * 0.88) },
                ]}
                onBackdropPress={() => setIsVisible(false)}
                animationType="fade">
                <Text style={styles.dialogTitle}>
                    {isNew ? 'Новий напій у меню' : 'Редагування напою'}
                </Text>

                <View style={styles.topSection}>
                    <View style={styles.photoWrap}>
                        <Pressable onPress={pickImage}>
                            {image ? (
                                <Image
                                    style={[
                                        styles.photo,
                                        isCompact && styles.photoCompact,
                                    ]}
                                    source={image}
                                    contentFit="cover"
                                    transition={300}
                                />
                            ) : (
                                <View
                                    style={[
                                        styles.photo,
                                        isCompact && styles.photoCompact,
                                        styles.photoEmpty,
                                    ]}>
                                    <Ionicons
                                        name="camera-outline"
                                        size={22}
                                        color={T.textMuted}
                                    />
                                    <Text style={styles.photoHint}>Фото</Text>
                                </View>
                            )}
                        </Pressable>
                        {!!image && (
                            <Pressable
                                style={styles.removePhotoBtn}
                                onPress={() => setImage(null)}
                                accessibilityLabel="Прибрати фото">
                                <Ionicons
                                    name="close"
                                    size={14}
                                    color={T.textPrimary}
                                />
                            </Pressable>
                        )}
                    </View>

                    <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                        <Text style={styles.label}>Назва напою</Text>
                        <TextInput
                            placeholder="Напр.: Джин-Тонік"
                            placeholderTextColor={T.textMuted}
                            value={name}
                            onChangeText={(val) => {
                                setName(val);
                                if (validationError) setValidationError('');
                            }}
                            style={styles.nameInput}
                        />
                    </View>
                </View>

                <View style={styles.pricingSection}>
                    <Text style={styles.label}>Ціна</Text>
                    <View style={styles.pricingSegmented}>
                        {PRICING_MODE_OPTIONS.map((opt) => {
                            const active = pricingMode === opt.key;
                            return (
                                <Pressable
                                    key={opt.key}
                                    style={[
                                        styles.pricingSegBtn,
                                        active && styles.pricingSegBtnActive,
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: active }}
                                    onPress={() => {
                                        setPricingMode(opt.key);
                                        if (validationError)
                                            setValidationError('');
                                    }}>
                                    <Text
                                        style={[
                                            styles.pricingSegText,
                                            active &&
                                                styles.pricingSegTextActive,
                                        ]}
                                        numberOfLines={1}>
                                        {isCompact ? opt.shortLabel : opt.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>

                    {pricingMode === PRICING_MODES.MANUAL ? (
                        <View style={styles.manualPriceRow}>
                            <TextInput
                                placeholder="Напр.: 150"
                                placeholderTextColor={T.textMuted}
                                value={manualPrice}
                                onChangeText={(val) => {
                                    setManualPrice(val);
                                    if (validationError) setValidationError('');
                                }}
                                keyboardType="decimal-pad"
                                style={styles.manualPriceInput}
                            />
                            <Text style={styles.manualPriceCurrency}>грн</Text>
                        </View>
                    ) : (
                        <Text style={styles.pricingHint}>
                            {pricingMode === PRICING_MODES.FREE
                                ? 'Напій відображатиметься в меню як безкоштовний (0 грн).'
                                : 'Ціна рахується автоматично за цінами інгредієнтів у сховищі.'}
                        </Text>
                    )}
                </View>

                <View style={styles.ingHeader}>
                    <Text style={styles.sectionTitle}>
                        Інгредієнти ({ingredients.length})
                    </Text>
                    <Pressable
                        style={styles.addIngBtn}
                        onPress={addIngredient}>
                        <Ionicons name="add" size={15} color={T.accent} />
                        <Text style={styles.addIngBtnText}>Додати</Text>
                    </Pressable>
                </View>

                <View style={styles.textRow}>
                    <Text
                        style={[
                            styles.colHeader,
                            { flex: 1, textAlign: 'left' },
                        ]}>
                        Назва
                    </Text>
                    <Text style={[styles.colHeader, { width: 102 }]}>
                        К-сть / од.
                    </Text>
                    <Text
                        style={[styles.colHeader, { width: 34 }]}
                        numberOfLines={1}>
                        Обов
                    </Text>
                    <View style={{ width: 28 }} />
                </View>

                <ScrollView
                    style={[
                        styles.ingredientScroll,
                        { maxHeight: isCompact ? 185 : 220 },
                    ]}
                    nestedScrollEnabled>
                    {ingredients.length === 0 ? (
                        <Text style={styles.emptyIng}>
                            Натисніть «Додати», щоб вказати склад
                        </Text>
                    ) : (
                        ingredients.map((ingredient) => (
                            <Ingredient
                                key={ingredient.id}
                                item={ingredient}
                                onDelete={removeIngredient}
                                onUpdateIngredient={updateIngredient}
                            />
                        ))
                    )}
                </ScrollView>

                {!!validationError && (
                    <View style={styles.errorBanner}>
                        <Ionicons
                            name="alert-circle-outline"
                            size={16}
                            color={T.status.cancelled.text}
                        />
                        <Text style={styles.errorBannerText}>
                            {validationError}
                        </Text>
                    </View>
                )}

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
                        validationError ||
                        'Вимоги до форми:\n1. Назва напою і інгредієнтів (до 40 символів)\n2. Числове значення для кількості.\n3. Обрані одиниці виміру.\n4. Для ручної ціни вкажіть число більше 0 грн (або оберіть «Безкоштовно»).'
                    }
                    alertTitle={'Неправильно заповнено форму'}
                />
            )}
            {confirmDeleteVisible && (
                <ConfirmDialog
                    visible={confirmDeleteVisible}
                    setVisible={setConfirmDeleteVisible}
                    confirmationText={`Видалити напій "${menuItem.name}" із меню?`}
                    trueOptionText="Видалити"
                    falseOptionText="Ні"
                    callback={() => {
                        onRemoveMenuItem(menuItem.id);
                        setIsVisible(false);
                    }}
                />
            )}
        </>
    );
};

export default MenuItemDialog;

const styles = StyleSheet.create({
    dialogWindow: {
        width: '94%',
        maxWidth: 620,
        borderRadius: 16,
        padding: 20,
        gap: 12,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    dialogWindowCompact: {
        width: '94%',
        padding: 14,
        gap: 10,
    },
    dialogTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 20,
        color: T.textPrimary,
    },
    topSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        width: '100%',
    },
    photoWrap: {
        position: 'relative',
    },
    removePhotoBtn: {
        position: 'absolute',
        top: -6,
        right: -6,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: T.danger,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: T.surface,
    },
    photo: {
        width: 80,
        height: 80,
        borderRadius: 12,
    },
    photoCompact: {
        width: 64,
        height: 64,
    },
    photoEmpty: {
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
    },
    photoHint: {
        fontFamily: T.fontSans,
        fontSize: 11,
        color: T.textMuted,
    },
    label: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
    },
    nameInput: {
        width: '100%',
        minWidth: 0,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontFamily: T.fontSans,
        fontSize: 15,
        color: T.textPrimary,
    },
    pricingSection: {
        width: '100%',
        gap: 8,
    },
    pricingSegmented: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.bg,
        borderRadius: 10,
        padding: 3,
        gap: 3,
        borderWidth: 1,
        borderColor: T.border,
    },
    pricingSegBtn: {
        flex: 1,
        paddingVertical: 8,
        paddingHorizontal: 8,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pricingSegBtnActive: {
        backgroundColor: T.accent,
    },
    pricingSegText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
        color: T.textSecondary,
    },
    pricingSegTextActive: {
        color: T.accentText,
        fontWeight: '700',
    },
    manualPriceRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        paddingRight: 12,
    },
    manualPriceInput: {
        flex: 1,
        minWidth: 0,
        paddingHorizontal: 12,
        paddingVertical: 9,
        fontFamily: T.fontSans,
        fontSize: 15,
        color: T.textPrimary,
    },
    manualPriceCurrency: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textMuted,
    },
    pricingHint: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        lineHeight: 16,
    },
    ingHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        width: '100%',
        marginTop: 2,
    },
    sectionTitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.textPrimary,
    },
    addIngBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: T.accentSoft,
    },
    addIngBtnText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '700',
        color: T.accent,
    },
    colHeader: {
        fontFamily: T.fontSans,
        fontWeight: '600',
        textAlign: 'center',
        fontSize: 11,
        color: T.textMuted,
    },
    textRow: {
        flexDirection: 'row',
        alignItems: 'center',
        width: '100%',
        gap: 6,
    },
    ingredientScroll: {
        width: '100%',
    },
    emptyIng: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        textAlign: 'center',
        paddingVertical: 44,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        width: '100%',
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
    actionsRow: {
        flexDirection: 'row',
        gap: 10,
        width: '100%',
        marginTop: 4,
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
