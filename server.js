import { Firestore } from '@google-cloud/firestore';
import { createApp } from './app.js';
import { createStore } from './store.js';

// USE_FIRESTORE=0 keeps data in memory, for trying the app without a database.
const db = process.env.USE_FIRESTORE === '0' ? null : new Firestore();
const port = process.env.PORT || 8080;

createApp(await createStore(db)).listen(port, () => console.log(`Wake Up Call on port ${port}`));
