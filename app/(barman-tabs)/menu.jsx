import { useMemo, useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    View,
    Text,
    TextInput,
    Pressable,
    ActivityIndicator,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import MenuItemDialog from '../../Components/MenuItemDialog';
import ComposeMenuDialog from '../../Components/ComposeMenuDialog';
import MenuItem from '../../Components/MenuItem';
import useBarStore from '../../state';
import useResponsive from '../../hooks/useResponsive';
import { BARMAN_THEME as T } from '../../constants/barmanTheme';
import {
    BARMAN_DRINK_STATES,
    buildMenuComposePlan,
    enrichMenuWithAvailability,
    sortBarmanMenu,
} from '../../utils/menuAvailability';

const Menu = () => {
    const { isDesktop, columns } = useResponsive();
    const [addModalVisible, setAddModalVisible] = useState(false);
    const [updateModalVisible, setUpdateModalVisible] = useState(false);
    const [composeModalVisible, setComposeModalVisible] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [availabilityFilter, setAvailabilityFilter] = useState('all'); // 'all' | 'visible' | 'available' | 'missing'
    const {
        menu,
        storage,
        addMenuItem,
        updateMenuItem,
        batchUpdateMenuVisibility,
        removeMenuItem,
        isMenuLoaded,
        isStorageLoaded,
    } = useBarStore();
    const [currentItemId, setCurrentItemId] = useState('');

    const openMenuItemDialog = (menuItemId) => {
        setCurrentItemId(menuItemId);
        setUpdateModalVisible(true);
    };

    const enrichedMenu = useMemo(
        () => sortBarmanMenu(enrichMenuWithAvailability(menu, storage)),
        [menu, storage]
    );

    const composePlan = useMemo(
        () => buildMenuComposePlan(menu, storage),
        [menu, storage]
    );

    const missingCount = composePlan.totalCount - composePlan.availableCount;
    const suggestedChangesCount =
        composePlan.toEnable.length + composePlan.toDisable.length;

    const filterTabs = useMemo(
        () => [
            { key: 'all', label: `Усі (${composePlan.totalCount})` },
            {
                key: 'visible',
                label: `Бачать гості (${composePlan.visibleCount})`,
            },
            {
                key: 'available',
                label: `Можна приготувати (${composePlan.availableCount})`,
            },
            { key: 'missing', label: `Бракує інгр. (${missingCount})` },
        ],
        [
            composePlan.totalCount,
            composePlan.visibleCount,
            composePlan.availableCount,
            missingCount,
        ]
    );

    const filteredMenu = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return enrichedMenu.filter(({ drink, info, barmanState }) => {
            if (
                availabilityFilter === 'visible' &&
                barmanState !== BARMAN_DRINK_STATES.VISIBLE
            ) {
                return false;
            }
            if (availabilityFilter === 'available' && !info.isAvailable) {
                return false;
            }
            if (availabilityFilter === 'missing' && info.isAvailable) {
                return false;
            }
            if (q) {
                const nameMatch = (drink.name || '').toLowerCase().includes(q);
                const ingMatch = (drink.ingredients || []).some((ing) =>
                    (ing.name || '').toLowerCase().includes(q)
                );
                if (!nameMatch && !ingMatch) return false;
            }
            return true;
        });
    }, [enrichedMenu, searchQuery, availabilityFilter]);

    const hasActiveFilters =
        availabilityFilter !== 'all' || searchQuery.trim().length > 0;
    const isLoaded = isMenuLoaded && isStorageLoaded;

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    !isDesktop && styles.scrollContentMobile,
                ]}>
                <View style={styles.container}>
                    <View style={styles.headerRow}>
                        <View>
                            <Text style={styles.pageTitle}>Меню</Text>
                            <Text style={styles.pageSubtitle}>
                                {isLoaded
                                    ? `${composePlan.visibleCount} бачать гості · ${composePlan.availableCount} доступних із ${composePlan.totalCount}`
                                    : 'Завантаження...'}
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.headerControls,
                                !isDesktop && styles.headerControlsMobile,
                            ]}>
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
                                    placeholder="Пошук напою..."
                                    placeholderTextColor={T.textMuted}
                                />
                                {searchQuery.length > 0 && (
                                    <Pressable
                                        onPress={() => setSearchQuery('')}>
                                        <Ionicons
                                            name="close-circle"
                                            size={16}
                                            color={T.textMuted}
                                        />
                                    </Pressable>
                                )}
                            </View>

                            <View
                                style={[
                                    styles.headerActionsRow,
                                    !isDesktop && styles.headerActionsRowMobile,
                                ]}>
                                {isLoaded && menu.length > 0 && (
                                    <Pressable
                                        style={({ pressed }) => [
                                            styles.secondaryBtn,
                                            !isDesktop &&
                                                styles.mobileActionBtn,
                                            pressed && { opacity: 0.85 },
                                        ]}
                                        accessibilityRole="button"
                                        onPress={() =>
                                            setComposeModalVisible(true)
                                        }>
                                        <Ionicons
                                            name="sparkles-outline"
                                            size={16}
                                            color={T.accent}
                                        />
                                        <Text
                                            style={styles.secondaryBtnText}
                                            numberOfLines={1}>
                                            {isDesktop
                                                ? 'Скласти зі сховища'
                                                : 'Зі сховища'}
                                        </Text>
                                        {suggestedChangesCount > 0 && (
                                            <View style={styles.changeBadge}>
                                                <Text
                                                    style={
                                                        styles.changeBadgeText
                                                    }>
                                                    {suggestedChangesCount}
                                                </Text>
                                            </View>
                                        )}
                                    </Pressable>
                                )}

                                <Pressable
                                    style={({ pressed }) => [
                                        styles.primaryBtn,
                                        !isDesktop && styles.mobileActionBtn,
                                        pressed && { opacity: 0.88 },
                                    ]}
                                    onPress={() => setAddModalVisible(true)}>
                                    <Ionicons
                                        name="add"
                                        size={18}
                                        color={T.accentText}
                                    />
                                    <Text style={styles.primaryBtnText}>
                                        {isDesktop ? 'Додати напій' : 'Додати'}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>

                    {isLoaded && menu.length > 0 && (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipsRow}>
                            {filterTabs.map((tab) => {
                                const active = availabilityFilter === tab.key;
                                return (
                                    <Pressable
                                        key={tab.key}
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
                                            setAvailabilityFilter(tab.key)
                                        }>
                                        <Text
                                            style={[
                                                styles.chipText,
                                                active && styles.chipTextActive,
                                            ]}>
                                            {tab.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    )}

                    {!isLoaded ? (
                        <ActivityIndicator
                            size="large"
                            color={T.accent}
                            style={{ marginTop: 64 }}
                        />
                    ) : filteredMenu.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <Ionicons
                                name="wine-outline"
                                size={36}
                                color={T.textMuted}
                            />
                            <Text style={styles.emptyTitle}>
                                {menu.length === 0
                                    ? 'Меню ще порожнє'
                                    : 'Нічого не знайдено'}
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                {menu.length === 0
                                    ? 'Додайте перший коктейль, щоб гості могли робити замовлення.'
                                    : 'Спробуйте інший фільтр або пошуковий запит.'}
                            </Text>
                            {hasActiveFilters && menu.length > 0 && (
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.resetBtn,
                                        pressed && { opacity: 0.88 },
                                    ]}
                                    onPress={() => {
                                        setSearchQuery('');
                                        setAvailabilityFilter('all');
                                    }}>
                                    <Text style={styles.resetBtnText}>
                                        Скинути фільтри
                                    </Text>
                                </Pressable>
                            )}
                        </View>
                    ) : (
                        <View style={styles.grid}>
                            {filteredMenu.map(
                                ({ drink, info, barmanState }, key) => (
                                    <View
                                        key={drink.id ?? key}
                                        style={[
                                            styles.gridItem,
                                            { width: `${100 / columns}%` },
                                        ]}>
                                        <MenuItem
                                            menuItemObj={drink}
                                            drinkInfo={info}
                                            barmanState={barmanState}
                                            onMenuItemDialog={
                                                openMenuItemDialog
                                            }
                                        />
                                    </View>
                                )
                            )}
                        </View>
                    )}
                </View>
            </ScrollView>

            {addModalVisible && (
                <MenuItemDialog
                    isVisible={addModalVisible}
                    setIsVisible={setAddModalVisible}
                    onAddMenuItem={addMenuItem}
                />
            )}

            {updateModalVisible && (
                <MenuItemDialog
                    isVisible={updateModalVisible}
                    setIsVisible={setUpdateModalVisible}
                    isNew={false}
                    menuItem={menu.find(
                        (menuItem) => menuItem.id === currentItemId
                    )}
                    onUpdateMenuItem={updateMenuItem}
                    onRemoveMenuItem={removeMenuItem}
                />
            )}

            {composeModalVisible && (
                <ComposeMenuDialog
                    isVisible={composeModalVisible}
                    setIsVisible={setComposeModalVisible}
                    menu={menu}
                    storage={storage}
                    onApplyChanges={batchUpdateMenuVisibility}
                />
            )}
        </View>
    );
};

