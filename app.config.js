export default () => ({
    expo: {
        name: 'Притулок бармена',
        slug: 'bar-app',
        version: '1.1.0',
        orientation: 'portrait',
        userInterfaceStyle: 'dark',
        icon: './assets/adaptive-icon.png',
        newArchEnabled: true,
        ios: {
            supportsTablet: true,
        },
        android: {
            package: 'com.maxymus989.barapp',
            permissions: ['FOREGROUND_SERVICE'],
            adaptiveIcon: {
                backgroundColor: '#ffffff',
            },
        },
        web: {
            bundler: 'metro',
            output: 'single',
        },
        plugins: [
            'expo-router',
            'expo-font',
            [
                'expo-splash-screen',
                {
                    image: './assets/adaptive-icon.png',
                    resizeMode: 'contain',
                    backgroundColor: '#ffffff',
                },
            ],
        ],
        extra: {
            firebase: {
                apiKey: process.env.FIREBASE_API_KEY,
                authDomain: process.env.FIREBASE_AUTH_DOMAIN,
                projectId: process.env.FIREBASE_PROJECT_ID,
                storageBucket: process.env.FIREBASE_STORAGE_BUCKET,
                messagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID,
                appId: process.env.FIREBASE_APP_ID,
                measurementId: process.env.FIREBASE_MEASUREMENT_ID,
            },
            eas: {
                projectId: '7a4c97f0-ccd1-4769-ae82-57596adfdc28',
            },
        },
    },
});
