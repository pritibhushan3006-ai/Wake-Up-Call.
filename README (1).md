# Wake Up Call

**A simple daily check-in between grandparents and family.**

Live application: https://wake-up-call-827s.onrender.com/

Wake Up Call helps a grandparent and up to three family guardians stay connected through simple wake-up, meal and medicine check-ins. The interface supports **Marathi, Hindi and English**, with optional spoken prompts using the browser's speech synthesis support.

> **Important:** Wake Up Call is a family communication and check-in tool. It is not a medical device, emergency response service, or proof that a person has taken medicine or is safe. If someone does not respond, call them or a nearby trusted person directly.

## Live application

Open the application on the grandparent's and guardian's phones:

**https://wake-up-call-827s.onrender.com/**

The page includes language selection, a Voice option, and a Privacy and terms page.

## Features in the current source code

### Grandparent
- Create a grandparent profile with name and phone number.
- Add an emergency contact name and phone number.
- Set usual wake-up, meal and medicine times.
- Receive in-app reminders while the page is open.
- Report a check-in with large buttons:
  - I am awake
  - I ate
  - I took medicine
- Share an eight-character family joining code with guardians.
- Generate a new family code.
- Call the saved emergency contact from the phone.

### Guardian / family member
- Join a grandparent's account using the family code.
- View recent check-in activity.
- See reminder warnings when a check-in has not been reported.
- Send a wake-up alarm request to the grandparent's open app.
- Call the grandparent or the saved emergency contact using the phone dialler.

### Languages and accessibility
- Marathi, Hindi and English interface text.
- Optional voice prompts using the browser's speech synthesis feature.
- Large, simple actions intended to be easy to tap on a phone.

### Data and account behaviour in the current code
- Family data is stored in Google Cloud Firestore when Firestore is enabled.
- The app keeps the most recent check-in events (up to 50) for each family.
- Family joining codes expire after 24 hours.
- Guardian login sessions expire after 30 days.
- Up to three guardians can join one grandparent account.
- A family account is eligible for cleanup after 90 days without a grandparent check-in to the server.

## How to use

### 1. Set up the grandparent phone
1. Open the live application.
2. Choose Marathi, Hindi or English.
3. Select **I am a grandparent**.
4. Enter the requested profile, phone and reminder details.
5. Save and continue.
6. Keep the displayed family code private and share it only with the intended family guardians.
7. Tap **Start** when prompted so the browser can start audio reminders.

### 2. Join from a guardian phone
1. Open the same live application on the guardian's phone.
2. Select **I am a guardian**.
3. Enter the eight-character code from the grandparent's phone.
4. Save and continue.
5. Use the guardian screen to review check-ins, request a wake-up alarm, or place a phone call.

### 3. Daily check-ins
The grandparent taps the relevant button after waking up, eating, or taking medicine. The guardian screen can then show the reported activity.

A check-in is a self-reported update. It does not independently verify that an activity happened.

## Technology

- Node.js (version 20 or newer)
- Native Node.js HTTP server
- Google Cloud Firestore (`@google-cloud/firestore`)
- HTML, CSS and browser JavaScript
- Web Speech API / `speechSynthesis` when supported by the browser
- Web App Manifest and Service Worker for basic PWA support
- Android project using Kotlin and Android SDK
- GitHub Actions workflow for building a debug APK

## Hosting and deployment

The current public website is hosted on **Render**:

https://wake-up-call-827s.onrender.com/

The repository includes a `Dockerfile` and can also be run as a Node.js web service.

### Deploy on Render using GitHub

1. Push this project to a GitHub repository.
2. In Render, create a new **Web Service** and connect the repository.
3. Select the project root directory (the folder containing `package.json`).
4. Configure:
   - **Runtime:** Node
   - **Build command:** `npm install`
   - **Start command:** `npm start`
   - **Node version:** 20 or newer
5. Deploy the service.
6. Open the Render URL and test the grandparent and guardian flows on two phones.

Render provides the `PORT` environment variable. The server listens on `process.env.PORT`, with `8080` as its local default.

### Firestore configuration

The server uses Firestore by default. Before deploying with persistent family data:

