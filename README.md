# Wake Up Call
A daily check-in between a grandparent and family, in Marathi, Hindi or English.

## Run it using only a phone
1. Open shell.cloud.google.com in Chrome (desktop site), in a project with billing on.
2. Upload wake-up-call.zip, then: `unzip wake-up-call.zip && cd wake-up-call`
3. `gcloud services enable run.googleapis.com firestore.googleapis.com cloudbuild.googleapis.com`
4. `gcloud firestore databases create --location=asia-south1` (only once)
5. `gcloud run deploy wake-up-call --source . --region asia-south1 --allow-unauthenticated --max-instances 1`
6. Open the link it prints on both phones.

If saving fails with a permission error, give the Cloud Run service account the role Cloud Datastore User.

## Features
- Grandparent and guardian phones joined by a family code
- Wake-up alarm, meal and medicine check-ins, emergency call
- Marathi, Hindi and English, with voice

## Tests
`npm install && npm test`

Built with help from AI (Claude).

## Backups
`gcloud firestore backups schedules create --database='(default)' --recurrence=daily --retention=7d`

## Please note
- The web alarm rings only while the app is open on screen. Otherwise, use the Call button.
- A switched-off phone cannot ring.
- A tap means "reported", not proof. This is not an emergency or medical device.

## Next steps
This is an early version. An Android app can add alarms that ring when the phone is locked.

Built with help from AI (Claude).
