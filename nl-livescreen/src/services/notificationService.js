import { AppState, Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { deviceService } from './deviceService';

let isConfigured = false;

export const notificationService = {
    configure() {
        if (isConfigured) {
            return;
        }

        Notifications.setNotificationHandler({
            handleNotification: async () => {
                const shouldSurface = AppState.currentState !== 'active';
                return {
                    shouldShowBanner: shouldSurface,
                    shouldShowList: shouldSurface,
                    shouldPlaySound: shouldSurface,
                    shouldSetBadge: false
                };
            }
        });

        isConfigured = true;
    },

    async register(deviceCode) {
        if (!deviceCode || !Device.isDevice) {
            console.log('[Push][Mobile] Skip register: missing deviceCode or not physical device');
            return null;
        }

        this.configure();

        const permissions = await Notifications.getPermissionsAsync();
        let finalStatus = permissions.status;
        console.log('[Push][Mobile] Current permission status:', finalStatus);

        if (finalStatus !== 'granted') {
            const request = await Notifications.requestPermissionsAsync();
            finalStatus = request.status;
            console.log('[Push][Mobile] Requested permission status:', finalStatus);
        }

        if (finalStatus !== 'granted') {
            console.log('[Push][Mobile] Permission not granted');
            return null;
        }

        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('default', {
                name: 'Mặc định',
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: '#2563eb'
            });
        }

        const projectId =
            Constants.expoConfig?.extra?.eas?.projectId ||
            Constants.easConfig?.projectId;

        if (!projectId) {
            console.error('[Push][Mobile] Missing EAS projectId');
            throw new Error('Thiếu EAS projectId để đăng ký push notification');
        }

        console.log('[Push][Mobile] Registering Expo push token with projectId:', projectId);
        const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
        const pushToken = tokenResponse?.data;
        console.log('[Push][Mobile] Expo push token result:', pushToken);

        if (!pushToken) {
            console.log('[Push][Mobile] No push token returned');
            return null;
        }

        await deviceService.registerPushToken(deviceCode, pushToken, {
            platform: Platform.OS,
            appState: AppState.currentState
        });
        console.log('[Push][Mobile] Push token synced to backend for device:', deviceCode);

        return pushToken;
    },

    addNotificationResponseListener(callback) {
        return Notifications.addNotificationResponseReceivedListener(callback);
    },

    async getLastNotificationResponse() {
        return Notifications.getLastNotificationResponseAsync();
    }
};
