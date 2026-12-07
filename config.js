// Firebase project settings.
// Firebase console → Project settings → General → Your apps → Web app → "SDK setup and configuration" → Config.
// Copy the values here. They are not secret: access is enforced by firestore.rules.
export const firebaseConfig = {
  apiKey: "PASTE_API_KEY",
  authDomain: "PASTE.firebaseapp.com",
  projectId: "PASTE",
  storageBucket: "PASTE.appspot.com",
  messagingSenderId: "PASTE",
  appId: "PASTE"
};

// The admin signs in with a user name. Firebase needs an email, so the app adds this domain:
// user name "micky" → micky@samal.local. Create the admin in Firebase with that full address.
export const USER_DOMAIN = "samal.local";
