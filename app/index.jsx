import { createContext, useCallback, useEffect } from 'react';
import { Text, View, StyleSheet, Pressable } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import 'expo-router/entry';
import useBarStore from '../state';
import useSessionStore from '../state/sessionStore';
import useResponsive from '../hooks/useResponsive';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import { LATEST_VERSION } from '../constants/changelog';

const ColorPalette = require('../assets/color_palette.json');
const ColorThemeContext = createContext(ColorPalette);

const Index = () => {
    const router = useRouter();
    const { isDesktop } = useResponsive();
    const { setGuest, clearMenu } = useBarStore();

    const {
        guestSessionActive,
        guestUsername,
        barmanEmail,
        lastGuestSession,
        setGuestSession,
    } = useSessionStore();

    const quickReturnSession =
        !guestSessionActive &&
        lastGuestSession?.username &&
        lastGuestSession?.room
            ? lastGuestSession
            : null;

    const handleReturnToLastRoom = () => {
        if (!quickReturnSession) return;
        setGuest(quickReturnSession.username, quickReturnSession.room);
        setGuestSession(quickReturnSession.username, quickReturnSession.room);
        router.push('/guest');
    };

    useEffect(() => {
        if (guestSessionActive && barmanEmail) {
            setGuest(guestUsername, barmanEmail);
        }
    }, [guestSessionActive, guestUsername, barmanEmail]);

    useFocusEffect(
        useCallback(() => {
            clearMenu();
        }, [])
    );

    return (
        <View style={styles.window}>
            <View style={styles.content}>
                <View style={styles.brandBlock}>
                    <View style={styles.brandIcon}>
                        <Ionicons name="wine" size={28} color={T.accentText} />
                    </View>
                    <Text
                        style={[
                            styles.brandTitle,
                            isDesktop && styles.brandTitleDesktop,
                        ]}>
                        Притулок бармена
                    </Text>
                    <Text style={styles.subtitle}>
                        Оберіть вашу роль, щоб продовжити
                    </Text>
                </View>

                <View style={styles.rolesStack}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.roleCard,
                            styles.roleCardPrimary,
                            pressed && { opacity: 0.9 },
                        ]}
                        onPress={() => {
                            if (guestSessionActive) {
                                router.push('/guest');
                            } else {
                                router.push('/guest_name_page');
                            }
                        }}>
                        <View
                            style={[
                                styles.roleIconWrap,
                                styles.roleIconWrapPrimary,
                            ]}>
                            <Ionicons
                                name="wine-outline"
                                size={24}
                                color={T.accent}
                            />
                        </View>
                        <View style={styles.roleTextCol}>
                            <Text
                                style={[
                                    styles.roleTitle,
                                    { color: T.accentText },
                                ]}>
                                Клієнт
                            </Text>
                            <Text
                                style={[
                                    styles.roleDesc,
                                    { color: '#395134' },
                                ]}
                                numberOfLines={2}>
                                {guestSessionActive && barmanEmail
                                    ? `Продовжити у «${barmanEmail}» як ${guestUsername}`
                                    : 'Переглянути меню та зробити замовлення'}
                            </Text>
                        </View>
                        <Ionicons
                            name="chevron-forward"
                            size={20}
                            color={T.accentText}
                        />
                    </Pressable>

                    <Pressable
                        style={({ pressed }) => [
                            styles.roleCard,
                            styles.roleCardSecondary,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={() => {
                            router.push('/barmen_auth');
                        }}>
                        <View style={styles.roleIconWrap}>
                            <Ionicons
                                name="receipt-outline"
                                size={24}
                                color={T.accent}
                            />
                        </View>
                        <View style={styles.roleTextCol}>
                            <Text style={styles.roleTitle}>Бармен</Text>
                            <Text style={styles.roleDesc}>
                                Керувати чергами, меню та сховищем
                            </Text>
                        </View>
                        <Ionicons
                            name="chevron-forward"
                            size={20}
                            color={T.textMuted}
                        />
                    </Pressable>

                    {quickReturnSession && (
                        <Pressable
                            style={({ pressed }) => [
                                styles.quickReturnCard,
                                pressed && { opacity: 0.86 },
                            ]}
                            onPress={handleReturnToLastRoom}>
                            <View style={styles.quickReturnIcon}>
                                <Ionicons
                                    name="return-up-forward"
                                    size={18}
                                    color={T.accent}
                                />
                            </View>
                            <View style={styles.roleTextCol}>
                                <Text
                                    style={styles.quickReturnTitle}
                                    numberOfLines={1}>
                                    Повернутись у «{quickReturnSession.room}»
                                </Text>
                                <Text
                                    style={styles.quickReturnSub}
                                    numberOfLines={1}>
                                    Швидкий вхід як {quickReturnSession.username}
                                </Text>
                            </View>
                            <Ionicons
                                name="arrow-forward"
                                size={18}
                                color={T.accent}
                            />
                        </Pressable>
                    )}
                </View>

                <Pressable
                    style={({ pressed }) => [
                        styles.changelogLink,
                        pressed && { opacity: 0.72 },
                    ]}
                    onPress={() => router.push('/changelog')}
                    accessibilityRole="button"
                    accessibilityLabel={`Версія ${LATEST_VERSION}, список змін`}>
                    <Ionicons
                        name="sparkles-outline"
                        size={15}
                        color={T.textMuted}
                    />
                    <Text style={styles.changelogLinkText}>
                        v{LATEST_VERSION} · Що нового
                    </Text>
                </Pressable>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    window: {
        flex: 1,
        backgroundColor: T.bg,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
    },
    content: {
        width: '100%',
        maxWidth: 440,
        alignItems: 'center',
        gap: 32,
    },
    brandBlock: {
        alignItems: 'center',
        gap: 10,
    },
    brandIcon: {
        width: 58,
        height: 58,
        borderRadius: 16,
        backgroundColor: T.accent,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
    },
    brandTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 30,
        color: T.textPrimary,
        textAlign: 'center',
    },
    brandTitleDesktop: {
        fontSize: 36,
    },
    subtitle: {
        fontFamily: T.fontSans,
        fontSize: 15,
        color: T.textMuted,
        textAlign: 'center',
    },
    rolesStack: {
        width: '100%',
        gap: 12,
    },
    roleCard: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        borderRadius: 16,
        gap: 14,
        borderWidth: 1,
    },
    roleCardPrimary: {
        backgroundColor: T.accent,
        borderColor: T.accent,
    },
    roleCardSecondary: {
        backgroundColor: T.surface,
        borderColor: T.borderStrong,
    },
    roleIconWrap: {
        width: 46,
        height: 46,
        borderRadius: 12,
        backgroundColor: T.surfaceElevated,
        alignItems: 'center',
        justifyContent: 'center',
    },
    roleIconWrapPrimary: {
        backgroundColor: T.bg,
    },
    roleTextCol: {
        flex: 1,
        gap: 3,
    },
    roleTitle: {
        fontFamily: T.fontSans,
        fontSize: 18,
        fontWeight: '700',
        color: T.textPrimary,
    },
    roleDesc: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textSecondary,
        lineHeight: 18,
    },
    quickReturnCard: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 14,
        paddingVertical: 12,
        borderRadius: 14,
        gap: 12,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        marginTop: 4,
    },
    quickReturnIcon: {
        width: 36,
        height: 36,
        borderRadius: 10,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    quickReturnTitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.textPrimary,
    },
    quickReturnSub: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    changelogLink: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
    },
    changelogLinkText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '500',
        color: T.textMuted,
    },
});

export default Index;
export { ColorThemeContext };
