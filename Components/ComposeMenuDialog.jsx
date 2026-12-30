import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { Dialog } from '@rneui/base';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import useResponsive from '../hooks/useResponsive';
import { BARMAN_THEME as T } from '../constants/barmanTheme';
import {
    buildMenuComposePlan,
    formatMissingIngredients,
} from '../utils/menuAvailability';

const ComposeRow = ({
    drink,
    subtitle,
    subtitleAlert = false,
    checked,
    disabled = false,
    onToggle,
}) => (
    <Pressable
        style={({ pressed }) => [
            styles.row,
            checked && styles.rowSelected,
            pressed && !disabled && { opacity: 0.85 },
        ]}
        disabled={disabled}
        accessibilityRole="checkbox"
        accessibilityState={{ checked, disabled }}
        onPress={onToggle}>
        {drink.image ? (
            <Image
                style={styles.thumb}
                source={drink.image}
                contentFit="cover"
                transition={200}
            />
        ) : (
            <View style={[styles.thumb, styles.thumbPlaceholder]}>
                <Ionicons name="wine-outline" size={18} color={T.textMuted} />
            </View>
        )}

        <View style={styles.rowBody}>
            <Text style={styles.rowName} numberOfLines={1}>
                {drink.name}
            </Text>
            {!!subtitle && (
                <Text
                    style={[
                        styles.rowSubtitle,
                        subtitleAlert && styles.rowSubtitleAlert,
                    ]}
                    numberOfLines={1}>
                    {subtitle}
                </Text>
            )}
        </View>

        <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
            {checked && (
                <Ionicons name="checkmark" size={15} color={T.accentText} />
            )}
        </View>
    </Pressable>
);

