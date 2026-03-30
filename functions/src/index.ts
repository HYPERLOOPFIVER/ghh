import * as admin from 'firebase-admin';
import { onDocumentUpdated, onDocumentCreated } from 'firebase-functions/v2/firestore';
import { Expo, ExpoPushMessage } from 'expo-server-sdk';

admin.initializeApp();
const expo = new Expo();

// ── Helper: get push token ────────────────────────────────────────────────────

async function getPushToken(userId: string): Promise<string | null> {
  try {
    const userDoc = await admin.firestore().doc(`users/${userId}`).get();
    const token = userDoc.data()?.expoPushToken;
    if (!token || !Expo.isExpoPushToken(token)) return null;
    return token;
  } catch {
    return null;
  }
}

// ── Helper: send push notification ───────────────────────────────────────────

async function sendPush(
  token: string,
  title: string,
  body: string,
  data: Record<string, unknown> = {}
) {
  const message: ExpoPushMessage = {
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
    } catch (e) {
      console.error('Push failed:', e);
    }
  }
}

// ── TRIGGER 1: Booking status changes → notify patient ────────────────────────

export const onBookingStatusChange = onDocumentUpdated(
  'bookings/{bookingId}',
  async (event) => {
    const before = event.data?.before.data();
    const after  = event.data?.after.data();

    if (!before || !after) return;
    if (before.status === after.status) return;

    const userId     = after.userId as string;
    const bookingId  = event.params.bookingId;
    const doctorName = (after.doctorName as string) || 'Your doctor';
    const newStatus  = after.status as string;
    const dateHint   = (after.appointmentDateHint || after.appointmentDateStr || '') as string;

    const token = await getPushToken(userId);
    if (!token) return;

    const messages: Record<string, { title: string; body: string }> = {
      confirmed: {
        title: '✅ Appointment Confirmed!',
        body:  `Dr. ${doctorName} confirmed your booking.${dateHint ? ` · ${dateHint}` : ''}`,
      },
      cancelled: {
        title: '❌ Booking Cancelled',
        body:  `Dr. ${doctorName} cancelled your appointment.`,
      },
      completed: {
        title: '🏁 Visit Completed',
        body:  `Your visit with Dr. ${doctorName} is complete. Check Medical Records for prescription.`,
      },
    };

    const msg = messages[newStatus];
    if (!msg) return;

    await sendPush(token, msg.title, msg.body, { bookingId, status: newStatus });
  }
);

// ── TRIGGER 2: Callback booking created → notify patient ─────────────────────

export const onCallbackCreated = onDocumentCreated(
  'bookings/{bookingId}',
  async (event) => {
    const data      = event.data?.data();
    const bookingId = event.params.bookingId;

    if (!data || !data.isCallback) return;

    const token = await getPushToken(data.userId as string);
    if (!token) return;

    const doctorName = (data.doctorName as string) || 'Your doctor';
    const reason     = (data.callbackReason as string) || 'Follow-up appointment';
    const dateHint   = (data.appointmentDateHint || data.appointmentDateStr || '') as string;

    await sendPush(
      token,
      `📞 Dr. ${doctorName} wants to see you`,
      `${reason}${dateHint ? ` · ${dateHint}` : ''}`,
      { bookingId, isCallback: true }
    );
  }
);

// ── TRIGGER 3: Prescription added → notify patient ───────────────────────────

export const onSummaryCreated = onDocumentCreated(
  'summaries/{summaryId}',
  async (event) => {
    const data = event.data?.data();
    if (!data) return;

    const token = await getPushToken(data.userId as string);
    if (!token) return;

    const doctorName = (data.doctorName as string) || 'Your doctor';

    await sendPush(
      token,
      '💊 Prescription Ready',
      `Dr. ${doctorName} added your prescription. Open Medical Records to view.`,
      { type: 'summary' }
    );
  }
);