let databasePromise;

function openJournal() {
  if (!databasePromise) {
    databasePromise = new Promise((resolve, reject) => {
      const request = indexedDB.open('dishcovery-food-journal', 1);
      request.onupgradeneeded = () => {
        const store = request.result.createObjectStore('entries', { keyPath: ['scope', 'id'] });
        store.createIndex('scope', 'scope');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch(error => {
      databasePromise = undefined;
      throw error;
    });
  }
  return databasePromise;
}

async function journalRequest(mode, run) {
  const database = await openJournal();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction('entries', mode);
    const request = run(transaction.objectStore('entries'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error || request.error);
  });
}

export function readJournal(scope) {
  return journalRequest('readonly', store => store.index('scope').getAll(scope));
}

export function saveJournalEntry(scope, entry) {
  return journalRequest('readwrite', store => store.put({ ...entry, scope }));
}

export function deleteJournalEntry(scope, id) {
  return journalRequest('readwrite', store => store.delete([scope, id]));
}