const ComposeMenuDialog = ({
    isVisible,
    setIsVisible,
    menu,
    storage,
    onApplyChanges,
}) => {
    const { width, height } = useResponsive();
    const isCompact = width < 600;

    const [snapshotPlan, setSnapshotPlan] = useState(() =>
        buildMenuComposePlan(menu, storage)
    );
    const [selectedEnableIds, setSelectedEnableIds] = useState(
        () => new Set(snapshotPlan.toEnable.map((x) => String(x.drink.id)))
    );
    const [selectedDisableIds, setSelectedDisableIds] = useState(
        () => new Set(snapshotPlan.toDisable.map((x) => String(x.drink.id)))
    );
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');

    useEffect(() => {
        if (!isVisible) return;
        const plan = buildMenuComposePlan(menu, storage);
        setSnapshotPlan(plan);
        setSelectedEnableIds(
            new Set(plan.toEnable.map((x) => String(x.drink.id)))
        );
        setSelectedDisableIds(
            new Set(plan.toDisable.map((x) => String(x.drink.id)))
        );
        setIsSubmitting(false);
        setSubmitError('');
    }, [isVisible]);

    const plan = snapshotPlan;

    const toggleEnableId = (id) => {
        if (isSubmitting) return;
        const key = String(id);
        setSelectedEnableIds((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
        if (submitError) setSubmitError('');
    };

    const toggleDisableId = (id) => {
        if (isSubmitting) return;
        const key = String(id);
        setSelectedDisableIds((prev) => {
            const next = new Set(prev);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            return next;
        });
        if (submitError) setSubmitError('');
    };

    const allEnableSelected =
        plan.toEnable.length > 0 &&
        selectedEnableIds.size === plan.toEnable.length;
    const allDisableSelected =
        plan.toDisable.length > 0 &&
        selectedDisableIds.size === plan.toDisable.length;

    const handleToggleAllEnable = () => {
        if (allEnableSelected) {
            setSelectedEnableIds(new Set());
        } else {
            setSelectedEnableIds(
                new Set(plan.toEnable.map((x) => String(x.drink.id)))
            );
        }
        if (submitError) setSubmitError('');
    };

    const handleToggleAllDisable = () => {
        if (allDisableSelected) {
            setSelectedDisableIds(new Set());
        } else {
            setSelectedDisableIds(
                new Set(plan.toDisable.map((x) => String(x.drink.id)))
            );
        }
        if (submitError) setSubmitError('');
    };

    const enableCount = selectedEnableIds.size;
    const disableCount = selectedDisableIds.size;
    const totalSelected = enableCount + disableCount;
    const hasSuggestions =
        plan.toEnable.length > 0 || plan.toDisable.length > 0;
    const resultingVisibleCount = plan.visibleCount + enableCount;

    const summaryParts = [];
    if (enableCount > 0) summaryParts.push(`↑${enableCount}`);
    if (disableCount > 0) summaryParts.push(`↓${disableCount}`);
    const applyLabel =
        summaryParts.length > 0
            ? `Застосувати (${summaryParts.join(' / ')})`
            : 'Застосувати';

    const handleClose = () => {
        if (isSubmitting) return;
        setIsVisible(false);
    };

    const handleApply = async () => {
        if (totalSelected === 0 || isSubmitting) return;
        setIsSubmitting(true);
        setSubmitError('');

        const changes = [
            ...Array.from(selectedEnableIds).map((id) => ({
                id,
                activeForOrder: true,
            })),
            ...Array.from(selectedDisableIds).map((id) => ({
                id,
                activeForOrder: false,
            })),
        ];

        try {
            const result = await onApplyChanges(changes);
            if (result?.ok) {
                setIsVisible(false);
            } else {
                setSubmitError(
                    result?.error ||
                        'Не вдалося зберегти зміни. Перевірте з’єднання та спробуйте ще раз.'
                );
            }
        } catch (err) {
            console.error('Failed to apply menu composition changes:', err);
            setSubmitError(
                'Не вдалося зберегти зміни. Перевірте з’єднання та спробуйте ще раз.'
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog
            isVisible={isVisible}
            overlayStyle={[
                styles.dialogWindow,
                isCompact && styles.dialogWindowCompact,
                { maxHeight: Math.round(height * 0.88) },
            ]}
            onBackdropPress={handleClose}
            animationType="fade">
            <View style={styles.header}>
                <View style={styles.headerTextWrap}>
                    <Text style={styles.dialogTitle}>Скласти зі сховища</Text>
                    <Text style={styles.dialogSubtitle}>
                        Оберіть позиції, які потрібно увімкнути або прибрати з
                        меню
                    </Text>
                </View>
                <Pressable
                    style={styles.closeBtn}
                    onPress={handleClose}
                    disabled={isSubmitting}
                    accessibilityRole="button"
                    accessibilityLabel="Закрити">
                    <Ionicons name="close" size={20} color={T.textSecondary} />
                </Pressable>
            </View>

            {!hasSuggestions ? (
                <View style={styles.syncedBox}>
                    <View style={styles.syncedIconWrap}>
                        <Ionicons
                            name="checkmark-circle-outline"
                            size={34}
                            color={T.status.ready.text}
                        />
                    </View>
                    <Text style={styles.syncedTitle}>
                        Меню вже відповідає сховищу
                    </Text>
                    <Text style={styles.syncedDesc}>
                        Зараз гості бачать {plan.visibleCount} напоїв із{' '}
                        {plan.totalCount}. Усі доступні позиції вже увімкнені, а
                        недоступні вимкнені.
                    </Text>
                    <Pressable
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            styles.syncedCloseBtn,
                            pressed && { opacity: 0.88 },
                        ]}
                        onPress={handleClose}>
                        <Text style={styles.primaryBtnText}>Закрити</Text>
                    </Pressable>
                </View>
            ) : (
                <>
                    <ScrollView
                        style={[
                            styles.listScroll,
                            { maxHeight: Math.round(height * 0.5) },
                        ]}
                        contentContainerStyle={styles.listContent}
                        nestedScrollEnabled>
                        {plan.toEnable.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        Додати в меню ({plan.toEnable.length})
                                    </Text>
                                    <Pressable
                                        onPress={handleToggleAllEnable}
                                        disabled={isSubmitting}>
                                        <Text style={styles.toggleAllText}>
                                            {allEnableSelected
                                                ? 'Зняти всі'
                                                : 'Обрати всі'}
                                        </Text>
                                    </Pressable>
                                </View>

                                {plan.toEnable.map(({ drink, info }) => {
                                    const key = String(drink.id);
                                    const priceHint =
                                        info.isFree || info.maxPrice > 0
                                            ? info.priceText
                                            : 'Інгредієнти в наявності';
                                    return (
                                        <ComposeRow
                                            key={key}
                                            drink={drink}
                                            subtitle={priceHint}
                                            checked={selectedEnableIds.has(key)}
                                            disabled={isSubmitting}
                                            onToggle={() => toggleEnableId(key)}
                                        />
                                    );
                                })}
                            </View>
                        )}

                        {plan.toDisable.length > 0 && (
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <Text style={styles.sectionTitle}>
                                        Прибрати з меню — бракує інгр. (
                                        {plan.toDisable.length})
                                    </Text>
                                    <Pressable
                                        onPress={handleToggleAllDisable}
                                        disabled={isSubmitting}>
                                        <Text style={styles.toggleAllText}>
                                            {allDisableSelected
                                                ? 'Зняти всі'
                                                : 'Обрати всі'}
                                        </Text>
                                    </Pressable>
                                </View>

                                {plan.toDisable.map(({ drink, info }) => {
                                    const key = String(drink.id);
                                    const missing = formatMissingIngredients(
                                        info.missingIngredients
                                    );
                                    return (
                                        <ComposeRow
                                            key={key}
                                            drink={drink}
                                            subtitle={
                                                missing
                                                    ? `Бракує: ${missing}`
                                                    : 'Бракує інгредієнтів'
                                            }
                                            subtitleAlert
                                            checked={selectedDisableIds.has(
                                                key
                                            )}
                                            disabled={isSubmitting}
                                            onToggle={() =>
                                                toggleDisableId(key)
                                            }
                                        />
                                    );
                                })}
                            </View>
                        )}
                    </ScrollView>

                    {!!submitError && (
                        <View style={styles.errorBanner}>
                            <Ionicons
                                name="alert-circle-outline"
                                size={16}
                                color={T.status.cancelled.text}
                            />
                            <Text style={styles.errorBannerText}>
                                {submitError}
                            </Text>
                        </View>
                    )}

                    <View style={styles.footerSummary}>
                        <Ionicons
                            name="eye-outline"
                            size={15}
                            color={T.status.ready.text}
                        />
                        <Text style={styles.footerSummaryText}>
                            Після застосування гості бачитимуть:{' '}
                            <Text style={styles.footerSummaryCount}>
                                {resultingVisibleCount}
                            </Text>{' '}
                            напоїв
                        </Text>
                    </View>

                    <View style={styles.actionsRow}>
                        <Pressable
                            style={({ pressed }) => [
                                styles.secondaryBtn,
                                isSubmitting && styles.btnDisabled,
                                pressed && !isSubmitting && { opacity: 0.85 },
                            ]}
                            disabled={isSubmitting}
                            onPress={handleClose}>
                            <Text
                                style={styles.secondaryBtnText}
                                numberOfLines={1}>
                                Скасувати
                            </Text>
                        </Pressable>

                        <Pressable
                            style={({ pressed }) => [
                                styles.primaryBtn,
                                (totalSelected === 0 || isSubmitting) &&
                                    styles.btnDisabled,
                                pressed &&
                                    totalSelected > 0 &&
                                    !isSubmitting && { opacity: 0.88 },
                            ]}
                            disabled={totalSelected === 0 || isSubmitting}
                            onPress={handleApply}>
                            {isSubmitting ? (
                                <ActivityIndicator
                                    size="small"
                                    color={T.accentText}
                                />
                            ) : (
                                <Text
                                    style={styles.primaryBtnText}
                                    numberOfLines={1}>
                                    {applyLabel}
                                </Text>
                            )}
                        </Pressable>
                    </View>
                </>
            )}
        </Dialog>
    );
};

export default ComposeMenuDialog;

const styles = StyleSheet.create({
    dialogWindow: {
        width: '94%',
        maxWidth: 560,
        borderRadius: 16,
        padding: 20,
        gap: 14,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    dialogWindowCompact: {
        padding: 15,
        gap: 12,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: 12,
    },
    headerTextWrap: {
        flex: 1,
        gap: 3,
    },
    dialogTitle: {
        fontFamily: T.fontDisplay,
        fontSize: 20,
        color: T.textPrimary,
    },
    dialogSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        lineHeight: 18,
    },
    closeBtn: {
        padding: 4,
    },
    listScroll: {
        width: '100%',
    },
    listContent: {
        gap: 16,
        paddingBottom: 4,
    },
    section: {
        gap: 8,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
    },
    sectionTitle: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '700',
        color: T.textSecondary,
    },
    toggleAllText: {
        fontFamily: T.fontSans,
        fontSize: 12,
        fontWeight: '700',
        color: T.accent,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 9,
        borderRadius: 11,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
    },
    rowSelected: {
        borderColor: T.borderStrong,
        backgroundColor: T.surfaceElevated,
    },
    thumb: {
        width: 40,
        height: 40,
        borderRadius: 8,
    },
    thumbPlaceholder: {
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rowBody: {
        flex: 1,
        minWidth: 0,
        gap: 2,
    },
    rowName: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.textPrimary,
    },
    rowSubtitle: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
    },
    rowSubtitleAlert: {
        color: T.status.cancelled.text,
    },
    checkbox: {
        width: 22,
        height: 22,
        borderRadius: 6,
        borderWidth: 1.5,
        borderColor: T.borderStrong,
        backgroundColor: T.bg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxChecked: {
        backgroundColor: T.accent,
        borderColor: T.accent,
    },
    syncedBox: {
        alignItems: 'center',
        paddingVertical: 20,
        gap: 10,
    },
    syncedIconWrap: {
        width: 56,
        height: 56,
        borderRadius: 16,
        backgroundColor: T.status.ready.bg,
        borderWidth: 1,
        borderColor: T.status.ready.border,
        alignItems: 'center',
        justifyContent: 'center',
    },
    syncedTitle: {
        fontFamily: T.fontSans,
        fontSize: 16,
        fontWeight: '700',
        color: T.textPrimary,
        textAlign: 'center',
    },
    syncedDesc: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textMuted,
        textAlign: 'center',
        lineHeight: 19,
        maxWidth: 360,
    },
    syncedCloseBtn: {
        flex: 0,
        marginTop: 6,
        paddingHorizontal: 28,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: T.status.cancelled.bg,
        borderWidth: 1,
        borderColor: T.status.cancelled.border,
        borderRadius: 10,
        paddingHorizontal: 12,
        paddingVertical: 9,
    },
    errorBannerText: {
        flex: 1,
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.status.cancelled.text,
        lineHeight: 17,
    },
    footerSummary: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 10,
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.border,
    },
    footerSummaryText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        color: T.textSecondary,
    },
    footerSummaryCount: {
        fontWeight: '700',
        color: T.status.ready.text,
        fontVariant: ['tabular-nums'],
    },
    actionsRow: {
        flexDirection: 'row',
        gap: 10,
        width: '100%',
    },
    secondaryBtn: {
        flex: 1,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        paddingHorizontal: 12,
        paddingVertical: 11,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    secondaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    primaryBtn: {
        flex: 1.4,
        backgroundColor: T.accent,
        paddingHorizontal: 12,
        paddingVertical: 11,
        borderRadius: 10,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
    btnDisabled: {
        opacity: 0.45,
    },
});
