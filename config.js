// One app, one Firebase project per team. Each team's data, admin login and codes are separate.
// A team's link adds ?team=<key>, for example https://genetrick.github.io/Samal-app/?team=zohar
// The team without ?team= is "a".
// Firebase console → Project settings → General → Your apps → Web app → Config.
// These values are not secret: access is enforced by each project's firestore.rules.
export const TEAMS = {
  a: {
    name: 'צוות מקונן',
    firebaseConfig: {
      apiKey: "AIzaSyC805z7qphlQlikaZYehOHLO0oJp8CKqYY",
      authDomain: "samal-a459d.firebaseapp.com",
      projectId: "samal-a459d",
      storageBucket: "samal-a459d.firebasestorage.app",
      messagingSenderId: "494138534476",
      appId: "1:494138534476:web:704ef76a633328543de2e9"
    }
  },
  zohar: {
    name: 'צוות זוהר',
    firebaseConfig: {
      apiKey: "AIzaSyAM4BAskk-pxFa837TXDe_sPn-sPDC8Smk",
      authDomain: "samal-teamzohar.firebaseapp.com",
      projectId: "samal-teamzohar",
      storageBucket: "samal-teamzohar.firebasestorage.app",
      messagingSenderId: "318240702459",
      appId: "1:318240702459:web:736ab62ecf2a93936d555e"
    }
  }
};

// The admin signs in with a user name. Firebase needs an email, so the app adds this domain:
// user name "micky" → micky@samal.local. Create the admin in Firebase with that full address.
export const USER_DOMAIN = "samal.local";
