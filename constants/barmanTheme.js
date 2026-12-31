import { Platform } from 'react-native';

export const BARMAN_THEME = {
    bg: '#24381F',
    surface: '#2E4628',
    surfaceHover: '#35502E',
    surfaceElevated: '#3A5733',
    border: 'rgba(255, 237, 210, 0.14)',
    borderStrong: 'rgba(255, 237, 210, 0.26)',
    textPrimary: '#FFEDD2',
    textSecondary: '#DCD2C1',
    textMuted: '#A8B7A1',
    accent: '#FFEDD2',
    accentHover: '#F5DFBE',
    accentText: '#24381F',
    accentSoft: 'rgba(255, 237, 210, 0.14)',
    status: {
        pending: {
            bg: 'rgba(255, 237, 210, 0.16)',
            border: 'rgba(255, 237, 210, 0.34)',
            text: '#FFEDD2',
        },
        preparing: {
            bg: 'rgba(255, 184, 164, 0.18)',
            border: 'rgba(255, 184, 164, 0.38)',
            text: '#FFB8A4',
        },
        ready: {
            bg: 'rgba(195, 224, 186, 0.16)',
            border: 'rgba(195, 224, 186, 0.35)',
            text: '#CBE3C4',
        },
        cancelled: {
            bg: 'rgba(217, 114, 92, 0.2)',
            border: 'rgba(217, 114, 92, 0.42)',
            text: '#F2B8A8',
        },
    },
    danger: '#D9725C',
    dangerSoft: 'rgba(217, 114, 92, 0.18)',
    fontDisplay: 'KyivTypeTitling-Bold',
    fontSans:
        Platform.OS === 'web'
            ? 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
            : undefined,
};
