import { Text, StyleSheet, Pressable } from 'react-native';
import { Dialog } from '@rneui/base';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const AlertDialog = ({
    visible,
    setVisible,
    alertText,
    alertTitle = 'Попередження',
}) => {
    return (
        <Dialog
            isVisible={visible}
            onBackdropPress={() => setVisible(false)}
            overlayStyle={styles.window}>
            <Text style={styles.title}>{alertTitle}</Text>
            <Text style={styles.text}>{alertText}</Text>
            <Pressable
                style={({ pressed }) => [
                    styles.okBtn,
                    pressed && { opacity: 0.88 },
                ]}
                onPress={() => setVisible(false)}>
                <Text style={styles.okBtnText}>Ок</Text>
            </Pressable>
        </Dialog>
    );
};

export default AlertDialog;

const styles = StyleSheet.create({
    window: {
        alignItems: 'center',
        width: '92%',
        maxWidth: 420,
        borderRadius: 16,
        padding: 22,
        gap: 14,
        backgroundColor: T.surface,
        borderWidth: 1,
        borderColor: T.borderStrong,
    },
    title: {
        textAlign: 'center',
        fontSize: 19,
        fontFamily: T.fontDisplay,
        color: T.textPrimary,
    },
    text: {
        textAlign: 'center',
        fontSize: 14,
        width: '100%',
        lineHeight: 21,
        fontFamily: T.fontSans,
        color: T.textSecondary,
    },
    okBtn: {
        marginTop: 4,
        paddingHorizontal: 28,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: T.accent,
        minWidth: 110,
        alignItems: 'center',
    },
    okBtnText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        fontWeight: '700',
        color: T.accentText,
    },
});
