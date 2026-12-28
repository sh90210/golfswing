// Saved swings live on this phone (IndexedDB): no sign-in, no internet.
// Swings saved earlier to the cloud still show up in the gallery while signed in.
(() => {
  'use strict';

  const cloud = window.GS.cloud;
  let dbPromise = null;
  function db() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('golfswing', 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore('swings', { keyPath: 'id' }); // details + thumbnail
          req.result.createObjectStore('videos');                    // the clips, loaded one at a time
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      dbPromise.catch(() => { dbPromise = null; });
    }
    return dbPromise;
  }

  // Run fn inside one transaction; resolves only once it's safely written.
  async function tx(stores, mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(stores, mode);
      const req = fn(t);
      t.oncomplete = () => resolve(req && req.result);
      t.onerror = t.onabort = () => reject(t.error || new Error('storage'));
    });
  }

  const newest = (a, b) => new Date(b.recorded_at) - new Date(a.recorded_at);

  async function saveSwing({ video, thumb, recordedAt, durationMs, trace, facing }) {
    // Ask Chrome not to clear saved swings when the phone runs low on space.
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (_) {}
    const id = `local-${recordedAt.getTime()}-${Math.random().toString(36).slice(2, 8)}`;
    const row = {
      id, local: true,
      recorded_at: recordedAt.toISOString(),
      duration_ms: Math.round(durationMs),
      size_bytes: video.size + (thumb ? thumb.size : 0),
      mime_type: video.type || 'video/mp4',
      trace: trace || null,
      facing: facing === 'environment' ? 'environment' : 'user',
      thumb_path: thumb ? id : null,
      thumb: thumb || null,
    };
    await tx(['swings', 'videos'], 'readwrite', (t) => {
      t.objectStore('videos').put(video, id);
      t.objectStore('swings').put(row);
    });
    return row;
  }

  async function listLocal() {
    const rows = await tx(['swings'], 'readonly', (t) => t.objectStore('swings').getAll());
    return rows.sort(newest);
  }
  const listCloud = () => (cloud.signedIn ? cloud.listSwings() : Promise.resolve([]));

  async function getVideo(row) {
    if (row.local) {
      const blob = await tx(['videos'], 'readonly', (t) => t.objectStore('videos').get(row.id));
      if (!blob) throw new Error('missing');
      return blob;
    }
    const urls = await cloud.signUrls([row.video_path], 600);
    const res = await fetch(urls[row.video_path]);
    if (!res.ok) throw new Error('download');
    return res.blob();
  }

  async function updateSwing(row, patch) {
    if (!row.local) return cloud.updateSwing(row.id, patch);
    await tx(['swings'], 'readwrite', (t) => {
      const s = t.objectStore('swings');
      const get = s.get(row.id);
      get.onsuccess = () => { if (get.result) s.put({ ...get.result, ...patch }); }; // gone = deleted meanwhile
    });
  }

  async function deleteSwing(row) {
    if (!row.local) return cloud.deleteSwing(row);
    await tx(['swings', 'videos'], 'readwrite', (t) => {
      t.objectStore('swings').delete(row.id);
      t.objectStore('videos').delete(row.id);
    });
  }

  window.GS.store = { saveSwing, listLocal, listCloud, getVideo, updateSwing, deleteSwing, newest };
})();
