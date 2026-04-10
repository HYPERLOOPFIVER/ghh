importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyAstdGS3FDlzR_ODf4qCPL7sPo8rCkSSKI",
  authDomain: "zivante-c3601.firebaseapp.com",
  projectId: "zivante-c3601",
  storageBucket: "zivante-c3601.firebasestorage.app",
  messagingSenderId: "1065306857265",
  appId: "1:1065306857265:web:8e4a8be62e66962c7d1a10"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  const notificationTitle = payload.notification.title;
  const notificationOptions = {
    body: payload.notification.body,
    icon: '/icon.png',
    badge: '/badge.png',
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
