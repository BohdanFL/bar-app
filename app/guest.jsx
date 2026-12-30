import { useEffect, useMemo, useState } from 'react';
import {
    StyleSheet,
    View,
    Text,
    ActivityIndicator,
    ScrollView,
    TextInput,
    Pressable,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import useResponsive from '../hooks/useResponsive';
import useBarStore from '../state';
import useSessionStore from '../state/sessionStore';
import { calculateDrinkInfo } from '../utils/drinkPricing';
import { isDrinkVisibleToGuest } from '../utils/menuAvailability';
import GuestMenuCard from '../Components/GuestMenuCard';
import GuestOrdersList, {
    getEffectiveOrderStatus,
} from '../Components/GuestOrdersList';
import ConfirmDialog from '../Components/ConfirmDialog';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const GUEST_TABS = [
    {
        key: 'menu',
        label: 'Меню',
        icon: 'wine-outline',
        activeIcon: 'wine',
    },
    {
        key: 'orders',
        label: 'Мої замовлення',
        icon: 'receipt-outline',
        activeIcon: 'receipt',
    },
];

const Guest = () => {
    const { width, isDesktop } = useResponsive();
    const params = useLocalSearchParams();

    const [activeTab, setActiveTab] = useState(
        params.tab === 'orders' ? 'orders' : 'menu'
    );
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedIngredient, setSelectedIngredient] = useState('');
    const [confirmExitVisible, setConfirmExitVisible] = useState(false);

    const {
        menu,
        storage,
        guestOrders,
        guestOrdersError,
        guestOrdersMode,
        barmanEmail,
        guestUsername,
        isMenuLoaded,
        isStorageLoaded,
        isGuestOrdersLoaded,
        subscribeToMenu,
        subscribeToStorage,
        subscribeToGuestOrders,
        cancelGuestOrder,
    } = useBarStore();

    const {
        guestSessionActive,
        guestUsername: sessionUsername,
        barmanEmail: sessionRoom,
        localGuestOrders,
        removeLocalGuestOrder,
        clearGuest,
    } = useSessionStore();

    useEffect(() => {
        if (params.tab === 'orders') {
            setActiveTab('orders');
        } else if (params.tab === 'menu') {
            setActiveTab('menu');
        }
    }, [params.tab]);

    useEffect(() => {
        if (!guestSessionActive) {
            router.replace('/');
        }
    }, [guestSessionActive]);

    useEffect(() => {
        if (!barmanEmail) return;
        const unsubMenu = subscribeToMenu(true);
        const unsubStorage = subscribeToStorage(true);
        return () => {
            unsubMenu();
            unsubStorage();
        };
    }, [barmanEmail]);

    useEffect(() => {
        const effectiveRoom = barmanEmail || sessionRoom;
        const effectiveUser = guestUsername || sessionUsername;
        if (!effectiveRoom || !effectiveUser) return;

        const unsubscribe = subscribeToGuestOrders(
            effectiveRoom,
            effectiveUser
        );
        return () => unsubscribe();
    }, [barmanEmail, sessionRoom, guestUsername, sessionUsername]);

    const availableMenu = useMemo(
        () =>
            menu
                .map((drink) => ({
                    drink,
                    info: calculateDrinkInfo(drink, storage),
                }))
                .filter(({ drink, info }) =>
                    isDrinkVisibleToGuest(drink, info)
                ),
        [menu, storage]
    );

    const popularIngredients = useMemo(() => {
        const counts = new Map();
        availableMenu.forEach(({ drink }) => {
            (drink.ingredients || []).forEach((ing) => {
                if (!ing.isRequired) return;
                const clean = (ing.name || '').trim();
                if (!clean) return;
                const key = clean.toLowerCase();
                const entry = counts.get(key) || { label: clean, count: 0 };
                entry.count += 1;
                counts.set(key, entry);
            });
        });

        return Array.from(counts.values())
            .sort((a, b) => b.count - a.count)
            .slice(0, 4)
            .map((e) => e.label);
    }, [availableMenu]);

    useEffect(() => {
        if (!selectedIngredient) return;
        const target = selectedIngredient.toLowerCase();
        const stillExists = availableMenu.some(({ drink }) =>
            (drink.ingredients || []).some(
                (i) => (i.name || '').trim().toLowerCase() === target
            )
        );
        if (!stillExists) {
            setSelectedIngredient('');
        }
    }, [availableMenu, selectedIngredient]);

    const filteredMenu = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const ingFilter = selectedIngredient.toLowerCase();

        return availableMenu.filter(({ drink }) => {
            if (ingFilter) {
                const hasIng = (drink.ingredients || []).some(
                    (i) => (i.name || '').trim().toLowerCase() === ingFilter
                );
                if (!hasIng) return false;
            }

            if (q) {
                const nameMatch = (drink.name || '').toLowerCase().includes(q);
                const ingMatch = (drink.ingredients || []).some((i) =>
                    (i.name || '').toLowerCase().includes(q)
                );
                if (!nameMatch && !ingMatch) return false;
            }

            return true;
        });
    }, [availableMenu, searchQuery, selectedIngredient]);

    const isCompactList = width < 520;
    const gridColumns =
        width >= 1200 ? 4 : width >= 900 ? 3 : width >= 520 ? 2 : 1;

    const isLocalOrdersMode = guestOrdersMode === 'local';

    const displayedOrders = useMemo(() => {
        if (!isLocalOrdersMode) return guestOrders;
        const rawRoom = (barmanEmail || sessionRoom || '').trim().toLowerCase();
        const normalizedRoom = rawRoom
            ? rawRoom.includes('@')
                ? rawRoom
                : `${rawRoom}@barapp.com`
            : '';
        const normalizedUser = (guestUsername || sessionUsername || '')
            .trim()
            .toLowerCase();
        if (!normalizedRoom || !normalizedUser) return [];

        return (localGuestOrders || [])
            .filter(
                (o) =>
                    (o._room || '').toLowerCase() === normalizedRoom &&
                    (o.clientName || '').trim().toLowerCase() === normalizedUser
            )
            .sort((a, b) => {
                if (a._savedAt && b._savedAt) return b._savedAt - a._savedAt;
                const dateA = new Date(`${a.date} ${a.time}`);
                const dateB = new Date(`${b.date} ${b.time}`);
                return dateB - dateA;
            });
    }, [
        isLocalOrdersMode,
        guestOrders,
        localGuestOrders,
        barmanEmail,
        sessionRoom,
        guestUsername,
        sessionUsername,
    ]);

    const activeOrdersCount = useMemo(() => {
        if (isLocalOrdersMode) return 0;
        return displayedOrders.filter((o) => {
            const st = getEffectiveOrderStatus(o);
            return st === 'pending' || st === 'preparing';
        }).length;
    }, [displayedOrders, isLocalOrdersMode]);

    const handleCancelOrder = async (id) => {
        const ok = await cancelGuestOrder(id);
        if (ok) {
            removeLocalGuestOrder(id);
        }
        return ok;
    };

    const roomTitle = (barmanEmail || sessionRoom || '').replace(
        '@barapp.com',
        ''
    );
    const displayName = guestUsername || sessionUsername || '';

    const handleExitConfirmed = async () => {
        await clearGuest();
        router.replace('/guest_name_page');
    };

    const hasFilters = !!(searchQuery.trim() || selectedIngredient);
    const isAllActive = !hasFilters;

    const openDrink = (drinkId) => {
        router.push({
            pathname: '/guest_order',
            params: { id: drinkId },
        });
    };

    return (
        <View style={styles.screen}>
            <SafeAreaView edges={['top']} style={styles.headerOuter}>
                <View
                    style={[
                        styles.headerInner,
                        !isDesktop && styles.headerInnerMobile,
                    ]}>
                    <View style={styles.brandRow}>
                        <View style={styles.brandMark}>
                            <Ionicons
                                name="wine"
                                size={18}
                                color={T.accentText}
                            />
                        </View>
                        <View style={styles.brandTextWrap}>
                            <Text style={styles.brandTitle} numberOfLines={1}>
                                {roomTitle ? `Бар «${roomTitle}»` : 'Меню'}
                            </Text>
                            {!!displayName && (
                                <Text
                                    style={styles.brandSubtitle}
                                    numberOfLines={1}>
                                    Гість: {displayName}
                                </Text>
                            )}
                        </View>
                    </View>

                    {isDesktop && (
                        <View
                            style={styles.navPills}
                            accessibilityRole="tablist">
                            {GUEST_TABS.map((tab) => {
                                const isFocused = activeTab === tab.key;
                                return (
                                    <Pressable
                                        key={tab.key}
                                        style={({ pressed }) => [
                                            styles.navPill,
                                            isFocused && styles.navPillActive,
                                            pressed &&
                                                !isFocused &&
                                                styles.navPillPressed,
                                        ]}
                                        accessibilityRole="tab"
                                        accessibilityState={{
                                            selected: isFocused,
                                        }}
                                        onPress={() => setActiveTab(tab.key)}>
                                        <Ionicons
                                            name={
                                                isFocused
                                                    ? tab.activeIcon
                                                    : tab.icon
                                            }
                                            size={17}
                                            color={
                                                isFocused
                                                    ? T.accentText
                                                    : T.textSecondary
                                            }
                                        />
                                        <Text
                                            style={[
                                                styles.navPillText,
                                                isFocused &&
                                                    styles.navPillTextActive,
                                            ]}>
                                            {tab.label}
                                        </Text>
                                        {tab.key === 'orders' &&
                                            activeOrdersCount > 0 && (
                                                <View
                                                    style={[
                                                        styles.badge,
                                                        isFocused &&
                                                            styles.badgeOnActive,
                                                    ]}>
                                                    <Text
                                                        style={[
                                                            styles.badgeText,
                                                            isFocused &&
                                                                styles.badgeTextOnActive,
                                                        ]}>
                                                        {activeOrdersCount}
                                                    </Text>
                                                </View>
                                            )}
                                    </Pressable>
                                );
                            })}
                        </View>
                    )}

                    <View style={styles.headerActions}>
                        <Pressable
                            style={({ pressed }) => [
                                styles.logoutBtn,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={() => setConfirmExitVisible(true)}
                            accessibilityRole="button"
                            accessibilityLabel="Вийти з кімнати"
                            hitSlop={6}>
                            <MaterialCommunityIcons
                                name="logout"
                                size={16}
                                color={T.status.cancelled.text}
                            />
                            {isDesktop && (
                                <Text style={styles.logoutBtnText}>Вийти</Text>
                            )}
                        </Pressable>
                    </View>
                </View>

                {!isDesktop && (
                    <View
                        style={styles.mobileTabs}
                        accessibilityRole="tablist">
                        {GUEST_TABS.map((tab) => {
                            const isFocused = activeTab === tab.key;
                            return (
                                <Pressable
                                    key={tab.key}
                                    style={[
                                        styles.mobileTab,
                                        isFocused && styles.mobileTabActive,
                                    ]}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: isFocused }}
                                    onPress={() => setActiveTab(tab.key)}>
                                    <View style={styles.mobileTabIconWrap}>
                                        <Ionicons
                                            name={
                                                isFocused
                                                    ? tab.activeIcon
                                                    : tab.icon
                                            }
                                            size={19}
                                            color={
                                                isFocused
                                                    ? T.accent
                                                    : T.textSecondary
                                            }
                                        />
                                        {tab.key === 'orders' &&
                                            activeOrdersCount > 0 && (
                                                <View
                                                    style={styles.mobileBadge}>
                                                    <Text
                                                        style={
                                                            styles.mobileBadgeText
                                                        }>
                                                        {activeOrdersCount}
                                                    </Text>
                                                </View>
                                            )}
                                    </View>
                                    <Text
                                        style={[
                                            styles.mobileTabText,
                                            isFocused &&
                                                styles.mobileTabTextActive,
                                        ]}
                                        numberOfLines={1}>
                                        {tab.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                )}
            </SafeAreaView>

            <ScrollView
                style={styles.scroll}
                contentContainerStyle={[
                    styles.scrollContent,
                    !isDesktop && styles.scrollContentMobile,
                ]}
                keyboardShouldPersistTaps="handled">
                <View style={styles.container}>
                    {activeTab === 'orders' ? (
                        <>
                            {isDesktop && (
                                <View style={styles.pageHeader}>
                                    <Text
                                        style={styles.pageTitle}
                                        accessibilityRole="header">
                                        Мої замовлення
                                    </Text>
                                    <Text style={styles.pageSubtitle}>
                                        {displayedOrders.length === 0
                                            ? 'Історія та поточні замовлення'
                                            : isLocalOrdersMode
                                              ? `Замовлень із цього пристрою: ${displayedOrders.length}`
                                              : `${activeOrdersCount} активних із ${displayedOrders.length}`}
                                    </Text>
                                </View>
                            )}
                            <GuestOrdersList
                                orders={displayedOrders}
                                menu={menu}
                                isLoaded={isGuestOrdersLoaded}
                                error={guestOrdersError}
                                isLocalOnly={isLocalOrdersMode}
                                onCancelOrder={handleCancelOrder}
                                onRepeatOrder={openDrink}
                                onGoToMenu={() => setActiveTab('menu')}
                            />
                        </>
                    ) : !isMenuLoaded || !isStorageLoaded ? (
                        <ActivityIndicator
                            size="large"
                            color={T.accent}
                            style={{ marginTop: 64 }}
                        />
                    ) : (
                        <>
                            <View style={styles.headerRow}>
                                {isDesktop && (
                                    <View>
                                        <Text
                                            style={styles.pageTitle}
                                            accessibilityRole="header">
                                            Меню
                                        </Text>
                                        <Text style={styles.pageSubtitle}>
                                            {filteredMenu.length} із{' '}
                                            {availableMenu.length} напоїв
                                        </Text>
                                    </View>
                                )}

                                <View
                                    style={[
                                        styles.searchBox,
                                        !isDesktop && styles.searchBoxMobile,
                                    ]}>
                                    <Ionicons
                                        name="search"
                                        size={16}
                                        color={T.textMuted}
                                    />
                                    <TextInput
                                        style={styles.searchInput}
                                        value={searchQuery}
                                        onChangeText={setSearchQuery}
                                        placeholder="Пошук за назвою або інгредієнтом..."
                                        placeholderTextColor={T.textMuted}
                                        accessibilityLabel="Пошук за назвою або інгредієнтом"
                                        returnKeyType="search"
                                    />
                                    {searchQuery.length > 0 && (
                                        <Pressable
                                            style={styles.clearSearchBtn}
                                            accessibilityRole="button"
                                            accessibilityLabel="Очистити пошук"
                                            hitSlop={10}
                                            onPress={() => setSearchQuery('')}>
                                            <Ionicons
                                                name="close-circle"
                                                size={18}
                                                color={T.textMuted}
                                            />
                                        </Pressable>
                                    )}
                                </View>
                            </View>

                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.chipsRow}>
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.chip,
                                        isAllActive && styles.chipActive,
                                        pressed && { opacity: 0.85 },
                                    ]}
                                    accessibilityRole="button"
                                    accessibilityState={{
                                        selected: isAllActive,
                                    }}
                                    onPress={() => {
                                        setSearchQuery('');
                                        setSelectedIngredient('');
                                    }}>
                                    <Text
                                        style={[
                                            styles.chipText,
                                            isAllActive &&
                                                styles.chipTextActive,
                                        ]}>
                                        Усі ({availableMenu.length})
                                    </Text>
                                </Pressable>

                                {popularIngredients.length > 0 && (
                                    <View style={styles.chipDivider} />
                                )}

                                {popularIngredients.map((ing) => {
                                    const active =
                                        selectedIngredient.toLowerCase() ===
                                        ing.toLowerCase();
                                    return (
                                        <Pressable
                                            key={ing}
                                            style={({ pressed }) => [
                                                styles.chip,
                                                active && styles.chipActive,
                                                pressed && { opacity: 0.85 },
                                            ]}
                                            accessibilityRole="button"
                                            accessibilityState={{
                                                selected: active,
                                            }}
                                            onPress={() =>
                                                setSelectedIngredient(
                                                    active ? '' : ing
                                                )
                                            }>
                                            <Text
                                                style={[
                                                    styles.chipText,
                                                    active &&
                                                        styles.chipTextActive,
                                                ]}>
                                                {ing}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </ScrollView>

                            {filteredMenu.length === 0 ? (
                                <View style={styles.emptyBox}>
                                    <View style={styles.emptyIconWrap}>
                                        <Ionicons
                                            name={
                                                availableMenu.length === 0
                                                    ? 'wine-outline'
                                                    : 'search-outline'
                                            }
                                            size={30}
                                            color={T.textMuted}
                                        />
                                    </View>
                                    <Text style={styles.emptyTitle}>
                                        {menu.length === 0
                                            ? 'Меню поки порожнє'
                                            : availableMenu.length === 0
                                              ? 'Зараз немає доступних напоїв'
                                              : 'Нічого не знайдено'}
                                    </Text>
                                    <Text style={styles.emptySubtitle}>
                                        {menu.length === 0
                                            ? 'Бармен ще не додав доступних напоїв до цієї кімнати.'
                                            : availableMenu.length === 0
                                              ? 'Бармен оновлює запаси інгредієнтів. Зазирніть трохи згодом.'
                                              : 'Спробуйте змінити пошуковий запит або скинути фільтри.'}
                                    </Text>
                                    {hasFilters && availableMenu.length > 0 && (
                                        <Pressable
                                            style={({ pressed }) => [
                                                styles.resetBtn,
                                                pressed && { opacity: 0.88 },
                                            ]}
                                            accessibilityRole="button"
                                            onPress={() => {
                                                setSearchQuery('');
                                                setSelectedIngredient('');
                                            }}>
                                            <Text style={styles.resetBtnText}>
                                                Скинути фільтри
                                            </Text>
                                        </Pressable>
                                    )}
                                </View>
                            ) : isCompactList ? (
                                <View style={styles.compactList}>
                                    {filteredMenu.map(({ drink, info }) => (
                                        <GuestMenuCard
                                            key={drink.id}
                                            drink={drink}
                                            drinkInfo={info}
                                            compact
                                            onPress={() => openDrink(drink.id)}
                                        />
                                    ))}
                                </View>
                            ) : (
                                <View style={styles.grid}>
                                    {filteredMenu.map(({ drink, info }) => (
                                        <View
                                            key={drink.id}
                                            style={[
                                                styles.gridItem,
                                                {
                                                    width: `${
                                                        100 / gridColumns
                                                    }%`,
                                                },
                                            ]}>
                                            <GuestMenuCard
                                                drink={drink}
                                                drinkInfo={info}
                                                onPress={() =>
                                                    openDrink(drink.id)
                                                }
                                            />
                                        </View>
                                    ))}
                                </View>
                            )}
                        </>
                    )}
                </View>
            </ScrollView>

            {confirmExitVisible && (
                <ConfirmDialog
                    visible={confirmExitVisible}
                    setVisible={setConfirmExitVisible}
                    confirmationText={`Вийти з кімнати «${roomTitle || 'бар'}»?`}
                    trueOptionText="Вийти"
                    falseOptionText="Залишитись"
                    callback={handleExitConfirmed}
                />
            )}
        </View>
    );
};

export default Guest;

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: T.bg,
    },
    headerOuter: {
        backgroundColor: T.surface,
        borderBottomWidth: 1,
        borderBottomColor: T.border,
        alignItems: 'center',
        width: '100%',
    },
    headerInner: {
        width: '100%',
        maxWidth: 1200,
        paddingHorizontal: 20,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 16,
    },
    headerInnerMobile: {
        paddingHorizontal: 14,
        paddingVertical: 10,
        gap: 10,
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minWidth: 0,
        flexShrink: 1,
    },
    brandMark: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: T.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
    brandTextWrap: {
        minWidth: 0,
        flexShrink: 1,
    },
    brandTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 17,
        color: T.textPrimary,
        letterSpacing: 0.3,
    },
    brandSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    navPills: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.bg,
        borderRadius: 12,
        padding: 4,
        gap: 4,
        borderWidth: 1,
        borderColor: T.border,
    },
    navPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        minHeight: 38,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 9,
    },
    navPillActive: {
        backgroundColor: T.accent,
    },
    navPillPressed: {
        backgroundColor: T.surfaceHover,
    },
    navPillText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textSecondary,
    },
    navPillTextActive: {
        color: T.accentText,
    },
    badge: {
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        paddingHorizontal: 6,
        backgroundColor: T.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeOnActive: {
        backgroundColor: 'rgba(20, 27, 22, 0.2)',
    },
    badgeText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '700',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    badgeTextOnActive: {
        color: T.accentText,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    logoutBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        minWidth: 40,
        minHeight: 40,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 9,
        backgroundColor: T.dangerSoft,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
    },
    logoutBtnText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.status.cancelled.text,
    },
    mobileTabs: {
        width: '100%',
        flexDirection: 'row',
        borderTopWidth: 1,
        borderTopColor: T.border,
        paddingHorizontal: 4,
    },
    mobileTab: {
        flex: 1,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 3,
        minHeight: 48,
        paddingVertical: 8,
        borderBottomWidth: 2,
        borderBottomColor: 'transparent',
    },
    mobileTabActive: {
        borderBottomColor: T.accent,
    },
    mobileTabIconWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    mobileBadge: {
        minWidth: 17,
        height: 17,
        borderRadius: 9,
        paddingHorizontal: 5,
        backgroundColor: T.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
    mobileBadgeText: {
        fontFamily: T.fontSans,
        fontSize: 10,
        fontWeight: '700',
        color: T.accentText,
        fontVariant: ['tabular-nums'],
    },
    mobileTabText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
        color: T.textSecondary,
    },
    mobileTabTextActive: {
        color: T.accent,
    },
    scroll: {
        width: '100%',
        flex: 1,
    },
    scrollContent: {
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 24,
        paddingBottom: 64,
    },
    scrollContentMobile: {
        paddingHorizontal: 14,
        paddingTop: 14,
    },
    container: {
        width: '100%',
        maxWidth: 1200,
        gap: 14,
    },
    pageHeader: {
        gap: 2,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 14,
    },
    pageTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 26,
        color: T.textPrimary,
    },
    pageSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        marginTop: 2,
        fontVariant: ['tabular-nums'],
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        paddingHorizontal: 12,
        minHeight: 42,
        gap: 8,
        minWidth: 320,
    },
    searchBoxMobile: {
        width: '100%',
        minWidth: 0,
    },
    searchInput: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textPrimary,
        paddingVertical: 8,
    },
    clearSearchBtn: {
        padding: 4,
    },
    chipsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 2,
    },
    chipDivider: {
        width: 1,
        height: 20,
        backgroundColor: T.borderStrong,
        marginHorizontal: 2,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 38,
        paddingHorizontal: 14,
        paddingVertical: 8,
        borderRadius: 999,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
    },
    chipActive: {
        backgroundColor: T.accent,
        borderColor: T.accent,
    },
    chipText: {
        color: T.textSecondary,
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        fontVariant: ['tabular-nums'],
    },
    chipTextActive: {
        color: T.accentText,
    },
    compactList: {
        width: '100%',
        gap: 10,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginHorizontal: -6,
    },
    gridItem: {
        padding: 6,
    },
    emptyBox: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 64,
        paddingHorizontal: 20,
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
        fontSize: 20,
        color: T.textPrimary,
        textAlign: 'center',
    },
    emptySubtitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
        textAlign: 'center',
        maxWidth: 320,
        lineHeight: 20,
    },
    resetBtn: {
        marginTop: 6,
        minHeight: 44,
        justifyContent: 'center',
        backgroundColor: T.accent,
        paddingHorizontal: 20,
        paddingVertical: 11,
        borderRadius: 11,
    },
    resetBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
});
