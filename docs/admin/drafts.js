'use strict';
// Only a manual save persists the current manuscript and the files it uses.
const drafts = (() => {
  function transaction(mode, action) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('portfolio-drafts', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('posts', { keyPath: 'id' });
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('posts', mode);
        const request = action(tx.objectStore('posts'));
        tx.oncomplete = () => {
          db.close();
          resolve(request.result);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  }
  async function save(entry) {
    await load(entry);
    if (!entry.loaded) throw Error(entry.issue);
    const attachments = new Map(entry.assets.filter((a) => a.file).map((a) => [a.raw, a.file]));
    const { file, name, path, cover, title, draftId: id } = entry;
    await transaction('readwrite', (store) => {
      const prior = store.get(id);
      prior.onsuccess = () => {
        const old = prior.result;
        const history = old
          ? [{ entry: old.entry, updated: old.updated }, ...(old.history || [])].slice(0, 5)
          : [];
        store.put({
          id,
          title,
          updated: Date.now(),
          history,
          entry: { file, name, path, cover, attachments, draftId: id },
        });
      };
      return prior;
    });
  }
  const list = () => transaction('readonly', (store) => store.getAll());
  const remove = (id) => transaction('readwrite', (store) => store.delete(id));
  return { save, list, remove };
})();
