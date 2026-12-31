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
import StorageItem from '../../Components/StorageItem';
import StorageItemDialog from '../../Components/StorageItemDialog';
import useBarStore from '../../state';
import useResponsive from '../../hooks/useResponsive';
import { BARMAN_THEME as T } from '../../constants/barmanTheme';

const Storage = () => {
    const { isDesktop, columns } = useResponsive();
    const [addItemDialogVisible, setAddItemDialogVisible] = useState(false);
    const [updateItemDialogVisible, setUpdateItemDialogVisible] =
        useState(false);
    const [currentItemId, setCurrentItemId] = useState('');
    const [searchQuery, setSearchQuery] = useState('');
    const [stockFilter, setStockFilter] = useState('all'); // 'all' | 'in' | 'out'

    const {
        storage,
        addStorageItem,
        updateStorageItem,
        removeStorageItem,
        isStorageLoaded,
    } = useBarStore();

    const openStorageItemDialog = (storageItemId) => {
        setCurrentItemId(storageItemId);
        setUpdateItemDialogVisible(true);
    };

    const inStockCount = useMemo(
        () => storage.filter((i) => i.inStock === true).length,
        [storage]
    );

    const filteredStorage = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return storage.filter((item) => {
            if (stockFilter === 'in' && item.inStock !== true) return false;
            if (stockFilter === 'out' && item.inStock === true) return false;
            if (q) {
                const nameMatch = (item.name || '').toLowerCase().includes(q);
                const typeMatch = (item.type || '').toLowerCase().includes(q);
                if (!nameMatch && !typeMatch) return false;
            }
            return true;
        });
    }, [storage, searchQuery, stockFilter]);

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
                            <Text style={styles.pageTitle}>Сховище</Text>
                            <Text style={styles.pageSubtitle}>
                                {inStockCount} в наявності із {storage.length}{' '}
                                позицій
                            </Text>
                        </View>

                        <View
                            style={[
                                styles.headerControls,
                                !isDesktop && styles.headerControlsMobile,
                            ]}>
                            <View
                                style={[
                                    styles.segmented,
                                    !isDesktop && styles.segmentedMobile,
                                ]}>
                                {[
                                    { key: 'all', label: 'Усі' },
                                    { key: 'in', label: 'В наявності' },
                                    { key: 'out', label: 'Немає' },
                                ].map((tab) => {
                                    const active = stockFilter === tab.key;
                                    return (
                                        <Pressable
                                            key={tab.key}
                                            style={[
                                                styles.segBtn,
                                                !isDesktop &&
                                                    styles.segBtnMobile,
                                                active && styles.segBtnActive,
                                            ]}
                                            onPress={() =>
                                                setStockFilter(tab.key)
                                            }>
                                            <Text
                                                style={[
                                                    styles.segText,
                                                    active &&
                                                        styles.segTextActive,
                                                ]}
                                                numberOfLines={1}>
                                                {tab.label}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>

                            <View
                                style={[
                                    styles.searchActionRow,
                                    !isDesktop && styles.searchActionRowMobile,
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
                                        placeholder="Назва або тип..."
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

                                <Pressable
                                    style={({ pressed }) => [
                                        styles.primaryBtn,
                                        pressed && { opacity: 0.88 },
                                    ]}
                                    onPress={() =>
                                        setAddItemDialogVisible(true)
                                    }>
                                    <Ionicons
                                        name="add"
                                        size={18}
                                        color={T.accentText}
                                    />
                                    <Text style={styles.primaryBtnText}>
                                        {isDesktop ? 'Додати позицію' : 'Додати'}
                                    </Text>
                                </Pressable>
                            </View>
                        </View>
                    </View>

                    {!isStorageLoaded ? (
                        <ActivityIndicator
                            size="large"
                            color={T.accent}
                            style={{ marginTop: 64 }}
                        />
                    ) : filteredStorage.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <Ionicons
                                name="cube-outline"
                                size={36}
                                color={T.textMuted}
                            />
                            <Text style={styles.emptyTitle}>
                                {storage.length === 0
                                    ? 'Сховище порожнє'
                                    : 'Нічого не знайдено'}
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                {storage.length === 0
                                    ? 'Додайте пляшки та інгредієнти, щоб автоматично рахувати собівартість коктейлів.'
                                    : 'Змініть фільтр або запит пошуку.'}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.grid}>
                            {filteredStorage.map((storageItem, key) => (
                                <View
                                    key={storageItem.id ?? key}
                                    style={[
                                        styles.gridItem,
                                        { width: `${100 / columns}%` },
                                    ]}>
                                    <StorageItem
                                        storageItemObj={storageItem}
                                        onStorageItemDialog={
                                            openStorageItemDialog
                                        }
                                    />
                                </View>
                            ))}
                        </View>
                    )}
                </View>
            </ScrollView>

            {addItemDialogVisible && (
                <StorageItemDialog
                    isVisible={addItemDialogVisible}
                    setIsVisible={setAddItemDialogVisible}
                    onAddStorageItem={addStorageItem}
                />
            )}

            {updateItemDialogVisible && (
                <StorageItemDialog
                    isVisible={updateItemDialogVisible}
                    setIsVisible={setUpdateItemDialogVisible}
                    isNew={false}
                    storageItem={storage.find(
                        (storageItem) => storageItem.id === currentItemId
                    )}
                    onUpdateStorageItem={updateStorageItem}
                    onRemoveStorageItem={removeStorageItem}
                />
            )}
        </View>
    );
};

export default Storage;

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
    },
    segmented: {
        flexDirection: 'row',
        backgroundColor: T.surface,
        borderRadius: 10,
        padding: 3,
        borderWidth: 1,
        borderColor: T.border,
        gap: 2,
    },
    segmentedMobile: {
        width: '100%',
    },
    segBtn: {
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderRadius: 8,
    },
    segBtnMobile: {
        flex: 1,
        alignItems: 'center',
        paddingHorizontal: 6,
    },
    segBtnActive: {
        backgroundColor: T.surfaceElevated,
    },
    segText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
    },
    segTextActive: {
        color: T.accent,
    },
    searchActionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    searchActionRowMobile: {
        width: '100%',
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
        minWidth: 190,
    },
    searchBoxMobile: {
        flex: 1,
        minWidth: 0,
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
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        marginHorizontal: -7,
    },
    gridItem: {
        padding: 7,
    },
});
