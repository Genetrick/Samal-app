// One app, one Firebase project per team. Each team's data, admin login and codes are separate.
// A team's link adds ?team=<key>, for example https://genetrick.github.io/Samal-app/?team=b
// The team without ?team= is "a".
// Firebase console → Project settings → General → Your apps → Web app → Config.
// These values are not secret: access is enforced by each project's firestore.rules.
export const TEAMS = {
  a: {
    name: '',
    firebaseConfig: {
      apiKey: "AIzaSyC805z7qphlQlikaZYehOHLO0oJp8CKqYY",
      authDomain: "samal-a459d.firebaseapp.com",
      projectId: "samal-a459d",
      storageBucket: "samal-a459d.firebasestorage.app",
      messagingSenderId: "494138534476",
      appId: "1:494138534476:web:704ef76a633328543de2e9"
    }
  },
  b: {
    name: 'צוות 2',
    firebaseConfig: {
      apiKey: "PASTE_API_KEY",
      authDomain: "PASTE.firebaseapp.com",
      projectId: "PASTE",
      storageBucket: "PASTE.firebasestorage.app",
      messagingSenderId: "PASTE",
      appId: "PASTE"
    }
  }
};

// The admin signs in with a user name. Firebase needs an email, so the app adds this domain:
// user name "micky" → micky@samal.local. Create the admin in Firebase with that full address.
export const USER_DOMAIN = "samal.local";
