import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

export const getOrderStatus = (order) => {
    if (order?.status) return order.status;
    return order?.archieved === true ? 'ready' : 'pending';
};

const STATUS_META = {
    pending: { label: 'Нове', ...T.status.pending },
    preparing: { label: 'Готується', ...T.status.preparing },
    ready: { label: 'Готово', ...T.status.ready },
    cancelled: { label: 'Скасовано', ...T.status.cancelled },
};

const Order = ({
    orderItemObj,
    menuItem,
    onUpdateStatus,
    onRequestCancel,
    onRequestDelete,
}) => {
    const [recipeOpen, setRecipeOpen] = useState(false);

    const status = getOrderStatus(orderItemObj);
    const meta = STATUS_META[status] || STATUS_META.pending;
    const qty = Number(orderItemObj.quantity) > 1 ? Number(orderItemObj.quantity) : 1;
    const ingredients = menuItem?.ingredients || [];

    return (
        <View style={styles.card}>
            <View style={styles.headerRow}>
                <Text style={styles.orderTitle} numberOfLines={2}>
                    {orderItemObj.orderName}
                    {qty > 1 ? ` × ${qty}` : ''}
                </Text>

                <View
                    style={[
                        styles.statusBadge,
                        { backgroundColor: meta.bg, borderColor: meta.border },
                    ]}>
                    <Text style={[styles.statusText, { color: meta.text }]}>
                        {meta.label}
                    </Text>
                </View>
            </View>

            <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                    <Ionicons
                        name="person-outline"
                        size={14}
                        color={T.textMuted}
                    />
                    <Text style={styles.clientText}>
                        {orderItemObj.clientName || 'Гість'}
                    </Text>
                </View>
                <Text style={styles.dateText}>
                    {orderItemObj.date} · {orderItemObj.time}
                </Text>
            </View>

            <View style={styles.priceRow}>
                <Text style={styles.priceText}>{orderItemObj.price}</Text>
                {ingredients.length > 0 && (
                    <Pressable
                        style={({ pressed }) => [
                            styles.recipeToggle,
                            pressed && { opacity: 0.8 },
                        ]}
                        onPress={() => setRecipeOpen(!recipeOpen)}>
                        <Ionicons
                            name={recipeOpen ? 'chevron-up' : 'book-outline'}
                            size={14}
                            color={T.accent}
                        />
                        <Text style={styles.recipeToggleText}>
                            {recipeOpen ? 'Сховати рецепт' : 'Рецепт'}
                        </Text>
                    </Pressable>
                )}
            </View>

            {!!orderItemObj.comment && (
                <View style={styles.commentBox}>
                    <Ionicons
                        name="chatbubble-ellipses-outline"
                        size={14}
                        color={T.accent}
                    />
                    <Text style={styles.commentText}>
                        {orderItemObj.comment}
                    </Text>
                </View>
            )}

            {recipeOpen && ingredients.length > 0 && (
                <View style={styles.recipeBox}>
                    {ingredients.map((ing, idx) => (
                        <View key={ing.id ?? idx} style={styles.recipeRow}>
                            <Text style={styles.recipeName}>{ing.name}</Text>
                            <Text style={styles.recipeAmount}>
                                {ing.quantity} {ing.units}
                            </Text>
                        </View>
                    ))}
                </View>
            )}

            <View style={styles.divider} />

            <View style={styles.actionsRow}>
                {status === 'pending' && (
                    <>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btnPrimary,
                                pressed && { opacity: 0.88 },
                            ]}
                            onPress={() =>
                                onUpdateStatus(orderItemObj.id, 'preparing')
                            }>
                            <Text style={styles.btnPrimaryText}>Готувати</Text>
                        </Pressable>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btnSuccess,
                                pressed && { opacity: 0.88 },
                            ]}
                            onPress={() =>
                                onUpdateStatus(orderItemObj.id, 'ready')
                            }>
                            <Ionicons
                                name="checkmark"
                                size={15}
                                color={T.status.ready.text}
                            />
                            <Text style={styles.btnSuccessText}>Готово</Text>
                        </Pressable>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btnGhostDanger,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={() => onRequestCancel(orderItemObj)}>
                            <Text style={styles.btnGhostDangerText}>
                                Скасувати
                            </Text>
                        </Pressable>
                    </>
                )}

                {status === 'preparing' && (
                    <>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btnPrimary,
                                { backgroundColor: '#CBE3C4' },
                                pressed && { opacity: 0.88 },
                            ]}
                            onPress={() =>
                                onUpdateStatus(orderItemObj.id, 'ready')
                            }>
                            <Ionicons
                                name="checkmark"
                                size={16}
                                color="#24381F"
                            />
                            <Text
                                style={[
                                    styles.btnPrimaryText,
                                    { color: '#24381F' },
                                ]}>
                                Готово
                            </Text>
                        </Pressable>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btnGhostDanger,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={() => onRequestCancel(orderItemObj)}>
                            <Text style={styles.btnGhostDangerText}>
                                Скасувати
                            </Text>
                        </Pressable>
                    </>
                )}

                {(status === 'ready' || status === 'cancelled') && (
                    <>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btnSecondary,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={() =>
                                onUpdateStatus(orderItemObj.id, 'pending')
                            }>
                            <Ionicons
                                name="arrow-undo-outline"
                                size={14}
                                color={T.textPrimary}
                            />
                            <Text style={styles.btnSecondaryText}>
                                Повернути
                            </Text>
                        </Pressable>
                        <Pressable
                            style={({ pressed }) => [
                                styles.btnGhostDanger,
                                pressed && { opacity: 0.85 },
                            ]}
                            onPress={() => onRequestDelete(orderItemObj)}>
                            <Ionicons
                                name="trash-outline"
                                size={14}
                                color={T.status.cancelled.text}
                            />
                            <Text style={styles.btnGhostDangerText}>
                                Видалити
                            </Text>
                        </Pressable>
                    </>
                )}
            </View>
        </View>
    );
};

