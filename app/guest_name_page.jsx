import {
    useState,
    useEffect,
    useCallback,
    useLayoutEffect,
    useMemo,
    useRef,
} from 'react';
import {
    StyleSheet,
    Text,
    View,
    TextInput,
    Platform,
    Pressable,
    ActivityIndicator,
    ScrollView,
} from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Dialog } from '@rneui/base';
import Ionicons from '@expo/vector-icons/Ionicons';
import AlertDialog from '../Components/AlertDialog';
import useBarStore from '../state';
import useSessionStore from '../state/sessionStore';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const GuestNamePage = () => {
    const params = useLocalSearchParams();
    const roomParam =
        typeof params.room === 'string' ? params.room.trim() : '';

    const [username, setUsername] = useState('');
    const [selectedRoomName, setSelectedRoomName] = useState(roomParam);
    const [roomModalVisible, setRoomModalVisible] = useState(false);
    const [roomSearch, setRoomSearch] = useState('');
    const [alertText, setAlertText] = useState('');
    const [showAlert, setShowAlert] = useState(false);

    const { setGuest, rooms, areRoomsLoaded, fetchRooms, clearMenu } =
        useBarStore();

    const {
        guestSessionActive,
        barmanEmail: sessionRoom,
        lastGuestSession,
        setGuestSession,
        clearLastGuestSession,
    } = useSessionStore();

    const prefilledForRoomRef = useRef(false);

    const printAlert = (text) => {
        setAlertText(text);
        setShowAlert(true);
    };

    useEffect(() => {
        if (roomParam && rooms.length > 0) {
            const matched = rooms.find(
                (r) =>
                    r.id.replace('@barapp.com', '').toLowerCase() ===
                    roomParam.toLowerCase()
            );
            setSelectedRoomName(
                matched ? matched.id.replace('@barapp.com', '') : roomParam
            );
        }
    }, [rooms, roomParam]);

    useFocusEffect(
        useCallback(() => {
            clearMenu();
            fetchRooms();
        }, [])
    );

    useLayoutEffect(() => {
        if (
            guestSessionActive &&
            (!roomParam ||
                roomParam.toLowerCase() === (sessionRoom || '').toLowerCase())
        ) {
            router.replace('/guest');
        }
    }, []);

    const filteredRooms = useMemo(() => {
        const q = roomSearch.trim().toLowerCase();
        if (!q) return rooms;
        return rooms.filter((r) =>
            r.id.replace('@barapp.com', '').toLowerCase().includes(q)
        );
    }, [rooms, roomSearch]);

    const selectedRoomObj = useMemo(
        () =>
            rooms.find(
                (r) =>
                    r.id.replace('@barapp.com', '').toLowerCase() ===
                    selectedRoomName.toLowerCase()
            ),
        [rooms, selectedRoomName]
    );

    const isValidName = (name) => {
        if (typeof name !== 'string') return false;
        name = name.trim();
        if (name.length === 0 || name.length > 25) return false;
        return /^[A-Za-zА-Яа-яІіЇїЄєҐґ0-9\s-]+$/u.test(name);
    };

    useEffect(() => {
        if (
            roomParam &&
            !prefilledForRoomRef.current &&
            !username &&
            lastGuestSession?.username &&
            (lastGuestSession.room || '').toLowerCase() ===
                roomParam.toLowerCase()
        ) {
            setUsername(lastGuestSession.username);
            prefilledForRoomRef.current = true;
        }
    }, [roomParam, lastGuestSession, username]);

    const handleQuickEnter = () => {
        if (!lastGuestSession?.username || !lastGuestSession?.room) return;
        setGuest(lastGuestSession.username, lastGuestSession.room);
        setGuestSession(lastGuestSession.username, lastGuestSession.room);
        router.replace('/guest');
    };

    const handleEnter = () => {
        if (isValidName(username) && selectedRoomName) {
            setGuest(username.trim(), selectedRoomName);
            setGuestSession(username.trim(), selectedRoomName);
            router.push('/guest');
        } else {
            printAlert(
                !selectedRoomName
                    ? 'Будь ласка, оберіть кімнату!'
                    : "Ім'я може містити літери, цифри, пробіли та дефіс (до 25 символів)."
            );
        }
    };

    return (
        <SafeAreaView style={styles.window}>
            <Pressable
                style={({ pressed }) => [
                    styles.backButton,
                    pressed && { opacity: 0.8 },
                ]}
                onPress={() => router.replace('/')}>
                <Ionicons name="arrow-back" size={16} color={T.textPrimary} />
                <Text style={styles.backButtonText}>Назад</Text>
            </Pressable>

            <ScrollView
                style={{ width: '100%' }}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled">
                {lastGuestSession?.username && lastGuestSession?.room && (
                    <View style={styles.recentCard}>
                        <View style={styles.recentRowHighlight}>
                            <Pressable
                                style={({ pressed }) => [
                                    styles.recentRowMain,
                                    pressed && { opacity: 0.8 },
                                ]}
                                onPress={handleQuickEnter}>
                                <View style={styles.recentAvatar}>
                                    <Ionicons
                                        name="return-up-forward"
                                        size={17}
                                        color={T.accent}
                                    />
                                </View>
                                <View style={styles.recentInfo}>
                                    <View style={styles.recentNameRow}>
                                        <Text
                                            style={styles.recentName}
                                            numberOfLines={1}>
                                            {lastGuestSession.username}
                                        </Text>
                                        <View style={styles.recentBadge}>
                                            <Text
                                                style={styles.recentBadgeText}>
                                                {roomParam &&
                                                lastGuestSession.room.toLowerCase() ===
                                                    roomParam.toLowerCase()
                                                    ? 'Ця кімната'
                                                    : 'Останній вхід'}
                                            </Text>
                                        </View>
                                    </View>
                                    <Text
                                        style={styles.recentRoom}
                                        numberOfLines={1}>
                                        Повернутись у «{lastGuestSession.room}»
                                    </Text>
                                </View>
                            </Pressable>
                            <Pressable
                                style={({ pressed }) => [
                                    styles.recentDeleteBtn,
                                    pressed && { opacity: 0.65 },
                                ]}
                                accessibilityLabel="Забути останній вхід"
                                onPress={clearLastGuestSession}>
                                <Ionicons
                                    name="close"
                                    size={16}
                                    color={T.textMuted}
                                />
                            </Pressable>
                        </View>
                    </View>
                )}

                <View style={styles.card}>
                    <View style={styles.cardHeader}>
                        <View style={styles.iconBadge}>
                            <Ionicons
                                name="wine-outline"
                                size={22}
                                color={T.accent}
                            />
                        </View>
                        <Text style={styles.title}>Вхід у бар</Text>
                        <Text style={styles.subtitle}>
                            Введіть ім’я, щоб бармен знав, чиє замовлення
                        </Text>
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Ваше ім’я</Text>
                        <TextInput
                            value={username}
                            onChangeText={setUsername}
                            style={styles.input}
                            placeholder="Напр.: Малена"
                            placeholderTextColor={T.textMuted}
                            returnKeyType="done"
                            onSubmitEditing={handleEnter}
                        />
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Кімната (бар)</Text>
                        <Pressable
                            style={({ pressed }) => [
                                styles.selectTrigger,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={() => {
                                setRoomSearch('');
                                setRoomModalVisible(true);
                            }}>
                            <View style={styles.selectLeft}>
                                <Ionicons
                                    name="storefront-outline"
                                    size={17}
                                    color={
                                        selectedRoomName
                                            ? T.accent
                                            : T.textMuted
                                    }
                                />
                                <Text
                                    style={[
                                        styles.selectValue,
                                        !selectedRoomName &&
                                            styles.selectPlaceholder,
                                    ]}
                                    numberOfLines={1}>
                                    {selectedRoomName || 'Оберіть кімнату'}
                                </Text>
                            </View>
                            <View style={styles.selectRight}>
                                {typeof selectedRoomObj?.menuCount ===
                                    'number' && (
                                    <Text style={styles.selectMeta}>
                                        {selectedRoomObj.menuCount === 0
                                            ? '0 дост.'
                                            : `${selectedRoomObj.menuCount} нап.`}
                                    </Text>
                                )}
                                <Ionicons
                                    name="chevron-down"
                                    size={17}
                                    color={T.textMuted}
                                />
                            </View>
                        </Pressable>
                    </View>

                    <Pressable
                        style={({ pressed }) => [
                            styles.submitBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleEnter}>
                        <Text style={styles.submitBtnText}>Перейти до меню</Text>
                        <Ionicons
                            name="arrow-forward"
                            size={17}
                            color={T.accentText}
                        />
                    </Pressable>
                </View>
            </ScrollView>

            <Dialog
                isVisible={roomModalVisible}
                onBackdropPress={() => setRoomModalVisible(false)}
                overlayStyle={styles.modalWindow}
                animationType="fade">
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>Оберіть кімнату</Text>
                    <Pressable
                        style={styles.modalCloseBtn}
                        onPress={() => setRoomModalVisible(false)}>
                        <Ionicons
                            name="close"
                            size={18}
                            color={T.textSecondary}
                        />
                    </Pressable>
                </View>

                <View style={styles.searchBox}>
                    <Ionicons name="search" size={16} color={T.textMuted} />
                    <TextInput
                        value={roomSearch}
                        onChangeText={setRoomSearch}
                        style={styles.searchInput}
                        placeholder="Пошук за назвою бару..."
                        placeholderTextColor={T.textMuted}
                        autoFocus={Platform.OS === 'web'}
                    />
                    {roomSearch.length > 0 && (
                        <Pressable onPress={() => setRoomSearch('')}>
                            <Ionicons
                                name="close-circle"
                                size={16}
                                color={T.textMuted}
                            />
                        </Pressable>
                    )}
                </View>

                <ScrollView style={styles.modalList}>
                    {!areRoomsLoaded ? (
                        <ActivityIndicator
                            size="small"
                            color={T.accent}
                            style={{ marginVertical: 28 }}
                        />
                    ) : filteredRooms.length === 0 ? (
                        <Text style={styles.emptyRoomsText}>
                            {rooms.length === 0
                                ? 'Немає доступних кімнат'
                                : 'Кімнату не знайдено'}
                        </Text>
                    ) : (
                        filteredRooms.map((room) => {
                            const roomName = room.id.replace('@barapp.com', '');
                            const active =
                                selectedRoomName.toLowerCase() ===
                                roomName.toLowerCase();
                            return (
                                <Pressable
                                    key={room.id}
                                    style={({ pressed }) => [
                                        styles.roomRow,
                                        active && styles.roomRowActive,
                                        pressed && { opacity: 0.85 },
                                    ]}
                                    onPress={() => {
                                        setSelectedRoomName(roomName);
                                        setRoomModalVisible(false);
                                    }}>
                                    <View style={styles.roomRowLeft}>
                                        <Text
                                            style={[
                                                styles.roomRowTitle,
                                                active &&
                                                    styles.roomRowTitleActive,
                                            ]}>
                                            {roomName}
                                        </Text>
                                        {typeof room.menuCount === 'number' && (
                                            <Text style={styles.roomRowCount}>
                                                {room.menuCount === 0
                                                    ? '0 доступних'
                                                    : `${room.menuCount} напоїв`}
                                            </Text>
                                        )}
                                    </View>
                                    {active && (
                                        <Ionicons
                                            name="checkmark-circle"
                                            size={20}
                                            color={T.accent}
                                        />
                                    )}
                                </Pressable>
                            );
                        })
                    )}
                </ScrollView>
            </Dialog>

            {showAlert && (
                <AlertDialog
                    visible={showAlert}
                    setVisible={setShowAlert}
                    alertText={alertText}
                />
            )}
        </SafeAreaView>
    );
};

export default GuestNamePage;

const styles = StyleSheet.create({
    window: {
        flex: 1,
        backgroundColor: T.bg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    backButton: {
        position: 'absolute',
        top: Platform.OS === 'web' ? 20 : 52,
        left: 20,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 9,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        zIndex: 10,
    },
    backButtonText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textPrimary,
    },
    scrollContent: {
        flexGrow: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
        paddingTop: 72,
        gap: 14,
    },
    recentCard: {
        width: '100%',
        maxWidth: 440,
    },
    recentRowHighlight: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.surfaceElevated,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.borderStrong,
        overflow: 'hidden',
    },
    recentRowMain: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        paddingHorizontal: 12,
        paddingVertical: 10,
        minWidth: 0,
    },
    recentAvatar: {
        width: 34,
        height: 34,
        borderRadius: 9,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    recentInfo: {
        flex: 1,
        minWidth: 0,
        gap: 2,
    },
    recentNameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    recentName: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.textPrimary,
        flexShrink: 1,
    },
    recentBadge: {
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingHorizontal: 7,
        paddingVertical: 1,
        borderRadius: 6,
    },
    recentBadgeText: {
        fontFamily: T.fontSans,
        fontSize: 11,
        fontWeight: '600',
        color: T.accent,
    },
    recentRoom: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    recentDeleteBtn: {
        paddingHorizontal: 12,
        paddingVertical: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    card: {
        width: '100%',
        maxWidth: 440,
        backgroundColor: T.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: T.borderStrong,
        padding: 24,
        gap: 18,
    },
    cardHeader: {
        alignItems: 'center',
        gap: 8,
    },
    iconBadge: {
        width: 46,
        height: 46,
        borderRadius: 12,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontFamily: T.fontDisplay,
        fontSize: 24,
        color: T.textPrimary,
        textAlign: 'center',
    },
    subtitle: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
        textAlign: 'center',
    },
    field: {
        gap: 8,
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
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontFamily: T.fontSans,
        fontSize: 15,
        color: T.textPrimary,
    },
    selectTrigger: {
        width: '100%',
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    selectLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        flex: 1,
        minWidth: 0,
    },
    selectRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    selectValue: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '600',
        color: T.textPrimary,
        flex: 1,
    },
    selectPlaceholder: {
        fontWeight: '400',
        color: T.textMuted,
    },
    selectMeta: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    submitBtn: {
        width: '100%',
        backgroundColor: T.accent,
        paddingVertical: 13,
        borderRadius: 11,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 4,
    },
    submitBtnText: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.accentText,
    },
    modalWindow: {
        width: '92%',
        maxWidth: 420,
        borderRadius: 16,
        padding: 18,
        gap: 12,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    modalTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 19,
        color: T.textPrimary,
    },
    modalCloseBtn: {
        padding: 4,
    },
    searchBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    searchInput: {
        flex: 1,
        minWidth: 0,
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textPrimary,
    },
    modalList: {
        maxHeight: 300,
        width: '100%',
    },
    roomRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingVertical: 11,
        borderRadius: 10,
        marginBottom: 6,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
    },
    roomRowActive: {
        backgroundColor: T.surfaceElevated,
        borderColor: T.accent,
    },
    roomRowLeft: {
        gap: 2,
    },
    roomRowTitle: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '600',
        color: T.textPrimary,
    },
    roomRowTitleActive: {
        color: T.accent,
    },
    roomRowCount: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    emptyRoomsText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textMuted,
        textAlign: 'center',
        paddingVertical: 28,
    },
});
