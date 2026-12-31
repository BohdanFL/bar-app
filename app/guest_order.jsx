import { useState, useEffect, useMemo } from 'react';
import {
    StyleSheet,
    View,
    Text,
    ActivityIndicator,
    ScrollView,
    Pressable,
    TextInput,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import useBarStore from '../state';
import useSessionStore from '../state/sessionStore';
import useResponsive from '../hooks/useResponsive';
import ConfirmDialog from '../Components/ConfirmDialog';
import { calculateDrinkInfo, formatPriceRange } from '../utils/drinkPricing';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const GuestOrder = () => {
    const { isDesktop } = useResponsive();

    const [quantity, setQuantity] = useState(1);
    const [comment, setComment] = useState('');
    const [confirmationText, setConfirmationText] = useState('');
    const [showConfirmation, setShowConfirmation] = useState(false);
    const [showSuccessfullDialog, setShowSuccessfullDialog] = useState(false);
    const [submitError, setSubmitError] = useState('');

    const {
        menu,
        storage,
        barmanEmail,
        isStorageLoaded,
        isMenuLoaded,
        subscribeToStorage,
        subscribeToMenu,
        addOrder,
        guestUsername,
    } = useBarStore();
    const {
        guestSessionActive,
        guestUsername: sessionUsername,
        barmanEmail: sessionRoom,
        addLocalGuestOrder,
    } = useSessionStore();

    const params = useLocalSearchParams();

    useEffect(() => {
        if (!guestSessionActive) {
            router.replace('/');
        }
    }, [guestSessionActive]);

    useEffect(() => {
        if (!barmanEmail) return;
        const unsubStorage = subscribeToStorage(true);
        const unsubMenu = subscribeToMenu(true);
        return () => {
            unsubStorage();
            unsubMenu();
        };
    }, [barmanEmail]);

    const currentDrink = useMemo(() => {
        if (params.id) {
            const byId = menu.find(
                (item) => String(item.id) === String(params.id)
            );
            if (byId) return byId;
        }
        if (params.index !== undefined) {
            const idx = parseInt(params.index, 10);
            if (!isNaN(idx) && menu[idx]) return menu[idx];
        }
        return null;
    }, [menu, params.id, params.index]);

    const drinkInfo = useMemo(
        () => calculateDrinkInfo(currentDrink, storage),
        [currentDrink, storage]
    );

    const totalMinPrice = drinkInfo.isFree
        ? 0
        : Math.round(drinkInfo.minPrice * quantity);
    const totalMaxPrice = drinkInfo.isFree
        ? 0
        : Math.round(drinkInfo.maxPrice * quantity);
    const totalPriceText = drinkInfo.isFree
        ? 'Безкоштовно'
        : formatPriceRange(totalMinPrice, totalMaxPrice);
    const isPriceRange =
        drinkInfo.isAvailable &&
        !drinkInfo.isFree &&
        totalMaxPrice > 0 &&
        totalMinPrice !== totalMaxPrice;

    const onAddOrder = async () => {
        if (!currentDrink || !drinkInfo.isAvailable) return;
        setSubmitError('');
        const now = new Date();
        const trimmedComment = comment.trim();
        const effectiveRoom = barmanEmail || sessionRoom;

        const orderPayload = {
            id: Date.now(),
            orderName: currentDrink.name,
            quantity,
            ...(trimmedComment ? { comment: trimmedComment } : {}),
            date: now.toISOString().split('T')[0],
            time: now.toTimeString().split(' ')[0],
            price: totalPriceText,
            minPrice: totalMinPrice,
            maxPrice: totalMaxPrice,
            clientName: guestUsername || sessionUsername,
            status: 'pending',
            archieved: false,
        };

        const createdId = await addOrder(orderPayload, effectiveRoom);

        if (!createdId) {
            setSubmitError(
                'Не вдалося надіслати замовлення. Перевірте з’єднання та спробуйте ще раз.'
            );
            return;
        }

        addLocalGuestOrder({ ...orderPayload, id: createdId }, effectiveRoom);
        setShowSuccessfullDialog(true);
    };

    const handleBack = () => {
        if (router.canGoBack()) router.back();
        else router.replace('/guest');
    };

    const handleOrderPress = () => {
        if (!drinkInfo.isAvailable) return;
        setSubmitError('');
        const text = `Замовити «${currentDrink.name}»${
            quantity > 1 ? ` × ${quantity}` : ''
        } (${totalPriceText})?`;
        setConfirmationText(text);
        setShowConfirmation(true);
    };

    const renderStepper = () => (
        <View style={styles.stepper}>
            <Pressable
                style={({ pressed }) => [
                    styles.stepBtn,
                    quantity <= 1 && styles.stepBtnDisabled,
                    pressed && quantity > 1 && { opacity: 0.8 },
                ]}
                disabled={quantity <= 1}
                accessibilityRole="button"
                accessibilityLabel="Зменшити кількість"
                onPress={() => setQuantity((q) => Math.max(1, q - 1))}>
                <Ionicons
                    name="remove"
                    size={18}
                    color={quantity <= 1 ? T.textMuted : T.textPrimary}
                />
            </Pressable>
            <Text style={styles.quantityValue}>{quantity}</Text>
            <Pressable
                style={({ pressed }) => [
                    styles.stepBtn,
                    quantity >= 10 && styles.stepBtnDisabled,
                    pressed && quantity < 10 && { opacity: 0.8 },
                ]}
                disabled={quantity >= 10}
                accessibilityRole="button"
                accessibilityLabel="Збільшити кількість"
                onPress={() => setQuantity((q) => Math.min(10, q + 1))}>
                <Ionicons
                    name="add"
                    size={18}
                    color={quantity >= 10 ? T.textMuted : T.textPrimary}
                />
            </Pressable>
        </View>
    );

    const showMobileStickyBar =
        !isDesktop &&
        isStorageLoaded &&
        isMenuLoaded &&
        !!currentDrink &&
        drinkInfo.isAvailable;

    return (
        <View style={styles.window}>
            <SafeAreaView edges={['top']} style={styles.topBarOuter}>
                <View
                    style={[
                        styles.topBarInner,
                        isDesktop && styles.topBarInnerDesktop,
                    ]}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.backButton,
                            pressed && { opacity: 0.8 },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel="Повернутись до меню"
                        onPress={handleBack}>
                        <Ionicons
                            name="arrow-back"
                            size={17}
                            color={T.textPrimary}
                        />
                        <Text style={styles.backButtonText}>До меню</Text>
                    </Pressable>
                </View>
            </SafeAreaView>

            {!isStorageLoaded || !isMenuLoaded ? (
                <View style={styles.centerState}>
                    <ActivityIndicator size="large" color={T.accent} />
                </View>
            ) : !currentDrink ? (
                <View style={styles.centerState}>
                    <View style={styles.emptyIconWrap}>
                        <Ionicons
                            name="wine-outline"
                            size={30}
                            color={T.textMuted}
                        />
                    </View>
                    <Text style={styles.emptyTitle}>Напій не знайдено</Text>
                    <Text style={styles.emptySubtitle}>
                        Можливо, бармен прибрав його з меню.
                    </Text>
                    <Pressable
                        style={({ pressed }) => [
                            styles.orderBtn,
                            styles.emptyBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        accessibilityRole="button"
                        onPress={() => router.replace('/guest')}>
                        <Text style={styles.orderBtnText}>
                            Повернутись до меню
                        </Text>
                    </Pressable>
                </View>
            ) : (
                <>
                    <ScrollView
                        contentContainerStyle={[
                            styles.scrollContent,
                            !isDesktop && styles.scrollContentMobile,
                            showMobileStickyBar && styles.scrollWithSticky,
                        ]}
                        style={styles.scroll}
                        keyboardShouldPersistTaps="handled">
                        <View
                            style={[
                                styles.layout,
                                isDesktop && styles.layoutDesktop,
                            ]}>
                            <View
                                style={[
                                    styles.photoColumn,
                                    isDesktop && styles.photoColumnDesktop,
                                ]}>
                                <View
                                    style={[
                                        styles.photoFrame,
                                        !isDesktop && styles.photoFrameMobile,
                                    ]}>
                                    {currentDrink.image ? (
                                        <Image
                                            style={styles.photo}
                                            source={currentDrink.image}
                                            accessibilityLabel={
                                                currentDrink.name
                                            }
                                            contentFit="cover"
                                            transition={300}
                                        />
                                    ) : (
                                        <View
                                            style={[
                                                styles.photo,
                                                styles.noPhoto,
                                            ]}>
                                            <Ionicons
                                                name="wine-outline"
                                                size={44}
                                                color={T.textMuted}
                                            />
                                            <Text style={styles.noPhotoText}>
                                                Без фото
                                            </Text>
                                        </View>
                                    )}
                                </View>

                                <View
                                    style={[
                                        styles.availabilityBadge,
                                        drinkInfo.isAvailable
                                            ? styles.availabilityReady
                                            : styles.availabilityMissing,
                                    ]}>
                                    <Ionicons
                                        name={
                                            drinkInfo.isAvailable
                                                ? 'checkmark-circle'
                                                : 'alert-circle'
                                        }
                                        size={16}
                                        color={
                                            drinkInfo.isAvailable
                                                ? T.status.ready.text
                                                : T.status.cancelled.text
                                        }
                                    />
                                    <Text
                                        style={[
                                            styles.availabilityText,
                                            {
                                                color: drinkInfo.isAvailable
                                                    ? T.status.ready.text
                                                    : T.status.cancelled.text,
                                            },
                                        ]}>
                                        {drinkInfo.isAvailable
                                            ? 'Усі обов’язкові інгредієнти в наявності'
                                            : `Бракує: ${drinkInfo.missingIngredients.join(
                                                  ', '
                                              )}`}
                                    </Text>
                                </View>
                            </View>

                            <View
                                style={[
                                    styles.detailsCard,
                                    isDesktop && styles.detailsCardDesktop,
                                ]}>
                                <View style={styles.titleBlock}>
                                    <Text
                                        style={[
                                            styles.beverageName,
                                            isDesktop &&
                                                styles.beverageNameDesktop,
                                        ]}
                                        accessibilityRole="header">
                                        {currentDrink.name}
                                    </Text>

                                    <View style={styles.metaStrip}>
                                        <View style={styles.metaPill}>
                                            <Text style={styles.metaPillLabel}>
                                                Об’єм
                                            </Text>
                                            <Text style={styles.metaPillValue}>
                                                {drinkInfo.volume > 0
                                                    ? `${drinkInfo.volume} мл`
                                                    : '—'}
                                            </Text>
                                        </View>

                                        <View style={styles.metaDivider} />

                                        <View style={styles.metaPill}>
                                            <Text style={styles.metaPillLabel}>
                                                Вартість
                                                {drinkInfo.isAvailable &&
                                                !drinkInfo.isFree &&
                                                quantity > 1
                                                    ? ` (×${quantity})`
                                                    : ''}
                                            </Text>
                                            <Text
                                                style={[
                                                    styles.metaPillValue,
                                                    !drinkInfo.isAvailable
                                                        ? styles.metaUnavailable
                                                        : drinkInfo.isFree
                                                          ? styles.metaFree
                                                          : styles.metaPrice,
                                                ]}>
                                                {drinkInfo.isAvailable
                                                    ? totalPriceText
                                                    : 'Недоступно'}
                                            </Text>
                                        </View>
                                    </View>

                                    {isPriceRange && (
                                        <Text style={styles.priceHint}>
                                            Діапазон залежить від обраної марки
                                            алкоголю на барі.
                                        </Text>
                                    )}
                                </View>

                                {drinkInfo.ingredientDetails.length > 0 && (
                                    <View style={styles.section}>
                                        <Text style={styles.sectionLabel}>
                                            Склад
                                        </Text>
                                        <View style={styles.ingredientsBox}>
                                            {drinkInfo.ingredientDetails.map(
                                                (ing, idx) => (
                                                    <View
                                                        key={ing.id ?? idx}
                                                        style={[
                                                            styles.ingredientRow,
                                                            idx > 0 &&
                                                                styles.ingredientRowBorder,
                                                        ]}>
                                                        <View
                                                            style={
                                                                styles.ingredientLeft
                                                            }>
                                                            {ing.status ===
                                                            'available' ? (
                                                                <Ionicons
                                                                    name="checkmark-circle"
                                                                    size={16}
                                                                    color={
                                                                        T.status
                                                                            .ready
                                                                            .text
                                                                    }
                                                                />
                                                            ) : ing.status ===
                                                              'missing' ? (
                                                                <Ionicons
                                                                    name="alert-circle"
                                                                    size={16}
                                                                    color={
                                                                        T.status
                                                                            .cancelled
                                                                            .text
                                                                    }
                                                                />
                                                            ) : (
                                                                <Ionicons
                                                                    name="ellipse"
                                                                    size={7}
                                                                    color={
                                                                        T.textMuted
                                                                    }
                                                                    style={{
                                                                        marginHorizontal: 4,
                                                                    }}
                                                                />
                                                            )}
                                                            <Text
                                                                style={[
                                                                    styles.ingredientName,
                                                                    ing.status ===
                                                                        'missing' &&
                                                                        styles.ingredientMissing,
                                                                ]}>
                                                                {ing.name}
                                                                {ing.status ===
                                                                'missing'
                                                                    ? ' (немає)'
                                                                    : ing.status ===
                                                                      'optional'
                                                                    ? ' (дод.)'
                                                                    : ''}
                                                            </Text>
                                                        </View>
                                                        <Text
                                                            style={
                                                                styles.ingredientQty
                                                            }>
                                                            {ing.quantity}{' '}
                                                            {ing.units}
                                                        </Text>
                                                    </View>
                                                )
                                            )}
                                        </View>
                                    </View>
                                )}

                                {drinkInfo.isAvailable ? (
                                    <>
                                        {isDesktop && (
                                            <View style={styles.quantityRow}>
                                                <Text
                                                    style={styles.sectionLabel}>
                                                    Кількість
                                                </Text>
                                                {renderStepper()}
                                            </View>
                                        )}

                                        <View style={styles.section}>
                                            <View style={styles.labelRow}>
                                                <Text
                                                    style={styles.sectionLabel}>
                                                    Коментар для бармена
                                                    (необов’язково)
                                                </Text>
                                                {comment.length > 0 && (
                                                    <Text
                                                        style={
                                                            styles.charCount
                                                        }>
                                                        {comment.length}/120
                                                    </Text>
                                                )}
                                            </View>
                                            <TextInput
                                                style={styles.commentInput}
                                                value={comment}
                                                onChangeText={setComment}
                                                placeholder="Напр.: без льоду, менше солодкого..."
                                                placeholderTextColor={
                                                    T.textMuted
                                                }
                                                accessibilityLabel="Коментар для бармена"
                                                returnKeyType="done"
                                                maxLength={120}
                                            />
                                        </View>

                                        {!!submitError && (
                                            <View style={styles.errorBanner}>
                                                <Ionicons
                                                    name="alert-circle-outline"
                                                    size={18}
                                                    color={
                                                        T.status.cancelled.text
                                                    }
                                                />
                                                <Text
                                                    style={
                                                        styles.errorBannerText
                                                    }>
                                                    {submitError}
                                                </Text>
                                            </View>
                                        )}

                                        {isDesktop && (
                                            <Pressable
                                                style={({ pressed }) => [
                                                    styles.orderBtn,
                                                    pressed && {
                                                        opacity: 0.88,
                                                    },
                                                ]}
                                                accessibilityRole="button"
                                                onPress={handleOrderPress}>
                                                <Text
                                                    style={styles.orderBtnText}>
                                                    Замовити · {totalPriceText}
                                                </Text>
                                                <Ionicons
                                                    name="arrow-forward"
                                                    size={18}
                                                    color={T.accentText}
                                                />
                                            </Pressable>
                                        )}
                                    </>
                                ) : (
                                    <View style={styles.unavailableNotice}>
                                        <Text
                                            style={
                                                styles.unavailableNoticeTitle
                                            }>
                                            Зараз неможливо замовити
                                        </Text>
                                        <Text
                                            style={
                                                styles.unavailableNoticeDesc
                                            }>
                                            На барі закінчились обов’язкові
                                            інгредієнти для цього напою. Оберіть
                                            інший коктейль у меню.
                                        </Text>
                                        <Pressable
                                            style={({ pressed }) => [
                                                styles.secondaryBackBtn,
                                                pressed && { opacity: 0.85 },
                                            ]}
                                            accessibilityRole="button"
                                            onPress={handleBack}>
                                            <Ionicons
                                                name="arrow-back"
                                                size={16}
                                                color={T.textPrimary}
                                            />
                                            <Text
                                                style={
                                                    styles.secondaryBackBtnText
                                                }>
                                                Повернутись до меню
                                            </Text>
                                        </Pressable>
                                    </View>
                                )}
                            </View>
                        </View>
                    </ScrollView>

                    {showMobileStickyBar && (
                        <SafeAreaView
                            edges={['bottom']}
                            style={styles.stickyBarOuter}>
                            <View style={styles.stickyBarInner}>
                                {renderStepper()}
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.stickyOrderBtn,
                                        pressed && { opacity: 0.88 },
                                    ]}
                                    accessibilityRole="button"
                                    onPress={handleOrderPress}>
                                    <Text
                                        style={styles.orderBtnText}
                                        numberOfLines={1}>
                                        Замовити · {totalPriceText}
                                    </Text>
                                    <Ionicons
                                        name="arrow-forward"
                                        size={17}
                                        color={T.accentText}
                                    />
                                </Pressable>
                            </View>
                        </SafeAreaView>
                    )}
                </>
            )}

            {showConfirmation && (
                <ConfirmDialog
                    visible={showConfirmation}
                    setVisible={setShowConfirmation}
                    confirmationText={confirmationText}
                    trueOptionText={'Так'}
                    falseOptionText={'Ні'}
                    callback={onAddOrder}
                />
            )}

            {showSuccessfullDialog && (
                <ConfirmDialog
                    visible={showSuccessfullDialog}
                    setVisible={setShowSuccessfullDialog}
                    confirmationText={`Замовлення «${currentDrink?.name || ''}» прийняте! Бармен уже бачить його в черзі.`}
                    trueOptionText={'Мої замовлення'}
                    falseOptionText={'До меню'}
                    onCancel={() => router.replace('/guest')}
                    callback={() => {
                        router.replace({
                            pathname: '/guest',
                            params: { tab: 'orders' },
                        });
                    }}
                />
            )}
        </View>
    );
};

export default GuestOrder;

const styles = StyleSheet.create({
    window: {
        flex: 1,
        backgroundColor: T.bg,
    },
    topBarOuter: {
        width: '100%',
        backgroundColor: T.surface,
        borderBottomWidth: 1,
        borderBottomColor: T.border,
        alignItems: 'center',
    },
    topBarInner: {
        width: '100%',
        maxWidth: 480,
        paddingHorizontal: 16,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
    },
    topBarInnerDesktop: {
        maxWidth: 968,
        paddingHorizontal: 24,
        paddingVertical: 12,
    },
    backButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 40,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 9,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
    },
    backButtonText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textPrimary,
    },
    centerState: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        gap: 12,
    },
    emptyIconWrap: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    emptyTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 22,
        color: T.textPrimary,
        textAlign: 'center',
    },
    emptySubtitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
        textAlign: 'center',
    },
    emptyBtn: {
        marginTop: 8,
        paddingHorizontal: 22,
        width: 'auto',
    },
    scroll: {
        flex: 1,
        width: '100%',
    },
    scrollContent: {
        flexGrow: 1,
        alignItems: 'center',
        paddingHorizontal: 24,
        paddingTop: 28,
        paddingBottom: 48,
    },
    scrollContentMobile: {
        paddingHorizontal: 16,
        paddingTop: 16,
    },
    scrollWithSticky: {
        paddingBottom: 28,
    },
    layout: {
        width: '100%',
        maxWidth: 480,
        alignItems: 'center',
        gap: 18,
    },
    layoutDesktop: {
        maxWidth: 920,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 32,
    },
    photoColumn: {
        width: '100%',
        alignItems: 'center',
        gap: 12,
    },
    photoColumnDesktop: {
        width: 340,
        maxWidth: 340,
    },
    photoFrame: {
        width: '100%',
        aspectRatio: 1,
        borderRadius: 18,
        overflow: 'hidden',
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    photoFrameMobile: {
        maxWidth: 260,
    },
    photo: {
        width: '100%',
        height: '100%',
    },
    noPhoto: {
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    noPhotoText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
    },
    availabilityBadge: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 12,
        borderWidth: 1,
    },
    availabilityReady: {
        backgroundColor: T.status.ready.bg,
        borderColor: T.status.ready.border,
    },
    availabilityMissing: {
        backgroundColor: T.status.cancelled.bg,
        borderColor: T.status.cancelled.border,
    },
    availabilityText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        flexShrink: 1,
        textAlign: 'center',
    },
    detailsCard: {
        width: '100%',
        backgroundColor: T.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: T.borderStrong,
        padding: 18,
        gap: 18,
    },
    detailsCardDesktop: {
        flex: 1,
        padding: 24,
    },
    titleBlock: {
        gap: 12,
    },
    beverageName: {
        fontFamily: T.fontDisplay,
        fontSize: 25,
        color: T.textPrimary,
        lineHeight: 31,
    },
    beverageNameDesktop: {
        fontSize: 30,
        lineHeight: 36,
    },
    metaStrip: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.bg,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: T.border,
        paddingVertical: 12,
        paddingHorizontal: 14,
    },
    metaPill: {
        flex: 1,
        gap: 3,
    },
    metaDivider: {
        width: 1,
        height: 28,
        backgroundColor: T.border,
        marginHorizontal: 14,
    },
    metaPillLabel: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    metaPillValue: {
        fontFamily: T.fontSans,
        fontSize: 17,
        fontWeight: '700',
        color: T.textPrimary,
        fontVariant: ['tabular-nums'],
    },
    metaPrice: {
        color: T.accent,
    },
    metaFree: {
        color: T.status.ready.text,
    },
    metaUnavailable: {
        fontSize: 14,
        color: T.status.cancelled.text,
    },
    priceHint: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        lineHeight: 17,
    },
    section: {
        width: '100%',
        gap: 8,
    },
    labelRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    sectionLabel: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
    },
    charCount: {
        fontFamily: T.fontSans,
        fontSize: 11,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    ingredientsBox: {
        backgroundColor: T.bg,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: T.border,
        paddingHorizontal: 14,
        paddingVertical: 4,
    },
    ingredientRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        paddingVertical: 9,
    },
    ingredientRowBorder: {
        borderTopWidth: 1,
        borderTopColor: T.border,
    },
    ingredientLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        flex: 1,
        minWidth: 0,
    },
    ingredientName: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textPrimary,
        flexShrink: 1,
    },
    ingredientMissing: {
        color: T.status.cancelled.text,
    },
    ingredientQty: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    quantityRow: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
    },
    stepper: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.bg,
        borderRadius: 11,
        borderWidth: 1,
        borderColor: T.borderStrong,
        padding: 3,
        gap: 6,
    },
    stepBtn: {
        width: 40,
        height: 40,
        borderRadius: 8,
        backgroundColor: T.surfaceElevated,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepBtnDisabled: {
        opacity: 0.45,
    },
    quantityValue: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        minWidth: 26,
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    commentInput: {
        width: '100%',
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textPrimary,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: T.status.cancelled.bg,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
        borderRadius: 11,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    errorBannerText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.status.cancelled.text,
        lineHeight: 18,
    },
    orderBtn: {
        width: '100%',
        minHeight: 48,
        backgroundColor: T.accent,
        paddingVertical: 13,
        paddingHorizontal: 20,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 2,
    },
    orderBtnText: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.accentText,
        fontVariant: ['tabular-nums'],
    },
    unavailableNotice: {
        backgroundColor: T.bg,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
        padding: 16,
        gap: 8,
    },
    unavailableNoticeTitle: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.status.cancelled.text,
    },
    unavailableNoticeDesc: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textSecondary,
        lineHeight: 19,
    },
    secondaryBackBtn: {
        marginTop: 6,
        minHeight: 42,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        borderRadius: 10,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingHorizontal: 16,
        paddingVertical: 10,
    },
    secondaryBackBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    stickyBarOuter: {
        width: '100%',
        backgroundColor: T.surface,
        borderTopWidth: 1,
        borderTopColor: T.borderStrong,
    },
    stickyBarInner: {
        width: '100%',
        paddingHorizontal: 14,
        paddingVertical: 10,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    stickyOrderBtn: {
        flex: 1,
        minHeight: 48,
        backgroundColor: T.accent,
        paddingVertical: 12,
        paddingHorizontal: 14,
        borderRadius: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
});
