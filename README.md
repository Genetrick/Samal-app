# Samal — team equipment tracker

A Hebrew (RTL) web app for tracking which team members received which equipment, plus the צל"מים (sensitive equipment) list.

- `index.html`: the admin app. Sign-in required.
- `survey.html`: the page teammates open from a shared link. They type their personal 8-character code.
- Data and sign-in run on Firebase (free Spark plan). GitHub Pages only serves the files.

Nothing secret lives in this repo. The Firebase config in `config.js` is public by design. Who can read or change data is enforced by `firestore.rules`.

## One-time setup (about 20 minutes)

### 1. Firebase project
1. Go to https://console.firebase.google.com and click **Create a project**. Analytics isn't needed.
2. **Build → Firestore Database → Create database**. Choose **production mode** and a European location (for example `eur3`).
3. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable**.
4. **Authentication → Settings → User actions**: turn **off** "Enable create (sign-up)", so nobody can register on their own.
5. **Authentication → Users → Add user**. Email: `<your user name>@samal.local` (for example `micky@samal.local`), plus a strong password. On the login page you type only `micky`.

### 2. Security rules
1. Open `firestore.rules` and replace `ADMIN_USERNAME` with your user name.
2. Firestore Database → **Rules** → paste the whole file → **Publish**.

### 3. Connect the app
1. Project settings (gear icon) → **Your apps → Web (</>)** → register the app. Hosting isn't needed.
2. Copy the values from `firebaseConfig` into `config.js` in this repo (edit it on GitHub with the pencil icon and commit).

### 4. Publish on GitHub Pages
1. Repo **Settings → Pages → Build and deployment → Deploy from a branch → `main` / root → Save**.
   On a free GitHub plan, Pages needs the repo to be **public**. That's fine: the code holds no data or passwords.
2. Firebase → Authentication → Settings → **Authorized domains → Add domain**: `genetrick.github.io`.
3. Open `https://genetrick.github.io/samal-app/` and sign in.

### 5. First run
1. On the empty main screen, tap **ייבוא נתונים מקובץ** and choose `samal-import.json` (sent separately, never committed to this repo).
2. Open **צל"מים → קודים → יצירת קודים לכולם**, then send each teammate their code with **שליחה**.

## Who can see what
| Data | Admin (signed in) | Teammate with a code | Anyone else |
|---|---|---|---|
| Team list, who received what | read/write | – | – |
| צל"מים list | read/write | only their own form, only while the form is open | – |
| Item name and survey state | read/write | read one item by link | read one item by link |
| Survey answers | read/delete | create/update their own, only while that survey is open | – |

Codes are 8 characters from a 31-letter alphabet (about 850 billion combinations). Replacing a code (**קוד חדש**) disables the old one immediately.

## Changing the user name later
Add the new user in Firebase Authentication, update the email in `firestore.rules`, and publish the rules.

## Note
The rules were reviewed but couldn't be run against the Firebase emulator when this was built. After setup, check with an incognito window that the main page asks for a login, and that a wrong code is rejected.
