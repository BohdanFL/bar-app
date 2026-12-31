import { useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import ConfirmDialog from './ConfirmDialog';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import {
    formatPriceRange,
    parseOrderPriceBounds,
} from '../utils/drinkPricing';

export const getEffectiveOrderStatus = (order) => {
    if (order?.status) return order.status;
    return order?.archieved === true ? 'ready' : 'pending';
};

const formatOrderTimestamp = (dateStr, timeStr) => {
    const shortTime = typeof timeStr === 'string' ? timeStr.slice(0, 5) : '';
    if (!dateStr) return shortTime;

    const todayStr = new Date().toISOString().split('T')[0];
    if (dateStr === todayStr) {
        return shortTime ? `Сьогодні, ${shortTime}` : 'Сьогодні';
    }

    const parts = dateStr.split('-');
    if (parts.length === 3) {
        const shortDate = `${parts[2]}.${parts[1]}`;
        return shortTime ? `${shortDate} · ${shortTime}` : shortDate;
    }

    return shortTime ? `${dateStr} · ${shortTime}` : dateStr;
};

const STATUS_META = {
    pending: { label: 'В черзі', ...T.status.pending },
    preparing: { label: 'Готується', ...T.status.preparing },
    ready: { label: 'Готово', ...T.status.ready },
    cancelled: { label: 'Скасовано', ...T.status.cancelled },
};

const LOCAL_STATUS_META = {
    label: 'Надіслано',
    bg: T.accentSoft,
    border: T.borderStrong,
    text: T.accent,
};

const GuestOrdersList = ({
    orders,
    menu = [],
    isLoaded,
    error = null,
    isLocalOnly = false,
    onCancelOrder,
    onRepeatOrder,
    onGoToMenu,
}) => {
    const [orderToCancel, setOrderToCancel] = useState(null);
    const [actionError, setActionError] = useState('');

    const menuByName = useMemo(() => {
        const map = new Map();
        menu.forEach((item) => {
            if (item?.name) {
                map.set(item.name.trim().toLowerCase(), item);
            }
        });
        return map;
    }, [menu]);

    const summary = useMemo(() => {
        let totalDrinks = 0;
        let totalMin = 0;
        let totalMax = 0;
        let activeCount = 0;

        orders.forEach((order) => {
            const status = getEffectiveOrderStatus(order);
            if (status === 'cancelled') return;

            const qty = Number(order.quantity) > 0 ? Number(order.quantity) : 1;
            totalDrinks += qty;
            if (status === 'pending' || status === 'preparing') {
                activeCount += 1;
            }

            const bounds = parseOrderPriceBounds(order);
            totalMin += bounds.min;
            totalMax += bounds.max;
        });

        return {
            totalDrinks,
            activeCount,
            totalPriceText: formatPriceRange(totalMin, totalMax),
        };
    }, [orders]);

    if (!isLoaded) {
        return (
            <ActivityIndicator
                size="large"
                color={T.accent}
                style={{ marginTop: 64 }}
            />
        );
    }

    if (error && orders.length === 0) {
        return (
            <View style={styles.emptyBox}>
                <View style={[styles.emptyIconWrap, styles.errorIconWrap]}>
                    <Ionicons
                        name="alert-circle-outline"
                        size={30}
                        color={T.status.cancelled.text}
                    />
                </View>
                <Text style={styles.emptyTitle}>Не вдалося завантажити</Text>
                <Text style={styles.emptySubtitle}>{error}</Text>
                <Pressable
                    style={({ pressed }) => [
                        styles.goMenuBtn,
                        pressed && { opacity: 0.88 },
                    ]}
                    accessibilityRole="button"
                    onPress={onGoToMenu}>
                    <Ionicons
                        name="wine-outline"
                        size={17}
                        color={T.accentText}
                    />
                    <Text style={styles.goMenuBtnText}>Повернутись до меню</Text>
                </Pressable>
            </View>
        );
    }

    if (orders.length === 0) {
        return (
            <View style={styles.emptyBox}>
                <View style={styles.emptyIconWrap}>
                    <Ionicons
                        name="receipt-outline"
                        size={30}
                        color={T.textMuted}
                    />
                </View>
                <Text style={styles.emptyTitle}>
                    У вас поки що немає замовлень
                </Text>
                <Text style={styles.emptySubtitle}>
                    {isLocalOnly
                        ? 'Оберіть напій у меню — замовлення, зроблені з цього пристрою, збережуться тут.'
                        : 'Оберіть напій у меню, і бармен одразу отримає ваше замовлення.'}
                </Text>
                <Pressable
                    style={({ pressed }) => [
                        styles.goMenuBtn,
                        pressed && { opacity: 0.88 },
                    ]}
                    accessibilityRole="button"
                    onPress={onGoToMenu}>
                    <Ionicons
                        name="wine-outline"
                        size={17}
                        color={T.accentText}
                    />
                    <Text style={styles.goMenuBtnText}>Перейти до меню</Text>
                </Pressable>
            </View>
        );
    }

    return (
        <View style={styles.wrapper}>
            {!!(error || actionError) && (
                <View style={styles.errorBanner}>
                    <Ionicons
                        name="alert-circle-outline"
                        size={18}
                        color={T.status.cancelled.text}
                    />
                    <Text style={styles.errorBannerText}>
                        {actionError || error}
                    </Text>
                </View>
            )}

            <View style={styles.summaryCard}>
                {isLocalOnly ? (
                    <>
                        <View style={styles.summaryItem}>
                            <Text style={styles.summaryLabel}>Замовлень</Text>
                            <Text style={styles.summaryValue}>
                                {orders.length}
                            </Text>
                        </View>

                        <View style={styles.summaryDivider} />

                        <View style={styles.summaryItem}>
                            <Text style={styles.summaryLabel}>Напоїв</Text>
                            <Text style={styles.summaryValue}>
                                {summary.totalDrinks}
                            </Text>
                        </View>
                    </>
                ) : (
                    <>
                        <View style={styles.summaryItem}>
                            <Text style={styles.summaryLabel}>Напоїв</Text>
                            <Text style={styles.summaryValue}>
                                {summary.totalDrinks}
                            </Text>
                        </View>

                        <View style={styles.summaryDivider} />

                        <View style={styles.summaryItem}>
                            <Text style={styles.summaryLabel}>В черзі</Text>
                            <Text style={styles.summaryValue}>
                                {summary.activeCount}
                            </Text>
                        </View>
                    </>
                )}

                <View style={styles.summaryDivider} />

                <View style={styles.summaryItem}>
                    <Text style={styles.summaryLabel}>Сума</Text>
                    <Text style={[styles.summaryValue, styles.summaryPrice]}>
                        {summary.totalPriceText}
                    </Text>
                </View>
            </View>

            <View style={styles.list}>
                {orders.map((order) => {
                    const status = getEffectiveOrderStatus(order);
                    const meta = isLocalOnly
                        ? LOCAL_STATUS_META
                        : STATUS_META[status] || STATUS_META.pending;
                    const isInactive =
                        !isLocalOnly &&
                        (status === 'ready' || status === 'cancelled');
                    const qty =
                        Number(order.quantity) > 1 ? Number(order.quantity) : 1;
                    const matchedDrink = order.orderName
                        ? menuByName.get(order.orderName.trim().toLowerCase())
                        : null;

                    return (
                        <View
                            key={order.id}
                            style={[
                                styles.orderCard,
                                isInactive && styles.orderCardInactive,
                            ]}>
                            <View style={styles.orderHeader}>
                                <View style={styles.orderTitleRow}>
                                    <Text
                                        style={styles.orderName}
                                        numberOfLines={2}>
                                        {order.orderName}
                                        {qty > 1 ? ` × ${qty}` : ''}
                                    </Text>
                                    <View
                                        style={[
                                            styles.statusBadge,
                                            {
                                                backgroundColor: meta.bg,
                                                borderColor: meta.border,
                                            },
                                        ]}>
                                        <Text
                                            style={[
                                                styles.statusBadgeText,
                                                { color: meta.text },
                                            ]}>
                                            {meta.label}
                                        </Text>
                                    </View>
                                </View>
                                <Text style={styles.orderTime}>
                                    {formatOrderTimestamp(
                                        order.date,
                                        order.time
                                    )}
                                </Text>
                            </View>

                            {!!order.comment && (
                                <View style={styles.commentBox}>
                                    <Ionicons
                                        name="chatbubble-ellipses-outline"
                                        size={14}
                                        color={T.accent}
                                    />
                                    <Text style={styles.commentText}>
                                        {order.comment}
                                    </Text>
                                </View>
                            )}

                            <View style={styles.orderFooter}>
                                <Text style={styles.orderPrice}>
                                    {order.price}
                                </Text>

                                <View style={styles.footerActions}>
                                    {matchedDrink && onRepeatOrder && (
                                        <Pressable
                                            style={({ pressed }) => [
                                                styles.repeatBtn,
                                                pressed && { opacity: 0.85 },
                                            ]}
                                            accessibilityRole="button"
                                            accessibilityLabel={`Повторити ${order.orderName}`}
                                            onPress={() =>
                                                onRepeatOrder(matchedDrink.id)
                                            }>
                                            <Ionicons
                                                name="refresh"
                                                size={14}
                                                color={T.textPrimary}
                                            />
                                            <Text style={styles.repeatBtnText}>
                                                Повторити
                                            </Text>
                                        </Pressable>
                                    )}

                                    {!isLocalOnly && status === 'pending' && (
                                        <Pressable
                                            style={({ pressed }) => [
                                                styles.cancelBtn,
                                                pressed && { opacity: 0.85 },
                                            ]}
                                            accessibilityRole="button"
                                            accessibilityLabel={`Скасувати ${order.orderName}`}
                                            onPress={() => {
                                                setActionError('');
                                                setOrderToCancel(order);
                                            }}>
                                            <Ionicons
                                                name="close"
                                                size={15}
                                                color={T.status.cancelled.text}
                                            />
                                            <Text style={styles.cancelBtnText}>
                                                Скасувати
                                            </Text>
                                        </Pressable>
                                    )}
                                </View>
                            </View>
                        </View>
                    );
                })}
            </View>

            {orderToCancel && (
                <ConfirmDialog
                    visible={!!orderToCancel}
                    setVisible={(v) => {
                        if (!v) setOrderToCancel(null);
                    }}
                    confirmationText={`Скасувати замовлення «${orderToCancel.orderName}»${
                        Number(orderToCancel.quantity) > 1
                            ? ` × ${Number(orderToCancel.quantity)}`
                            : ''
                    }?`}
                    trueOptionText="Так"
                    falseOptionText="Ні"
                    callback={async () => {
                        const ok = await onCancelOrder(orderToCancel.id);
                        if (ok === false) {
                            setActionError(
                                'Не вдалося скасувати замовлення. Спробуйте ще раз.'
                            );
                        }
                        setOrderToCancel(null);
                    }}
                />
            )}
        </View>
    );
};

export default GuestOrdersList;

const styles = StyleSheet.create({
    wrapper: {
        width: '100%',
        gap: 16,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: T.status.cancelled.bg,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
        borderRadius: 12,
        paddingHorizontal: 14,
        paddingVertical: 11,
    },
    errorBannerText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.status.cancelled.text,
        lineHeight: 18,
    },
    summaryCard: {
        width: '100%',
        backgroundColor: T.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingVertical: 14,
        paddingHorizontal: 12,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    summaryItem: {
        flex: 1,
        alignItems: 'center',
        gap: 4,
    },
    summaryDivider: {
        width: 1,
        height: 28,
        backgroundColor: T.border,
    },
    summaryLabel: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        textAlign: 'center',
    },
    summaryValue: {
        fontFamily: T.fontSans,
        fontSize: 18,
        fontWeight: '700',
        color: T.textPrimary,
        textAlign: 'center',
        fontVariant: ['tabular-nums'],
    },
    summaryPrice: {
        color: T.accent,
    },
    list: {
        width: '100%',
        gap: 10,
    },
    orderCard: {
        width: '100%',
        backgroundColor: T.surface,
        borderRadius: 14,
        padding: 16,
        borderWidth: 1,
        borderColor: T.border,
        gap: 10,
    },
    orderCardInactive: {
        opacity: 0.72,
    },
    orderHeader: {
        gap: 4,
    },
    orderTitleRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    orderName: {
        fontFamily: T.fontSans,
        fontSize: 17,
        fontWeight: '700',
        color: T.textPrimary,
        flex: 1,
        lineHeight: 22,
    },
    statusBadge: {
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        borderWidth: 1,
    },
    statusBadgeText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
    },
    orderTime: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    commentBox: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 8,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    commentText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textSecondary,
        lineHeight: 18,
    },
    orderFooter: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 10,
        borderTopWidth: 1,
        borderTopColor: T.border,
        gap: 10,
        flexWrap: 'wrap',
    },
    footerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    orderPrice: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    repeatBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        minHeight: 38,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 9,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    repeatBtnText: {
        color: T.textPrimary,
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
    },
    cancelBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        minHeight: 38,
        paddingHorizontal: 12,
        paddingVertical: 7,
        borderRadius: 9,
        backgroundColor: T.dangerSoft,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
    },
    cancelBtnText: {
        color: T.status.cancelled.text,
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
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
    errorIconWrap: {
        backgroundColor: T.status.cancelled.bg,
        borderColor: T.status.cancelled.border,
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
    goMenuBtn: {
        marginTop: 6,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.accent,
        paddingHorizontal: 20,
        paddingVertical: 11,
        borderRadius: 11,
    },
    goMenuBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
});
