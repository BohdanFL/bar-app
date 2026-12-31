import { useState, useMemo } from 'react';
import {
    ScrollView,
    StyleSheet,
    View,
    Text,
    Pressable,
    ActivityIndicator,
    Platform,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Order, { getOrderStatus } from '../../Components/Order';
import ConfirmDialog from '../../Components/ConfirmDialog';
import useBarStore from '../../state';
import useResponsive from '../../hooks/useResponsive';
import { BARMAN_THEME as T } from '../../constants/barmanTheme';
import {
    formatPriceRange,
    parseOrderPriceBounds,
} from '../../utils/drinkPricing';

const Orders = () => {
    const { isDesktop } = useResponsive();
    const orderColumns = isDesktop ? 2 : 1;

    const {
        orders,
        menu,
        sessions,
        isOrdersLoaded,
        isSessionsLoaded,
        updateOrderStatus,
        removeOrder,
        finishPartySession,
        removeSession,
    } = useBarStore();

    const [statusFilter, setStatusFilter] = useState('active'); // 'active' | 'ready' | 'cancelled' | 'sessions'
    const [selectedClient, setSelectedClient] = useState('');
    const [billExpanded, setBillExpanded] = useState(false);
    const [copiedBill, setCopiedBill] = useState(false);
    const [orderToCancel, setOrderToCancel] = useState(null);
    const [orderToDelete, setOrderToDelete] = useState(null);
    const [confirmFinishParty, setConfirmFinishParty] = useState(false);
    const [expandedSessionId, setExpandedSessionId] = useState(null);
    const [sessionToDelete, setSessionToDelete] = useState(null);

    const sortedOrders = useMemo(
        () =>
            [...orders].sort((a, b) => {
                const dateA = new Date(`${a.date} ${a.time}`);
                const dateB = new Date(`${b.date} ${b.time}`);
                return dateB - dateA;
            }),
        [orders]
    );

    const statusCounts = useMemo(() => {
        let active = 0;
        let ready = 0;
        let cancelled = 0;
        sortedOrders.forEach((o) => {
            if (selectedClient && o.clientName !== selectedClient) return;
            const st = getOrderStatus(o);
            if (st === 'ready') ready += 1;
            else if (st === 'cancelled') cancelled += 1;
            else active += 1;
        });
        return { active, ready, cancelled };
    }, [sortedOrders, selectedClient]);

    const clientNames = useMemo(() => {
        const set = new Set();
        sortedOrders.forEach((o) => {
            if (o.clientName) set.add(o.clientName);
        });
        return Array.from(set).sort((a, b) => a.localeCompare(b));
    }, [sortedOrders]);

    const visibleOrders = useMemo(
        () =>
            sortedOrders.filter((order) => {
                const st = getOrderStatus(order);
                if (statusFilter === 'active') {
                    if (st !== 'pending' && st !== 'preparing') return false;
                } else if (statusFilter === 'ready') {
                    if (st !== 'ready') return false;
                } else if (statusFilter === 'cancelled') {
                    if (st !== 'cancelled') return false;
                } else {
                    return false;
                }

                if (selectedClient && order.clientName !== selectedClient) {
                    return false;
                }

                return true;
            }),
        [sortedOrders, statusFilter, selectedClient]
    );

    const clientBill = useMemo(() => {
        if (!selectedClient || statusFilter === 'sessions') return null;
        const items = sortedOrders.filter(
            (o) =>
                o.clientName === selectedClient &&
                getOrderStatus(o) !== 'cancelled'
        );
        let totalDrinks = 0;
        let totalMin = 0;
        let totalMax = 0;

        items.forEach((order) => {
            const qty = Number(order.quantity) > 0 ? Number(order.quantity) : 1;
            totalDrinks += qty;
            const bounds = parseOrderPriceBounds(order);
            totalMin += bounds.min;
            totalMax += bounds.max;
        });

        return {
            client: selectedClient,
            items,
            totalDrinks,
            totalPriceText: formatPriceRange(totalMin, totalMax),
        };
    }, [sortedOrders, selectedClient, statusFilter]);

    const handleCopyBill = async () => {
        if (Platform.OS !== 'web' || !clientBill) return;
        const lines = [
            `Чек для ${clientBill.client}:`,
            ...clientBill.items.map((o) => {
                const qty = Number(o.quantity) > 1 ? ` × ${o.quantity}` : '';
                return `• ${o.orderName}${qty} — ${o.price}`;
            }),
            `Разом (${clientBill.totalDrinks} нап.): ${clientBill.totalPriceText}`,
        ];
        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            setCopiedBill(true);
            setTimeout(() => setCopiedBill(false), 2000);
        } catch (err) {
            console.error('Failed to copy bill:', err);
        }
    };

    const handleFinishParty = async () => {
        const validOrders = sortedOrders.filter(
            (o) => getOrderStatus(o) !== 'cancelled'
        );
        let totalDrinks = 0;
        let totalMin = 0;
        let totalMax = 0;
        const clients = new Set();

        validOrders.forEach((o) => {
            const qty = Number(o.quantity) > 0 ? Number(o.quantity) : 1;
            totalDrinks += qty;
            if (o.clientName) clients.add(o.clientName);
            const bounds = parseOrderPriceBounds(o);
            totalMin += bounds.min;
            totalMax += bounds.max;
        });

        const now = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        const dateLabel = `${pad(now.getDate())}.${pad(
            now.getMonth() + 1
        )}.${now.getFullYear()} · ${pad(now.getHours())}:${pad(
            now.getMinutes()
        )}`;

        await finishPartySession({
            dateLabel,
            totalOrders: sortedOrders.length,
            totalDrinks,
            clientsCount: clients.size,
            totalPriceText: formatPriceRange(totalMin, totalMax),
        });

        setSelectedClient('');
        setBillExpanded(false);
        setStatusFilter('sessions');
    };

    const menuByName = useMemo(() => {
        const map = new Map();
        menu.forEach((item) => {
            if (item.name) map.set(item.name.toLowerCase(), item);
        });
        return map;
    }, [menu]);

    return (
        <View style={styles.screen}>
            <ScrollView
                contentContainerStyle={[
                    styles.scrollContent,
                    !isDesktop && styles.scrollContentMobile,
                ]}>
                <View style={styles.container}>
                    <View style={styles.headerRow}>
                        <View style={styles.titleRow}>
                            <View>
                                <Text style={styles.pageTitle}>Замовлення</Text>
                                <Text style={styles.pageSubtitle}>
                                    {statusCounts.active} активних ·{' '}
                                    {statusCounts.ready} готових
                                </Text>
                            </View>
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
                                    {
                                        key: 'active',
                                        label: `Активні (${statusCounts.active})`,
                                        short: `Активні (${statusCounts.active})`,
                                    },
                                    {
                                        key: 'ready',
                                        label: `Готові (${statusCounts.ready})`,
                                        short: `Готові (${statusCounts.ready})`,
                                    },
                                    {
                                        key: 'cancelled',
                                        label: `Скасовані (${statusCounts.cancelled})`,
                                        short: `Скасов. (${statusCounts.cancelled})`,
                                    },
                                    {
                                        key: 'sessions',
                                        label: `Сесії (${sessions.length})`,
                                        short: `Сесії (${sessions.length})`,
                                    },
                                ].map((tab) => {
                                    const active = statusFilter === tab.key;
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
                                                setStatusFilter(tab.key)
                                            }>
                                            <Text
                                                style={[
                                                    styles.segText,
                                                    !isDesktop &&
                                                        styles.segTextMobile,
                                                    active &&
                                                        styles.segTextActive,
                                                ]}
                                                numberOfLines={1}>
                                                {isDesktop
                                                    ? tab.label
                                                    : tab.short}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                    </View>

                    {statusFilter !== 'sessions' && clientNames.length > 0 && (
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipsRow}>
                            <Pressable
                                style={[
                                    styles.chip,
                                    !selectedClient && styles.chipActive,
                                ]}
                                onPress={() => {
                                    setSelectedClient('');
                                    setBillExpanded(false);
                                }}>
                                <Text
                                    style={[
                                        styles.chipText,
                                        !selectedClient &&
                                            styles.chipTextActive,
                                    ]}>
                                    Усі клієнти
                                </Text>
                            </Pressable>
                            {clientNames.map((client) => {
                                const active = selectedClient === client;
                                return (
                                    <Pressable
                                        key={client}
                                        style={[
                                            styles.chip,
                                            active && styles.chipActive,
                                        ]}
                                        onPress={() => {
                                            setSelectedClient(
                                                active ? '' : client
                                            );
                                            setBillExpanded(false);
                                        }}>
                                        <Text
                                            style={[
                                                styles.chipText,
                                                active && styles.chipTextActive,
                                            ]}>
                                            {client}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>
                    )}

                    {clientBill && (
                        <View style={styles.billCard}>
                            <View style={styles.billTop}>
                                <View style={styles.billMain}>
                                    <Ionicons
                                        name="receipt-outline"
                                        size={18}
                                        color={T.accent}
                                    />
                                    <View>
                                        <Text style={styles.billTitle}>
                                            Чек · {clientBill.client}
                                        </Text>
                                        <Text style={styles.billMeta}>
                                            {clientBill.totalDrinks} нап. (без
                                            скасованих)
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.billRight}>
                                    <Text style={styles.billTotal}>
                                        {clientBill.totalPriceText}
                                    </Text>
                                    <View style={styles.billBtns}>
                                        {clientBill.items.length > 0 && (
                                            <Pressable
                                                style={styles.billActionBtn}
                                                onPress={() =>
                                                    setBillExpanded(
                                                        !billExpanded
                                                    )
                                                }>
                                                <Text
                                                    style={
                                                        styles.billActionText
                                                    }>
                                                    {billExpanded
                                                        ? 'Сховати'
                                                        : 'Список'}
                                                </Text>
                                            </Pressable>
                                        )}
                                        {Platform.OS === 'web' &&
                                            clientBill.items.length > 0 && (
                                                <Pressable
                                                    style={[
                                                        styles.billActionBtn,
                                                        copiedBill &&
                                                            styles.billActionSuccess,
                                                    ]}
                                                    onPress={handleCopyBill}>
                                                    <Ionicons
                                                        name={
                                                            copiedBill
                                                                ? 'checkmark'
                                                                : 'copy-outline'
                                                        }
                                                        size={14}
                                                        color={
                                                            copiedBill
                                                                ? T.status.ready
                                                                      .text
                                                                : T.textPrimary
                                                        }
                                                    />
                                                    <Text
                                                        style={[
                                                            styles.billActionText,
                                                            copiedBill && {
                                                                color: T.status
                                                                    .ready.text,
                                                            },
                                                        ]}>
                                                        {copiedBill
                                                            ? 'Скопійовано'
                                                            : 'Копіювати'}
                                                    </Text>
                                                </Pressable>
                                            )}
                                    </View>
                                </View>
                            </View>

                            {billExpanded && clientBill.items.length > 0 && (
                                <View style={styles.billList}>
                                    {clientBill.items.map((item) => {
                                        const qty =
                                            Number(item.quantity) > 1
                                                ? ` × ${item.quantity}`
                                                : '';
                                        return (
                                            <View
                                                key={item.id}
                                                style={styles.billRow}>
                                                <Text
                                                    style={styles.billItemName}>
                                                    {item.orderName}
                                                    {qty}
                                                </Text>
                                                <Text
                                                    style={styles.billItemPrice}>
                                                    {item.price}
                                                </Text>
                                            </View>
                                        );
                                    })}
                                </View>
                            )}
                        </View>
                    )}

                    {statusFilter === 'sessions' ? (
                        <View style={styles.sessionsSection}>
                            {orders.length > 0 && (
                                <View style={styles.currentPartyCard}>
                                    <View style={styles.currentPartyInfo}>
                                        <Text style={styles.currentPartyTitle}>
                                            Поточна вечірка
                                        </Text>
                                        <Text style={styles.currentPartyMeta}>
                                            {orders.length} зам. ·{' '}
                                            {statusCounts.active} активних ·{' '}
                                            {statusCounts.ready} готових
                                        </Text>
                                    </View>
                                    <Pressable
                                        style={({ pressed }) => [
                                            styles.finishPartyBtn,
                                            pressed && { opacity: 0.85 },
                                        ]}
                                        onPress={() =>
                                            setConfirmFinishParty(true)
                                        }>
                                        <Ionicons
                                            name="flag-outline"
                                            size={15}
                                            color={T.accent}
                                        />
                                        <Text style={styles.finishPartyText}>
                                            Завершити вечірку
                                        </Text>
                                    </Pressable>
                                </View>
                            )}

                            {!isSessionsLoaded ? (
                                <ActivityIndicator
                                    size="large"
                                    color={T.accent}
                                    style={{ marginTop: 48 }}
                                />
                            ) : sessions.length === 0 ? (
                                <View style={styles.emptyBox}>
                                    <Ionicons
                                        name="time-outline"
                                        size={36}
                                        color={T.textMuted}
                                    />
                                    <Text style={styles.emptyTitle}>
                                        Завершених вечірок ще немає
                                    </Text>
                                    <Text style={styles.emptySubtitle}>
                                        Коли вечірка закінчиться, натисніть
                                        «Завершити вечірку», щоб зберегти
                                        замовлення в історію й почати нову зміну
                                        з чистого аркуша.
                                    </Text>
                                </View>
                            ) : (
                                <View style={styles.sessionsList}>
                                {sessions.map((session) => {
                                    const isOpen =
                                        expandedSessionId === session.id;
                                    const sessionOrders = Array.isArray(
                                        session.orders
                                    )
                                        ? session.orders
                                        : [];

                                    return (
                                        <View
                                            key={session.id}
                                            style={styles.sessionCard}>
                                            <View style={styles.sessionTop}>
                                                <View style={{ gap: 3 }}>
                                                    <Text
                                                        style={
                                                            styles.sessionDate
                                                        }>
                                                        {session.dateLabel ||
                                                            'Вечірка'}
                                                    </Text>
                                                    <Text
                                                        style={
                                                            styles.sessionMeta
                                                        }>
                                                        {session.totalDrinks ||
                                                            0}{' '}
                                                        нап. ·{' '}
                                                        {session.clientsCount ||
                                                            0}{' '}
                                                        гостей ·{' '}
                                                        {session.totalOrders ||
                                                            sessionOrders.length}{' '}
                                                        зам.
                                                    </Text>
                                                </View>

                                                <View
                                                    style={styles.sessionRight}>
                                                    <Text
                                                        style={
                                                            styles.sessionTotal
                                                        }>
                                                        {session.totalPriceText ||
                                                            '0 грн'}
                                                    </Text>
                                                    <View
                                                        style={styles.billBtns}>
                                                        <Pressable
                                                            style={
                                                                styles.billActionBtn
                                                            }
                                                            onPress={() =>
                                                                setExpandedSessionId(
                                                                    isOpen
                                                                        ? null
                                                                        : session.id
                                                                )
                                                            }>
                                                            <Text
                                                                style={
                                                                    styles.billActionText
                                                                }>
                                                                {isOpen
                                                                    ? 'Сховати'
                                                                    : 'Деталі'}
                                                            </Text>
                                                        </Pressable>
                                                        <Pressable
                                                            style={
                                                                styles.sessionDelBtn
                                                            }
                                                            onPress={() =>
                                                                setSessionToDelete(
                                                                    session
                                                                )
                                                            }
                                                            accessibilityLabel="Видалити сесію">
                                                            <Ionicons
                                                                name="trash-outline"
                                                                size={15}
                                                                color={
                                                                    T.status
                                                                        .cancelled
                                                                        .text
                                                                }
                                                            />
                                                        </Pressable>
                                                    </View>
                                                </View>
                                            </View>

                                            {isOpen &&
                                                sessionOrders.length > 0 && (
                                                    <View
                                                        style={styles.billList}>
                                                        {sessionOrders.map(
                                                            (o, idx) => {
                                                                const qty =
                                                                    Number(
                                                                        o.quantity
                                                                    ) > 1
                                                                        ? ` × ${o.quantity}`
                                                                        : '';
                                                                const cancelled =
                                                                    getOrderStatus(
                                                                        o
                                                                    ) ===
                                                                    'cancelled';
                                                                return (
                                                                    <View
                                                                        key={
                                                                            o.id ??
                                                                            idx
                                                                        }
                                                                        style={
                                                                            styles.billRow
                                                                        }>
                                                                        <Text
                                                                            style={[
                                                                                styles.billItemName,
                                                                                cancelled && {
                                                                                    opacity: 0.5,
                                                                                    textDecorationLine:
                                                                                        'line-through',
                                                                                },
                                                                            ]}>
                                                                            {
                                                                                o.clientName
                                                                            }
                                                                            :{' '}
                                                                            {
                                                                                o.orderName
                                                                            }
                                                                            {
                                                                                qty
                                                                            }
                                                                        </Text>
                                                                        <Text
                                                                            style={[
                                                                                styles.billItemPrice,
                                                                                cancelled && {
                                                                                    opacity: 0.5,
                                                                                },
                                                                            ]}>
                                                                            {
                                                                                o.price
                                                                            }
                                                                        </Text>
                                                                    </View>
                                                                );
                                                            }
                                                        )}
                                                    </View>
                                                )}
                                        </View>
                                    );
                                })}
                            </View>
                            )}
                        </View>
                    ) : !isOrdersLoaded ? (
                        <ActivityIndicator
                            size="large"
                            color={T.accent}
                            style={{ marginTop: 64 }}
                        />
                    ) : visibleOrders.length === 0 ? (
                        <View style={styles.emptyBox}>
                            <Ionicons
                                name="receipt-outline"
                                size={36}
                                color={T.textMuted}
                            />
                            <Text style={styles.emptyTitle}>
                                {statusFilter === 'active'
                                    ? 'Черга замовлень порожня'
                                    : statusFilter === 'ready'
                                      ? 'Виконаних замовлень ще немає'
                                      : 'Скасованих замовлень немає'}
                            </Text>
                            <Text style={styles.emptySubtitle}>
                                {statusFilter === 'active'
                                    ? 'Щойно гість зробить замовлення, воно з’явиться тут автоматично.'
                                    : 'Перемкніть фільтр статусу або клієнта, щоб побачити інші замовлення.'}
                            </Text>
                        </View>
                    ) : (
                        <View style={styles.grid}>
                            {visibleOrders.map((orderItem, key) => (
                                <View
                                    key={orderItem.id ?? key}
                                    style={[
                                        styles.gridItem,
                                        { width: `${100 / orderColumns}%` },
                                    ]}>
                                    <Order
                                        orderItemObj={orderItem}
                                        menuItem={menuByName.get(
                                            (
                                                orderItem.orderName || ''
                                            ).toLowerCase()
                                        )}
                                        onUpdateStatus={updateOrderStatus}
                                        onRequestCancel={setOrderToCancel}
                                        onRequestDelete={setOrderToDelete}
                                    />
                                </View>
                            ))}
                        </View>
                    )}
                </View>
            </ScrollView>

            {confirmFinishParty && (
                <ConfirmDialog
                    visible={confirmFinishParty}
                    setVisible={setConfirmFinishParty}
                    confirmationText={`Завершити вечірку?\nУсі ${orders.length} замовлень буде збережено в історію сесій, а поточна черга очиститься.`}
                    trueOptionText="Завершити"
                    falseOptionText="Ні"
                    callback={handleFinishParty}
                />
            )}

            {sessionToDelete && (
                <ConfirmDialog
                    visible={!!sessionToDelete}
                    setVisible={(v) => {
                        if (!v) setSessionToDelete(null);
                    }}
                    confirmationText={`Видалити сесію "${sessionToDelete.dateLabel}" з історії назавжди?`}
                    trueOptionText="Видалити"
                    falseOptionText="Ні"
                    callback={async () => {
                        await removeSession(sessionToDelete.id);
                        setSessionToDelete(null);
                    }}
                />
            )}

            {orderToCancel && (
                <ConfirmDialog
                    visible={!!orderToCancel}
                    setVisible={(v) => {
                        if (!v) setOrderToCancel(null);
                    }}
                    confirmationText={`Скасувати замовлення "${orderToCancel.orderName}" для ${orderToCancel.clientName}?`}
                    trueOptionText="Так"
                    falseOptionText="Ні"
                    callback={async () => {
                        await updateOrderStatus(orderToCancel.id, 'cancelled');
                        setOrderToCancel(null);
                    }}
                />
            )}

            {orderToDelete && (
                <ConfirmDialog
                    visible={!!orderToDelete}
                    setVisible={(v) => {
                        if (!v) setOrderToDelete(null);
                    }}
                    confirmationText={`Видалити замовлення "${orderToDelete.orderName}" назавжди?`}
                    trueOptionText="Видалити"
                    falseOptionText="Ні"
                    callback={async () => {
                        await removeOrder(orderToDelete.id);
                        setOrderToDelete(null);
                    }}
                />
            )}
        </View>
    );
};

export default Orders;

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
        gap: 12,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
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
    sessionsSection: {
        gap: 14,
    },
    currentPartyCard: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 12,
        backgroundColor: T.surfaceElevated,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    currentPartyInfo: {
        gap: 2,
        flexShrink: 1,
    },
    currentPartyTitle: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.textPrimary,
    },
    currentPartyMeta: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    finishPartyBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    finishPartyText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.accent,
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
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 8,
    },
    segBtnMobile: {
        flex: 1,
        paddingHorizontal: 4,
        alignItems: 'center',
    },
    segBtnActive: {
        backgroundColor: T.surfaceElevated,
    },
    segText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
        fontVariant: ['tabular-nums'],
    },
    segTextMobile: {
        fontSize: 11,
    },
    segTextActive: {
        color: T.accent,
    },
    chipsRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 2,
    },
    chip: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
    },
    chipActive: {
        backgroundColor: T.accentSoft,
        borderColor: T.accent,
    },
    chipText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
    },
    chipTextActive: {
        color: T.accent,
    },
    billCard: {
        width: '100%',
        borderRadius: 14,
        padding: 14,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        gap: 12,
    },
    billTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 10,
    },
    billMain: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    billTitle: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.textPrimary,
    },
    billMeta: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    billRight: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
    },
    billTotal: {
        fontFamily: T.fontSans,
        fontSize: 18,
        fontWeight: '700',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    billBtns: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    billActionBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: 8,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
    },
    billActionSuccess: {
        backgroundColor: T.status.ready.bg,
        borderColor: T.status.ready.border,
    },
    billActionText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
        color: T.textPrimary,
    },
    billList: {
        backgroundColor: T.bg,
        borderRadius: 10,
        padding: 12,
        gap: 6,
        borderWidth: 1,
        borderColor: T.border,
    },
    billRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 10,
    },
    billItemName: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textPrimary,
        flex: 1,
    },
    billItemPrice: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
        fontVariant: ['tabular-nums'],
    },
    sessionsList: {
        width: '100%',
        gap: 12,
    },
    sessionCard: {
        width: '100%',
        backgroundColor: T.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.border,
        padding: 16,
        gap: 12,
    },
    sessionTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 10,
    },
    sessionDate: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        fontVariant: ['tabular-nums'],
    },
    sessionMeta: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    sessionRight: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
    },
    sessionTotal: {
        fontFamily: T.fontSans,
        fontSize: 17,
        fontWeight: '700',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    sessionDelBtn: {
        padding: 7,
        borderRadius: 8,
        backgroundColor: T.dangerSoft,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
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
        textAlign: 'center',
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