export default Menu;

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: T.bg,
    },
    scrollContent: {
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 24,
        paddingBottom: 64,
    },
    scrollContentMobile: {
        paddingHorizontal: 14,
        paddingTop: 16,
    },
    container: {
        width: '100%',
        maxWidth: 1200,
        gap: 16,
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
    },
    headerControls: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
    },
    headerControlsMobile: {
        width: '100%',
        flexDirection: 'column',
        alignItems: 'stretch',
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
        minWidth: 210,
    },
    searchBoxMobile: {
        width: '100%',
        minWidth: 0,
    },
    headerActionsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    headerActionsRowMobile: {
        width: '100%',
    },
    mobileActionBtn: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 10,
    },
    secondaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderRadius: 10,
    },
    secondaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    changeBadge: {
        minWidth: 20,
        height: 20,
        borderRadius: 10,
        paddingHorizontal: 6,
        backgroundColor: T.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
    changeBadgeText: {
        fontFamily: T.fontSans,
        fontSize: 11,
        fontWeight: '700',
        color: T.accentText,
        fontVariant: ['tabular-nums'],
    },
    searchInput: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textPrimary,
        flex: 1,
        minWidth: 0,
    },
    primaryBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: T.accent,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
    },
    primaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
    chipsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 2,
    },
    chip: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 36,
        paddingHorizontal: 13,
        paddingVertical: 7,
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
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
        fontVariant: ['tabular-nums'],
    },
    chipTextActive: {
        color: T.accentText,
    },
    emptyBox: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 72,
        paddingHorizontal: 24,
        gap: 10,
        borderRadius: 14,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
    },
    emptyTitle: {
        fontFamily: T.fontSans,
        fontSize: 17,
        fontWeight: '700',
        color: T.textPrimary,
    },
    emptySubtitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
        textAlign: 'center',
        maxWidth: 420,
    },
    resetBtn: {
        marginTop: 6,
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: T.accent,
    },
    resetBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginHorizontal: -7,
    },
    gridItem: {
        padding: 7,
    },
});
