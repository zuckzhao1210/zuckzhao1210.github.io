'use strict';
const drafts = (() => {
  function transaction(mode, action) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('portfolio-drafts', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('posts', { keyPath: 'id' });
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('posts', mode);
        const result = action(tx.objectStore('posts'));
        tx.oncomplete = () => {
          db.close();
          resolve(result());
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error || Error(ui('草稿操作未完成')));
        };
      };
    });
  }
  // Read and change a version in the same transaction, including its attachments.
  function change(id, transform) {
    return transaction('readwrite', (store) => {
      const request = store.get(id);
      let applied = false;
      request.onsuccess = () => {
        const next = transform(request.result);
        if (next === undefined) return;
        if (next === null) store.delete(id);
        else store.put(next);
        applied = true;
      };
      return () => applied;
    }).then((ok) => {
      if (!ok) throw Error(ui('草稿状态已改变，请重新打开文稿管理。'));
    });
  }
  async function save(entry, trash = false, options = {}) {
    await load(entry);
    if (!entry.loaded) throw Error(entry.issue);
    const attachments = new Map(entry.assets.filter((a) => a.file).map((a) => [a.raw, a.file]));
    const { file, name, path, cover, title, draftId: id, section, slug, tags, topic } = entry;
    await change(id, (old) => {
      if (old?.deletedAt) return;
      const history = options.auto
        ? old?.history || []
        : old
          ? [{ entry: old.entry, updated: old.updated }, ...(old.history || [])].slice(0, 5)
          : [];
      const now = Date.now();
      return {
        id,
        title,
        section,
        slug,
        tags,
        topic,
        updated: now,
        deletedAt: trash ? now : null,
        history,
        entry: { file, name, path, cover, attachments, draftId: id },
      };
    });
  }
  const get = (id) =>
    transaction('readonly', (store) => {
      const request = store.get(id);
      return () => request.result;
    });
  // Keep the list lightweight. Older records only have a Markdown file for metadata.
  async function list() {
    const legacy = [];
    const rows = await transaction('readonly', (store) => {
      const items = [];
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        const { entry, history, ...row } = c.value;
        if (!row.section) legacy.push([row, entry.file]);
        row.versions = history?.length || 0;
        items.push(row);
        c.continue();
      };
      return () => items;
    });
    for (const [row, file] of legacy) {
      try {
        const header = (await file.slice(0, 65536).text()).match(/^---\r?\n([\s\S]*?)\r?\n---/);
        if (!header) continue;
        const { section, topic, tags, slug } = jsyaml.load(header[1], { schema: jsyaml.JSON_SCHEMA });
        Object.assign(row, { section, topic, tags, slug });
      } catch {
        row.issue = ui('旧草稿属性无法读取');
      }
    }
    return rows;
  }
  const trash = (id) =>
    change(id, (row) => (row && !row.deletedAt ? { ...row, deletedAt: Date.now() } : undefined));
  const restore = (id) =>
    change(id, (row) => (row?.deletedAt ? { ...row, deletedAt: null, updated: Date.now() } : undefined));
  const purge = (id) => change(id, (row) => (row?.deletedAt ? null : undefined));
  return { get, save, list, trash, restore, purge };
})();
