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

  async function encodeFile(file) {
    if (!file) return null;
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i += 8192) {
      binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    }
    return { name: file.name || 'file', type: file.type || '', data: btoa(binary) };
  }
  function decodeFile(raw) {
    if (!raw?.data) return null;
    const binary = atob(raw.data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new File([bytes], raw.name || 'file', { type: raw.type || '' });
  }
  async function serializeEntry(entry) {
    const attachments = [];
    if (entry?.attachments instanceof Map) {
      for (const [k, f] of entry.attachments.entries()) {
        attachments.push([k, await encodeFile(f)]);
      }
    }
    return {
      name: entry.name,
      path: entry.path,
      draftId: entry.draftId,
      file: await encodeFile(entry.file),
      cover: entry.cover ? await encodeFile(entry.cover) : entry.cover ?? null,
      attachments,
    };
  }
  function deserializeEntry(raw) {
    const attachments = new Map();
    for (const [k, f] of raw.attachments || []) {
      const file = decodeFile(f);
      if (file) attachments.set(k, file);
    }
    return {
      name: raw.name,
      path: raw.path,
      draftId: raw.draftId,
      file: decodeFile(raw.file),
      cover: raw.cover && typeof raw.cover === 'object' ? decodeFile(raw.cover) : raw.cover ?? undefined,
      attachments,
    };
  }
  async function exportAll() {
    const all = await transaction('readonly', (store) => {
      const rows = [];
      const cursor = store.openCursor();
      cursor.onsuccess = () => {
        const c = cursor.result;
        if (!c) return;
        rows.push(c.value);
        c.continue();
      };
      return () => rows;
    });
    const records = [];
    for (const row of all) {
      const history = [];
      for (const h of row.history || []) {
        history.push({ updated: h.updated, entry: await serializeEntry(h.entry) });
      }
      records.push({
        id: row.id,
        title: row.title,
        section: row.section,
        slug: row.slug,
        tags: row.tags,
        topic: row.topic,
        updated: row.updated,
        deletedAt: row.deletedAt ?? null,
        history,
        entry: await serializeEntry(row.entry),
      });
    }
    return { version: 1, exportedAt: new Date().toISOString(), records };
  }
  async function importAll(payload) {
    if (!payload || payload.version !== 1 || !Array.isArray(payload.records)) {
      throw Error(ui('备份文件格式无效'));
    }
    let imported = 0;
    let skipped = 0;
    for (const raw of payload.records) {
      if (!raw?.id || !raw?.entry?.file) {
        skipped++;
        continue;
      }
      const next = {
        id: String(raw.id),
        title: raw.title || '',
        section: raw.section || 'notes',
        slug: raw.slug || '',
        tags: raw.tags || '',
        topic: raw.topic || '',
        updated: Number(raw.updated) || Date.now(),
        deletedAt: raw.deletedAt ?? null,
        history: (raw.history || [])
          .filter((h) => h?.entry?.file)
          .slice(0, 5)
          .map((h) => ({ updated: h.updated, entry: deserializeEntry(h.entry) })),
        entry: deserializeEntry(raw.entry),
      };
      const wrote = await transaction('readwrite', (store) => {
        const req = store.get(next.id);
        let applied = false;
        req.onsuccess = () => {
          const old = req.result;
          if (!old || next.updated >= (old.updated || 0)) {
            store.put(next);
            applied = true;
          }
        };
        return () => applied;
      });
      if (wrote) imported++;
      else skipped++;
    }
    return { imported, skipped };
  }
  return { get, save, list, trash, restore, purge, exportAll, importAll };
})();
