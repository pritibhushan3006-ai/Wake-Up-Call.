/** Keeps homes in memory and copies changes to Firestore, so restarts lose nothing. */
export async function createStore(db) {
  const homes = {};
  const saved = new Map();
  if (db) {
    const docs = await db.collection('homes').get();
    docs.forEach((doc) => {
      homes[doc.id] = doc.data();
      saved.set(doc.id, JSON.stringify(homes[doc.id]));
    });
  }
  return {
    homes,
    async save() {
      if (!db) return;
      for (const code of saved.keys()) {
        if (Object.hasOwn(homes, code)) continue;
        await db.collection('homes').doc(code).delete();
        saved.delete(code);
      }
      for (const [code, home] of Object.entries(homes)) {
        const json = JSON.stringify(home);
        if (saved.get(code) === json) continue;
        await db.collection('homes').doc(code).set(JSON.parse(json));
        saved.set(code, json);
      }
    },
  };
}
