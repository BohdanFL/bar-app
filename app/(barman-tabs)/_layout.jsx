import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from '../../Firebase/firebaseConfig';
import useBarStore from '../../state';
import useSessionStore from '../../state/sessionStore';
import useResponsive from '../../hooks/useResponsive';
import { BARMAN_THEME as T } from '../../constants/barmanTheme';
import { getOrderStatus } from '../../Components/Order';
import ConfirmDialog from '../../Components/ConfirmDialog';

const TAB_ITEMS = [
    { name: 'orders', label: 'Замовлення', icon: 'receipt-outline', activeIcon: 'receipt' },
    { name: 'menu', label: 'Меню', icon: 'wine-outline', activeIcon: 'wine' },
    { name: 'storage', label: 'Сховище', icon: 'cube-outline', activeIcon: 'cube' },
];

const BarmanHeaderBar = ({ state, navigation }) => {
    const { isDesktop } = useResponsive();
    const { orders } = useBarStore();
    const { signOutBarman, barmanFullEmail } = useSessionStore();
    const [copiedLink, setCopiedLink] = useState(false);
    const [confirmSignOutVisible, setConfirmSignOutVisible] = useState(false);

    const activeOrdersCount = useMemo(
        () =>
            orders.filter((o) => {
                const st = getOrderStatus(o);
                return st === 'pending' || st === 'preparing';
            }).length,
        [orders]
    );

    const roomName = (barmanFullEmail || '').replace('@barapp.com', '');
    const activeRouteName = state.routes[state.index]?.name;

    const handleCopyGuestLink = async () => {
        if (Platform.OS !== 'web' || !roomName) return;
        const url = `${window.location.origin}/guest_name_page?room=${encodeURIComponent(
            roomName
        )}`;
        try {
            await navigator.clipboard.writeText(url);
            setCopiedLink(true);
            setTimeout(() => setCopiedLink(false), 2500);
        } catch (err) {
            console.error('Failed to copy link:', err);
        }
    };

    const handleSignOut = async () => {
        await signOutBarman();
        router.replace('/');
    };

    return (
        <SafeAreaView edges={['top']} style={styles.headerOuter}>
            <View
                style={[
                    styles.headerInner,
                    !isDesktop && styles.headerInnerMobile,
                ]}>
                <View style={styles.brandRow}>
                    <View style={styles.brandMark}>
                        <Ionicons name="wine" size={18} color={T.accentText} />
                    </View>
                    <View>
                        <Text style={styles.brandTitle} numberOfLines={1}>
                            {roomName || 'Бармен'}
                        </Text>
                        <Text style={styles.brandSubtitle}>Панель бармена</Text>
                    </View>
                </View>

                {isDesktop && (
                    <View style={styles.navPills}>
                        {TAB_ITEMS.map((item) => {
                            const isFocused = activeRouteName === item.name;
                            return (
                                <Pressable
                                    key={item.name}
                                    style={({ pressed }) => [
                                        styles.navPill,
                                        isFocused && styles.navPillActive,
                                        pressed && !isFocused && styles.navPillPressed,
                                    ]}
                                    onPress={() => navigation.navigate(item.name)}>
                                    <Ionicons
                                        name={isFocused ? item.activeIcon : item.icon}
                                        size={17}
                                        color={isFocused ? T.accentText : T.textSecondary}
                                    />
                                    <Text
                                        style={[
                                            styles.navPillText,
                                            isFocused && styles.navPillTextActive,
                                        ]}>
                                        {item.label}
                                    </Text>
                                    {item.name === 'orders' && activeOrdersCount > 0 && (
                                        <View
                                            style={[
                                                styles.badge,
                                                isFocused && styles.badgeOnActive,
                                            ]}>
                                            <Text
                                                style={[
                                                    styles.badgeText,
                                                    isFocused && styles.badgeTextOnActive,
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
                    {Platform.OS === 'web' && !!roomName && (
                        <Pressable
                            style={({ pressed }) => [
                                styles.actionBtn,
                                copiedLink && styles.actionBtnSuccess,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={handleCopyGuestLink}>
                            <Ionicons
                                name={copiedLink ? 'checkmark' : 'link-outline'}
                                size={16}
                                color={copiedLink ? T.status.ready.text : T.textPrimary}
                            />
                            {isDesktop && (
                                <Text
                                    style={[
                                        styles.actionBtnText,
                                        copiedLink && { color: T.status.ready.text },
                                    ]}>
                                    {copiedLink ? 'Скопійовано' : 'Посилання гостям'}
                                </Text>
                            )}
                        </Pressable>
                    )}

                    <Pressable
                        style={({ pressed }) => [
                            styles.actionBtn,
                            styles.logoutBtn,
                            pressed && { opacity: 0.85 },
                        ]}
                        onPress={() => setConfirmSignOutVisible(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Вийти">
                        <MaterialCommunityIcons
                            name="logout"
                            size={16}
                            color={T.status.cancelled.text}
                        />
                        {isDesktop && (
                            <Text
                                style={[
                                    styles.actionBtnText,
                                    { color: T.status.cancelled.text },
                                ]}>
                                Вийти
                            </Text>
                        )}
                    </Pressable>
                </View>
            </View>

            {!isDesktop && (
                <View style={styles.mobileTabs}>
                    {TAB_ITEMS.map((item) => {
                        const isFocused = activeRouteName === item.name;
                        return (
                            <Pressable
                                key={item.name}
                                style={[
                                    styles.mobileTab,
                                    isFocused && styles.mobileTabActive,
                                ]}
                                onPress={() => navigation.navigate(item.name)}>
                                <View style={styles.mobileTabIconWrap}>
                                    <Ionicons
                                        name={
                                            isFocused
                                                ? item.activeIcon
                                                : item.icon
                                        }
                                        size={19}
                                        color={
                                            isFocused
                                                ? T.accent
                                                : T.textSecondary
                                        }
                                    />
                                    {item.name === 'orders' &&
                                        activeOrdersCount > 0 && (
                                            <View style={styles.mobileBadge}>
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
                                        isFocused && styles.mobileTabTextActive,
                                    ]}
                                    numberOfLines={1}>
                                    {item.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            )}
            {confirmSignOutVisible && (
                <ConfirmDialog
                    visible={confirmSignOutVisible}
                    setVisible={setConfirmSignOutVisible}
                    confirmationText="Вийти з акаунту бармена?"
                    trueOptionText="Вийти"
                    falseOptionText="Залишитись"
                    callback={handleSignOut}
                />
            )}
        </SafeAreaView>
    );
};

const TabLayout = () => {
    const {
        subscribeToBarmanOrders,
        subscribeToMenu,
        subscribeToStorage,
    } = useBarStore();

    useEffect(() => {
        let unsubOrders = () => {};
        let unsubMenu = () => {};
        let unsubStorage = () => {};

        const unsubAuth = onAuthStateChanged(auth, (user) => {
            unsubOrders();
            unsubMenu();
            unsubStorage();

            if (user) {
                unsubOrders = subscribeToBarmanOrders();
                unsubMenu = subscribeToMenu(false);
                unsubStorage = subscribeToStorage(false);
            }
        });

        return () => {
            unsubAuth();
            unsubOrders();
            unsubMenu();
            unsubStorage();
        };
    }, []);

    return (
        <Tabs
            tabBar={(props) => <BarmanHeaderBar {...props} />}
            screenOptions={{
                headerShown: false,
                tabBarPosition: 'top',
                sceneStyle: { backgroundColor: T.bg },
            }}>
            <Tabs.Screen name="orders" options={{ title: 'Замовлення' }} />
            <Tabs.Screen name="menu" options={{ title: 'Меню' }} />
            <Tabs.Screen name="storage" options={{ title: 'Сховище' }} />
        </Tabs>
    );
};

export default TabLayout;

const styles = StyleSheet.create({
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
    },
    brandMark: {
        width: 34,
        height: 34,
        borderRadius: 10,
        backgroundColor: T.accent,
        alignItems: 'center',
        justifyContent: 'center',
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
    actionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 9,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
    },
    actionBtnSuccess: {
        backgroundColor: T.status.ready.bg,
        borderColor: T.status.ready.border,
    },
    logoutBtn: {
        backgroundColor: T.dangerSoft,
        borderColor: T.status.cancelled.border,
    },
    actionBtnText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textPrimary,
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
});
