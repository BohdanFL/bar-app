import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { CHANGELOG, LATEST_VERSION } from '../constants/changelog';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import useResponsive from '../hooks/useResponsive';
import {
    formatChangelogDate,
    getVisibleChangeSections,
} from '../utils/changelog';

const ChangelogScreen = () => {
    const { isDesktop } = useResponsive();
    const releases = Array.isArray(CHANGELOG) ? CHANGELOG : [];

    const handleBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.replace('/');
        }
    };

    return (
        <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
            <View
                style={[
                    styles.container,
                    isDesktop && styles.containerDesktop,
                ]}>
                <View style={styles.header}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.backBtn,
                            pressed && { opacity: 0.8 },
                        ]}
                        onPress={handleBack}
                        accessibilityRole="button"
                        accessibilityLabel="Назад">
                        <Ionicons
                            name="arrow-back"
                            size={18}
                            color={T.textPrimary}
                        />
                        <Text style={styles.backBtnText}>Назад</Text>
                    </Pressable>

                    <View style={styles.titleBlock}>
                        <Text
                            style={[
                                styles.pageTitle,
                                isDesktop && styles.pageTitleDesktop,
                            ]}>
                            Що нового
                        </Text>
                        <Text style={styles.pageSubtitle}>
                            Актуальна версія v{LATEST_VERSION}
                        </Text>
                    </View>
                </View>

                <ScrollView
                    style={styles.scroll}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}>
                    {releases.length === 0 ? (
                        <View style={styles.emptyCard}>
                            <Ionicons
                                name="sparkles-outline"
                                size={28}
                                color={T.textMuted}
                            />
                            <Text style={styles.emptyTitle}>
                                Список змін поки порожній
                            </Text>
                            <Text style={styles.emptyText}>
                                Тут з&apos;являтимуться нові можливості та
                                покращення «Притулку бармена».
                            </Text>
                        </View>
                    ) : (
                        releases.map((entry, index) => {
                            const isLatest = index === 0;
                            const formattedDate = formatChangelogDate(
                                entry.date
                            );
                            const sections = getVisibleChangeSections(entry);
                            const releaseTitle = (entry.title || '').trim();

                            return (
                                <View
                                    key={entry.version || String(index)}
                                    style={[
                                        styles.releaseCard,
                                        isLatest && styles.releaseCardLatest,
                                    ]}>
                                    <View style={styles.releaseHeader}>
                                        <View style={styles.versionRow}>
                                            <View
                                                style={[
                                                    styles.versionPill,
                                                    isLatest &&
                                                        styles.versionPillLatest,
                                                ]}>
                                                <Text
                                                    style={[
                                                        styles.versionPillText,
                                                        isLatest &&
                                                            styles.versionPillTextLatest,
                                                    ]}>
                                                    v{entry.version}
                                                </Text>
                                            </View>
                                            {isLatest && (
                                                <Text
                                                    style={styles.latestLabel}>
                                                    Актуальна
                                                </Text>
                                            )}
                                        </View>
                                        {!!formattedDate && (
                                            <Text style={styles.releaseDate}>
                                                {formattedDate}
                                            </Text>
                                        )}
                                    </View>

                                    {!!releaseTitle && (
                                        <Text style={styles.releaseTitle}>
                                            {releaseTitle}
                                        </Text>
                                    )}

                                    <View style={styles.sectionsList}>
                                        {sections.map((section) => {
                                            const palette =
                                                T.status[section.tone] ||
                                                T.status.pending;
                                            return (
                                                <View
                                                    key={section.key}
                                                    style={styles.sectionBlock}>
                                                    <View
                                                        style={[
                                                            styles.categoryBadge,
                                                            {
                                                                backgroundColor:
                                                                    palette.bg,
                                                                borderColor:
                                                                    palette.border,
                                                            },
                                                        ]}>
                                                        <Text
                                                            style={[
                                                                styles.categoryBadgeText,
                                                                {
                                                                    color: palette.text,
                                                                },
                                                            ]}>
                                                            {section.label}
                                                        </Text>
                                                    </View>

                                                    <View
                                                        style={
                                                            styles.itemsList
                                                        }>
                                                        {section.items.map(
                                                            (item, itemIdx) => (
                                                                <View
                                                                    key={`${section.key}-${itemIdx}`}
                                                                    style={
                                                                        styles.itemRow
                                                                    }>
                                                                    <Text
                                                                        style={
                                                                            styles.bullet
                                                                        }>
                                                                        •
                                                                    </Text>
                                                                    <Text
                                                                        style={
                                                                            styles.itemText
                                                                        }>
                                                                        {item}
                                                                    </Text>
                                                                </View>
                                                            )
                                                        )}
                                                    </View>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
};

export default ChangelogScreen;

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: T.bg,
        alignItems: 'center',
    },
    container: {
        flex: 1,
        width: '100%',
        maxWidth: 720,
        paddingHorizontal: 16,
        paddingTop: 12,
    },
    containerDesktop: {
        paddingHorizontal: 24,
        paddingTop: 20,
    },
    header: {
        gap: 14,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: T.border,
    },
    backBtn: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
    },
    backBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    titleBlock: {
        gap: 4,
    },
    pageTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 24,
        color: T.textPrimary,
    },
    pageTitleDesktop: {
        fontSize: 28,
    },
    pageSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
    },
    scroll: {
        flex: 1,
    },
    scrollContent: {
        paddingVertical: 18,
        paddingBottom: 36,
        gap: 14,
    },
    emptyCard: {
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 16,
        padding: 28,
        alignItems: 'center',
        gap: 10,
    },
    emptyTitle: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        textAlign: 'center',
    },
    emptyText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        lineHeight: 20,
        color: T.textMuted,
        textAlign: 'center',
    },
    releaseCard: {
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 16,
        padding: 18,
        gap: 14,
    },
    releaseCardLatest: {
        borderColor: T.borderStrong,
    },
    releaseHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
    },
    versionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    versionPill: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
    },
    versionPillLatest: {
        backgroundColor: T.accent,
        borderColor: T.accent,
    },
    versionPillText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '700',
        color: T.textPrimary,
        fontVariant: ['tabular-nums'],
    },
    versionPillTextLatest: {
        color: T.accentText,
    },
    latestLabel: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
        color: T.textMuted,
    },
    releaseDate: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
    },
    releaseTitle: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        lineHeight: 22,
    },
    sectionsList: {
        gap: 14,
    },
    sectionBlock: {
        gap: 8,
    },
    categoryBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: 9,
        paddingVertical: 3,
        borderRadius: 8,
        borderWidth: 1,
    },
    categoryBadgeText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '700',
    },
    itemsList: {
        gap: 6,
    },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
    },
    bullet: {
        fontFamily: T.fontSans,
        fontSize: 14,
        lineHeight: 21,
        color: T.textMuted,
    },
    itemText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 14,
        lineHeight: 21,
        color: T.textSecondary,
    },
});
