# Wake Up Call
A simple daily check-in between grandparents and their family.

**Live demo:** https://wake-up-call-827s.onrender.com
(The free server can take about a minute to wake up. Demo accounts are temporary.)

## Features
**Grandparent**
- Big buttons: I am awake, I ate, I took medicine
- Daily wake-up, meal and medicine reminders while the app is open
- A family code to connect guardians
- One-tap call to the emergency contact

**Guardian (up to three)**
- See check-ins
- Ring a wake-up alarm while the grandparent's app is open
- Call the grandparent or the emergency contact
- Warnings for no alarm reply, a silent phone, or no wake-up check-in

Marathi, Hindi and English, with optional voice prompts where the browser supports them.

## How to use
1. Open the link and choose **I am a grandparent**. Fill in the details and tap **Start**.
2. On another phone, choose **I am a guardian** and enter the family code.
3. Check in, or ring the alarm from the guardian screen.

## Technology
Node.js, HTML, CSS, JavaScript. The code supports Google Cloud Firestore for saved data. The live demo runs on Render with temporary in-memory storage.

## Run and test
Needs Node.js 20 or newer.

    npm install
    npm test
    USE_FIRESTORE=0 npm start

Then open http://localhost:8080

## Safety and current limits
- The web alarm rings only while the app is open on screen. Otherwise, use the Call button.
- A switched-off phone cannot ring.
- A tap means "reported", not proof.
- This is not a medical device or an emergency service.

## Next steps
An Android app for alarms when the phone is locked.

Built with help from AI (Claude).
