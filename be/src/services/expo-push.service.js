class ExpoPushService {
    constructor() {
        this.endpoint = 'https://exp.host/--/api/v2/push/send';
        this.receiptsEndpoint = 'https://exp.host/--/api/v2/push/getReceipts';
    }

    isExpoPushToken(value) {
        return typeof value === 'string' && /^ExponentPushToken\[.+\]$/.test(value);
    }

    async sendConnectionRequest({ pushToken, deviceCode, requestId, requesterName }) {
        if (!this.isExpoPushToken(pushToken)) {
            console.log('[Push][Backend] Skip push because token is invalid:', {
                deviceCode,
                pushToken
            });
            return { skipped: true, reason: 'invalid_token' };
        }

        console.log('[Push][Backend] Sending Expo push:', {
            deviceCode,
            requestId,
            requesterName,
            pushToken
        });

        const response = await fetch(this.endpoint, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                to: pushToken,
                sound: 'default',
                title: 'Có yêu cầu kết nối mới',
                body: `${requesterName || 'Người dùng'} muốn kết nối để xem màn hình của bạn.`,
                priority: 'high',
                data: {
                    type: 'connection_request',
                    requestId,
                    deviceCode,
                    requesterName: requesterName || 'Người dùng'
                }
            })
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            console.error('[Push][Backend] Expo push failed response:', payload);
            throw new Error(payload?.errors?.[0]?.message || 'Không thể gửi Expo push notification');
        }

        console.log('[Push][Backend] Expo push success:', payload);
        const ticket = Array.isArray(payload?.data) ? payload.data[0] : payload?.data;
        const ticketId = ticket?.id;
        if (ticketId) {
            this.scheduleReceiptCheck({
                ticketId,
                deviceCode,
                requestId
            });
        } else {
            console.log('[Push][Backend] Expo push response does not contain ticket id:', payload);
        }

        return payload;
    }

    scheduleReceiptCheck({ ticketId, deviceCode, requestId }) {
        setTimeout(async () => {
            try {
                const receipt = await this.getReceipt(ticketId);
                console.log('[Push][Backend] Expo push receipt:', {
                    deviceCode,
                    requestId,
                    ticketId,
                    receipt
                });
            } catch (error) {
                console.error('[Push][Backend] Expo push receipt error:', {
                    deviceCode,
                    requestId,
                    ticketId,
                    error: error.message
                });
            }
        }, 5000);
    }

    async getReceipt(ticketId) {
        const response = await fetch(this.receiptsEndpoint, {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Accept-encoding': 'gzip, deflate',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                ids: [ticketId]
            })
        });

        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(payload?.errors?.[0]?.message || 'Không thể lấy Expo push receipt');
        }

        return payload?.data?.[ticketId] || null;
    }
}

module.exports = new ExpoPushService();
