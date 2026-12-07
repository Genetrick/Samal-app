// Firebase project settings.
// Firebase console → Project settings → General → Your apps → Web app → "SDK setup and configuration" → Config.
// Copy the values here. They are not secret: access is enforced by firestore.rules.
export const firebaseConfig = {
  apiKey: "AIzaSyC805z7qphlQlikaZYehOHLO0oJp8CKqYY",
  authDomain: "samal-a459d.firebaseapp.com",
  projectId: "samal-a459d",
  storageBucket: "samal-a459d.firebasestorage.app",
  messagingSenderId: "494138534476",
  appId: "1:494138534476:web:704ef76a633328543de2e9"
};

// The admin signs in with a user name. Firebase needs an email, so the app adds this domain:
// user name "micky" → micky@samal.local. Create the admin in Firebase with that full address.
export const USER_DOMAIN = "samal.local";
