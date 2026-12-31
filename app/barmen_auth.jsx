import { useState, useEffect } from 'react';
import {
    StyleSheet,
    View,
    Text,
    TextInput,
    ActivityIndicator,
    Platform,
    Pressable,
} from 'react-native';
import { router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    onAuthStateChanged,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, firestore } from '../Firebase/firebaseConfig';
import ConfirmDialog from '../Components/ConfirmDialog';
import AlertDialog from '../Components/AlertDialog';
import useSessionStore from '../state/sessionStore';
import { BARMAN_THEME as T } from '../constants/barmanTheme';

const BarmenAuth = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [isLoadingAuth, setIsLoadingAuth] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [alertText, setAlertText] = useState('');
    const [showAlert, setShowAlert] = useState(false);
    const [confirmDialogVisible, setConfirmDialogVisible] = useState(false);

    const { barmanSessionActive, setBarmanSession } = useSessionStore();

    const email = `${username.trim()}@barapp.com`;

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (user) => {
            if (user) {
                setBarmanSession(user.email);
                router.replace('/(barman-tabs)/orders');
            } else {
                setIsLoadingAuth(false);
            }
        });

        return () => unsubscribe();
    }, []);

    const printAlert = (text) => {
        setAlertText(text);
        setShowAlert(true);
    };

    const isValidAuth = (u, p) => {
        const checkString = (str, minLength = 3) => {
            if (typeof str !== 'string') return false;
            str = str.trim();
            if (str.length < minLength || str.length > 20) return false;
            return /^[A-Za-z0-9]+$/u.test(str);
        };
        return checkString(u) && checkString(p, 6);
    };

    const handleRegister = async () => {
        setIsSubmitting(true);
        try {
            await createUserWithEmailAndPassword(auth, email, password);
            await setDoc(doc(firestore, 'bars', email.toLowerCase()), {
                createdAt: Date.now(),
            });
            printAlert('Обліковий запис успішно створено!');
        } catch (error) {
            if (error.code === 'auth/email-already-in-use') {
                printAlert('Цей користувач вже існує! Перевірте пароль.');
            } else {
                printAlert('Помилка при створенні акаунта: ' + error.message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleLogin = async () => {
        setIsSubmitting(true);
        try {
            await signInWithEmailAndPassword(auth, email, password);
            router.replace('/(barman-tabs)/orders');
        } catch (error) {
            if (error.code === 'auth/invalid-credential') {
                setConfirmDialogVisible(true);
            } else {
                printAlert('Помилка входу: ' + error.message);
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = () => {
        if (isSubmitting) return;
        if (isValidAuth(username, password)) {
            handleLogin();
        } else {
            printAlert(
                'Назва бару має містити 3–20 латинських літер або цифр, а пароль — від 6 до 20 латинських літер/цифр.'
            );
        }
    };

    if (isLoadingAuth || barmanSessionActive) {
        return (
            <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color={T.accent} />
                {barmanSessionActive && (
                    <Text style={styles.loaderText}>Перенаправлення...</Text>
                )}
            </View>
        );
    }

    return (
        <View style={styles.window}>
            <Pressable
                style={({ pressed }) => [
                    styles.backButton,
                    pressed && { opacity: 0.8 },
                ]}
                onPress={() => router.replace('/')}>
                <Ionicons name="arrow-back" size={16} color={T.textPrimary} />
                <Text style={styles.backButtonText}>Назад</Text>
            </Pressable>

            <View style={styles.card}>
                <View style={styles.cardHeader}>
                    <View style={styles.iconBadge}>
                        <Ionicons
                            name="key-outline"
                            size={22}
                            color={T.accent}
                        />
                    </View>
                    <Text style={styles.title}>Вхід для бармена</Text>
                    <Text style={styles.subtitle}>
                        Увійдіть у свій бар або створіть новий
                    </Text>
                </View>

                <View style={styles.form}>
                    <View style={styles.field}>
                        <Text style={styles.label}>Назва бару</Text>
                        <TextInput
                            value={username}
                            onChangeText={setUsername}
                            style={styles.input}
                            placeholder="Напр.: velvetbar"
                            placeholderTextColor={T.textMuted}
                            autoCapitalize="none"
                            autoCorrect={false}
                            returnKeyType="next"
                        />
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Пароль</Text>
                        <View style={styles.passwordWrap}>
                            <TextInput
                                value={password}
                                onChangeText={setPassword}
                                style={styles.passwordInput}
                                placeholder="Мінімум 6 символів"
                                placeholderTextColor={T.textMuted}
                                secureTextEntry={!showPassword}
                                returnKeyType="done"
                                onSubmitEditing={handleSubmit}
                            />
                            <Pressable
                                style={styles.eyeBtn}
                                onPress={() => setShowPassword(!showPassword)}
                                accessibilityLabel="Показати або сховати пароль">
                                <Ionicons
                                    name={
                                        showPassword
                                            ? 'eye-off-outline'
                                            : 'eye-outline'
                                    }
                                    size={18}
                                    color={T.textMuted}
                                />
                            </Pressable>
                        </View>
                    </View>
                </View>

                <Pressable
                    style={({ pressed }) => [
                        styles.submitBtn,
                        (pressed || isSubmitting) && { opacity: 0.85 },
                    ]}
                    onPress={handleSubmit}
                    disabled={isSubmitting}>
                    {isSubmitting ? (
                        <ActivityIndicator size="small" color={T.accentText} />
                    ) : (
                        <Text style={styles.submitBtnText}>Увійти</Text>
                    )}
                </Pressable>

                <Text style={styles.hint}>
                    Латинські літери та цифри. Якщо такого бару ще немає —
                    запропонуємо створити його автоматично.
                </Text>
            </View>

            {confirmDialogVisible && (
                <ConfirmDialog
                    visible={confirmDialogVisible}
                    setVisible={setConfirmDialogVisible}
                    confirmationText={
                        'Невірний логін або пароль.\nСпробувати створити новий бар із цими даними?'
                    }
                    trueOptionText={'Створити'}
                    falseOptionText={'Ні'}
                    callback={handleRegister}
                />
            )}

            {showAlert && (
                <AlertDialog
                    visible={showAlert}
                    setVisible={setShowAlert}
                    alertText={alertText}
                />
            )}
        </View>
    );
};

export default BarmenAuth;

const styles = StyleSheet.create({
    window: {
        flex: 1,
        backgroundColor: T.bg,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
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
    },
    backButtonText: {
        fontFamily: T.fontSans,
        fontSize: 13,
        fontWeight: '600',
        color: T.textPrimary,
    },
    card: {
        width: '100%',
        maxWidth: 420,
        backgroundColor: T.surface,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: T.borderStrong,
        padding: 24,
        gap: 20,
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
    form: {
        width: '100%',
        gap: 14,
    },
    field: {
        gap: 6,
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
    passwordWrap: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: T.bg,
        borderWidth: 1,
        borderColor: T.borderStrong,
        borderRadius: 10,
        overflow: 'hidden',
    },
    passwordInput: {
        flex: 1,
        minWidth: 0,
        paddingHorizontal: 14,
        paddingVertical: 11,
        fontFamily: T.fontSans,
        fontSize: 15,
        color: T.textPrimary,
    },
    eyeBtn: {
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    submitBtn: {
        width: '100%',
        backgroundColor: T.accent,
        paddingVertical: 13,
        borderRadius: 11,
        alignItems: 'center',
        justifyContent: 'center',
    },
    submitBtnText: {
        fontFamily: T.fontSans,
        fontSize: 15,
        fontWeight: '700',
        color: T.accentText,
    },
    hint: {
        fontFamily: T.fontSans,
        fontSize: 12,
        color: T.textMuted,
        textAlign: 'center',
        lineHeight: 18,
    },
    loaderContainer: {
        flex: 1,
        backgroundColor: T.bg,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12,
    },
    loaderText: {
        fontFamily: T.fontSans,
        fontSize: 14,
        color: T.textSecondary,
    },
});