1. Create a Google Cloud project and enable the Firestore API.
2. Create a Firestore database.
3. Create a service account with the **Cloud Datastore User** role (or the appropriate least-privilege permissions for the database operations used by this app).
4. Configure Application Default Credentials for the Render service. A common approach is to add the service-account JSON as a protected Render Secret File and set `GOOGLE_APPLICATION_CREDENTIALS` to that file's path.
5. Redeploy and test creating a family, joining with a code, and saving check-ins.

**Never commit service-account JSON files, private keys, tokens, or passwords to GitHub.**

For a temporary local demonstration without Firestore, set:

```bash
USE_FIRESTORE=0
```

In this mode, data is held in memory and is lost when the process restarts. Do not use this mode for real family accounts or production data.

## Run locally

Requirements: Node.js 20 or newer and npm.

```bash
npm install
npm start
```

Open:

```text
http://localhost:8080
```

To run without connecting to Firestore (temporary demonstration only):

```bash
USE_FIRESTORE=0 npm start
```

## Tests

Install dependencies and run the automated test suite:

```bash
npm install
npm test
```

The test command uses Node.js's built-in test runner (`node --test`).

## Install as a phone app (PWA)

The web project includes:
- `public/manifest.json`
- `public/sw.js`
- `public/icon.svg`

On a supported browser, open the live HTTPS website and use the browser's **Install app** or **Add to Home screen** option if it is offered.

The service worker caches the app's main static files so the interface may reopen offline. API requests and family data updates still require a working connection to the server. PWA installation does not make browser alarms reliable when the browser is closed or the phone is offline.

## Android project (early implementation)

An Android source project is included in `android/`.

The current Android code provides:
- A simple native screen for setting local wake-up, food and medicine alarms.
- Android alarm notifications.
- A Family option that opens the deployed web application in a WebView.
- A prompt to enter and save the website URL the first time the Family screen is opened.

When prompted in the Android app, enter:

```text
https://wake-up-call-827s.onrender.com/
```

**Current Android limitation:** The local Android alarms are configured separately on the Android app. The current code does not automatically import the reminder times saved in the web account or synchronize alarm settings between the web app and Android app. Test notification permission, exact-alarm access, battery restrictions and reboot behaviour on target Android devices before relying on alarms.

### Build a debug APK with GitHub Actions

The repository includes `.github/workflows/apk.yml`. It runs on a push or when manually started from the GitHub Actions tab.

When the workflow completes:
1. Open the repository's **Actions** tab.
2. Open the successful **Build APK** workflow run.
3. Download the `wake-up-call-apk` artifact.
4. Extract it to find `app-debug.apk`.

This is a **debug APK for testing**, not a signed Play Store release. A production release needs a release signing key, release build configuration, app-store checks and testing.

## Important operating limits and safety

- Browser-based reminders and sound depend on browser/device behaviour. The grandparent page needs to remain open and the phone must be available for the browser reminder loop to run reliably.
- The browser asks for a user interaction (the **Start** button) before audio can play.
- Browser reminders are not guaranteed if the page is closed, the browser is suspended, the device is switched off, or the phone is offline.
- The guardian alarm request is handled by the grandparent page while it is active and checking the server. It is not a guaranteed remote phone call or system-level alarm.
- The PWA service worker caches static files only; it does not make server-side check-ins work offline.
- The Android local alarm feature is separate from web-account reminder settings and needs device-level testing.
- A tap means **reported**, not independently confirmed.
- The Call buttons open the phone dialler; the user must place the call.
- Do not rely on this app as the only way to monitor a person's health, medication, safety or emergency needs.

## Privacy and security notes

- The application has a Privacy and terms page at `/privacy.html`.
- Share family joining codes only with trusted people.
- Keep the hosting environment and Firestore service-account credentials private.
- Review the privacy notice and applicable data-protection obligations before inviting real users.
- For a production launch, consider a security review, monitoring, automated backups and a documented data-retention process.

## Project structure

```text
wake-up-call/
├── app.js
├── server.js
├── store.js
├── package.json
├── Dockerfile
├── public/
│   ├── index.html
│   ├── main.js
│   ├── rules.js
│   ├── text.js
│   ├── style.css
│   ├── manifest.json
│   ├── sw.js
│   ├── icon.svg
│   └── privacy.html
├── test/
├── android/
│   └── app/
└── .github/
    └── workflows/
        └── apk.yml
```

## Credits

Built with help from AI (Claude).

---

**Live website:** https://wake-up-call-827s.onrender.com/