export default Order;

const styles = StyleSheet.create({
    card: {
        width: '100%',
        backgroundColor: T.surface,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: T.border,
        padding: 16,
        gap: 10,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 10,
    },
    orderTitle: {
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
        borderRadius: 20,
        borderWidth: 1,
    },
    statusText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
    },
    metaRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 8,
    },
    metaItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    clientText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textSecondary,
    },
    dateText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        fontVariant: ['tabular-nums'],
    },
    priceRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 8,
    },
    priceText: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.accent,
        fontVariant: ['tabular-nums'],
    },
    recipeToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 7,
        backgroundColor: T.accentSoft,
    },
    recipeToggleText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '600',
        color: T.accent,
    },
    commentBox: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.surfaceElevated,
        borderRadius: 8,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: T.border,
    },
    commentText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textPrimary,
        flex: 1,
    },
    recipeBox: {
        backgroundColor: T.bg,
        borderRadius: 10,
        padding: 12,
        gap: 6,
        borderWidth: 1,
        borderColor: T.border,
    },
    recipeRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 10,
    },
    recipeName: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textPrimary,
    },
    recipeAmount: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textSecondary,
        fontVariant: ['tabular-nums'],
    },
    divider: {
        height: 1,
        backgroundColor: T.border,
        marginTop: 2,
    },
    actionsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 8,
    },
    btnPrimary: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: T.accent,
    },
    btnPrimaryText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '700',
        color: T.accentText,
    },
    btnSuccess: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 11,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: T.status.ready.bg,
        borderWidth: 1,
        borderColor: T.status.ready.border,
    },
    btnSuccessText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.status.ready.text,
    },
    btnSecondary: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.border,
    },
    btnSecondaryText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textPrimary,
    },
    btnGhostDanger: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 8,
        backgroundColor: T.dangerSoft,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
    },
    btnGhostDangerText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.status.cancelled.text,
    },
});
