import { useState } from 'react';
import {
    ActivityIndicator,
    Text,
    StyleSheet,
    View,
    Pressable,
} from 'react-native';
import { Dialog } from '@rneui/base';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const ConfirmDialog = ({
    visible,
    setVisible,
    confirmationText,
    trueOptionText = null,
    falseOptionText = null,
    callback = null,
    onCancel = null,
}) => {
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleDismiss = () => {
        if (isSubmitting) return;
        if (onCancel) {
            onCancel();
        }
        setVisible(false);
    };

    const handleConfirm = async () => {
        if (isSubmitting) return;
        setIsSubmitting(true);
        try {
            if (callback) {
                await callback();
            }
            setVisible(false);
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Dialog
            isVisible={visible}
            overlayStyle={styles.window}
            onBackdropPress={handleDismiss}>
            <Text style={styles.headerText}>{confirmationText}</Text>
            <View style={styles.actionsRow}>
                {falseOptionText && (
                    <Pressable
                        style={({ pressed }) => [
                            styles.secondaryBtn,
                            isSubmitting && styles.btnDisabled,
                            pressed && !isSubmitting && { opacity: 0.85 },
                        ]}
                        disabled={isSubmitting}
                        accessibilityRole="button"
                        onPress={handleDismiss}>
                        <Text style={styles.secondaryBtnText}>
                            {falseOptionText}
                        </Text>
                    </Pressable>
                )}
                {trueOptionText && (
                    <Pressable
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            isSubmitting && styles.btnDisabled,
                            pressed && !isSubmitting && { opacity: 0.88 },
                        ]}
                        disabled={isSubmitting}
                        accessibilityRole="button"
                        onPress={handleConfirm}>
                        {isSubmitting ? (
                            <ActivityIndicator
                                size="small"
                                color={T.accentText}
                            />
                        ) : (
                            <Text style={styles.primaryBtnText}>
                                {trueOptionText}
                            </Text>
                        )}
                    </Pressable>
                )}
            </View>
        </Dialog>
    );
};

export default ConfirmDialog;

const styles = StyleSheet.create({
    window: {
        alignItems: 'center',
        width: '92%',
        maxWidth: 420,
        borderRadius: 16,
        padding: 22,
        gap: 18,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    headerText: {
        textAlign: 'center',
        fontSize: 16,
        width: '100%',
        lineHeight: 24,
        fontFamily: T.fontSans,
        fontWeight: '600',
        color: T.textPrimary,
    },
    actionsRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 12,
        width: '100%',
    },
    primaryBtn: {
        flex: 1,
        minHeight: 44,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 10,
        backgroundColor: T.accent,
        alignItems: 'center',
        justifyContent: 'center',
    },
    primaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
    secondaryBtn: {
        flex: 1,
        minHeight: 44,
        paddingVertical: 10,
        paddingHorizontal: 16,
        borderRadius: 10,
        backgroundColor: T.surfaceElevated,
        borderWidth: 1,
        borderColor: T.borderStrong,
        alignItems: 'center',
        justifyContent: 'center',
    },
    secondaryBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '600',
        color: T.textPrimary,
    },
    btnDisabled: {
        opacity: 0.6,
    },
});
