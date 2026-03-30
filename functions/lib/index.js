"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onSummaryCreated = exports.onCallbackCreated = exports.onBookingStatusChange = void 0;
const admin = require("firebase-admin");
const firestore_1 = require("firebase-functions/v2/firestore");
const expo_server_sdk_1 = require("expo-server-sdk");
admin.initializeApp();
const expo = new expo_server_sdk_1.Expo();
// ── Helper: get push token ────────────────────────────────────────────────────
async function getPushToken(userId) {
    var _a;
    try {
        const userDoc = await admin.firestore().doc(`users/${userId}`).get();
        const token = (_a = userDoc.data()) === null || _a === void 0 ? void 0 : _a.expoPushToken;
        if (!token || !expo_server_sdk_1.Expo.isExpoPushToken(token))
            return null;
        return token;
    }
    catch (_b) {
        return null;
    }
}
// ── Helper: send push notification ───────────────────────────────────────────
async function sendPush(token, title, body, data = {}) {
    const message = {
        to: token,
        title,
        body,
        data,
        sound: 'default',
        priority: 'high',
    };
    const chunks = expo.chunkPushNotifications([message]);
    for (const chunk of chunks) {
        try {
            const receipts = await expo.sendPushNotificationsAsync(chunk);
            console.log('Push sent:', receipts);
        }
        catch (e) {
            console.error('Push failed:', e);
        }
    }
}
// ── TRIGGER 1: Booking status changes → notify patient ────────────────────────
exports.onBookingStatusChange = (0, firestore_1.onDocumentUpdated)('bookings/{bookingId}', async (event) => {
    var _a, _b;
    const before = (_a = event.data) === null || _a === void 0 ? void 0 : _a.before.data();
    const after = (_b = event.data) === null || _b === void 0 ? void 0 : _b.after.data();
    if (!before || !after)
        return;
    if (before.status === after.status)
        return;
    const userId = after.userId;
    const bookingId = event.params.bookingId;
    const doctorName = after.doctorName || 'Your doctor';
    const newStatus = after.status;
    const dateHint = (after.appointmentDateHint || after.appointmentDateStr || '');
    const token = await getPushToken(userId);
    if (!token)
        return;
    const messages = {
        confirmed: {
            title: '✅ Appointment Confirmed!',
            body: `Dr. ${doctorName} confirmed your booking.${dateHint ? ` · ${dateHint}` : ''}`,
        },
        cancelled: {
            title: '❌ Booking Cancelled',
            body: `Dr. ${doctorName} cancelled your appointment.`,
        },
        completed: {
            title: '🏁 Visit Completed',
            body: `Your visit with Dr. ${doctorName} is complete. Check Medical Records for prescription.`,
        },
    };
    const msg = messages[newStatus];
    if (!msg)
        return;
    await sendPush(token, msg.title, msg.body, { bookingId, status: newStatus });
});
// ── TRIGGER 2: Callback booking created → notify patient ─────────────────────
exports.onCallbackCreated = (0, firestore_1.onDocumentCreated)('bookings/{bookingId}', async (event) => {
    var _a;
    const data = (_a = event.data) === null || _a === void 0 ? void 0 : _a.data();
    const bookingId = event.params.bookingId;
    if (!data || !data.isCallback)
        return;
    const token = await getPushToken(data.userId);
    if (!token)
        return;
    const doctorName = data.doctorName || 'Your doctor';
    const reason = data.callbackReason || 'Follow-up appointment';
    const dateHint = (data.appointmentDateHint || data.appointmentDateStr || '');
    await sendPush(token, `📞 Dr. ${doctorName} wants to see you`, `${reason}${dateHint ? ` · ${dateHint}` : ''}`, { bookingId, isCallback: true });
});
// ── TRIGGER 3: Prescription added → notify patient ───────────────────────────
exports.onSummaryCreated = (0, firestore_1.onDocumentCreated)('summaries/{summaryId}', async (event) => {
    var _a;
    const data = (_a = event.data) === null || _a === void 0 ? void 0 : _a.data();
    if (!data)
        return;
    const token = await getPushToken(data.userId);
    if (!token)
        return;
    const doctorName = data.doctorName || 'Your doctor';
    await sendPush(token, '💊 Prescription Ready', `Dr. ${doctorName} added your prescription. Open Medical Records to view.`, { type: 'summary' });
});
//# sourceMappingURL=index.js.map