/* InClass lesson-session recorder.
 * Visible, permission-controlled recording. Recordings remain in this browser's
 * IndexedDB until a person deliberately downloads or deletes them.
 * Optional owner-authorized private sync is separate; never send to public feedback or GitHub.
 */
(function () {
  'use strict';
  const DB_NAME = 'inclass-session-recordings-v1';
  const SEGMENT_MS = 5 * 60 * 1000;
  const MP4_SEGMENT_MS = 20 * 1000;
  const CHUNK_MS = 5000;
  const MAX_PENDING_CHUNKS = 12;
  const MAX_IMPORT_BYTES = 750 * 1024 * 1024;
  const MAX_EVENTS = 4000;
  let dbPromise = null;
  let dialog = null;
  let notice = null;
  let current = null;
  let selected = null;
  let playbackUrl = null;
  let transientVideo = null;
  let selectedSegments = [];
  let activeSegmentIndex = 0;
  let pendingSeek = null;
  let reviewToken = 0;
  let recovering = null;
  let pendingStart = false;
  let endingLesson = false;
  let notification = null;
  let notificationAction = null;
  const AUTO_KEY = 'inclass:recorder:auto-v1';

  function autoEnabled() {
    try { return localStorage.getItem(AUTO_KEY) === 'on'; } catch { return false; }
  }
  function setAutoEnabled(value) {
    try { localStorage.setItem(AUTO_KEY, value ? 'on' : 'off'); } catch {}
  }
  function dismissNotification() {
    if (notification) notification.hidden = true;
    notificationAction = null;
  }
  function inform(text, action = {kind: 'open'}) {
    if (!notification) {
      notification = document.createElement('div');
      notification.className = 'inclassRecorderNotification';
      notification.setAttribute('role', 'status');
      notification.setAttribute('aria-live', 'polite');
      notification.innerHTML = '<span data-recorder-notice-text></span>' +
        '<button type="button" data-recorder-notice-action>Open recorder</button>' +
        '<button type="button" data-recorder-notice-dismiss aria-label="Dismiss">✕</button>';
      notification.querySelector('[data-recorder-notice-action]').onclick = () => {
        const action = notificationAction;
        dismissNotification();
        if (action?.kind === 'retry') void startCapture({automatic:true, info:action.info});
        else {
          openDialog();
          if (action?.kind === 'review' && action.meta) void showSession(action.meta);
        }
      };
      notification.querySelector('[data-recorder-notice-dismiss]').onclick = dismissNotification;
      document.body.append(notification);
    }
    notificationAction = action;
    notification.querySelector('[data-recorder-notice-text]').textContent = text;
    notification.querySelector('[data-recorder-notice-action]').textContent =
      action.kind === 'retry' ? 'Try recording' : action.kind === 'review' ? 'Review' : 'Open recorder';
    notification.hidden = false;
  }

  const by = selector => dialog && dialog.querySelector(selector);
  const capable = () => Boolean(window.isSecureContext && window.MediaRecorder &&
    navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia &&
    navigator.mediaDevices.getUserMedia);
  const clock = milliseconds => {
    const s = Math.max(0, Math.floor(milliseconds / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' +
      String(s % 60).padStart(2, '0');
  };
  const uniqueId = () => (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(36).slice(2);
  const message = text => { const el = by('[data-session-status]'); if (el) el.textContent = text; };
  const lessonInfo = () => ({
    subject: (document.getElementById('subjectSelect')?.value || 'home').slice(0, 80),
    week: (document.getElementById('weekSelect')?.value || 'general').slice(0, 120)
  });

  function database() {
    if (!window.indexedDB) return Promise.reject(Error('Local video storage is unavailable.'));
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('videos')) db.createObjectStore('videos');
        // Preserve v1 sessions/videos; v2 adds rolling, crash-recoverable chunks.
        if (!db.objectStoreNames.contains('segments'))
          db.createObjectStore('segments', {keyPath: ['sessionId', 'index']});
        if (!db.objectStoreNames.contains('chunks'))
          db.createObjectStore('chunks', {keyPath: ['sessionId', 'segmentIndex', 'chunkIndex']});
      };
      request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
      request.onerror = () => reject(request.error || Error('Could not open recording library.'));
      request.onblocked = () => reject(Error('Close other InClass tabs and try again.'));
    }).catch(error => { dbPromise = null; throw error; });
    return dbPromise;
  }
  async function saveSession(meta, video) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['sessions', 'videos'], 'readwrite');
      tx.objectStore('sessions').put(meta);
      tx.objectStore('videos').put(video, meta.id);
      tx.oncomplete = () => resolve(meta);
      tx.onerror = () => reject(tx.error || Error('Storage failed.'));
      tx.onabort = () => reject(tx.error || Error('Insufficient storage space.'));
    });
  }
  async function updateSession(meta) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put(meta);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || Error('Could not save review.'));
    });
  }
  async function allSessions() {
    const db = await database();
    return new Promise((resolve, reject) => {
      const request = db.transaction('sessions').objectStore('sessions').getAll();
      request.onsuccess = () => resolve((request.result || []).sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
      request.onerror = () => reject(request.error);
    });
  }
  async function getVideo(id) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const request = db.transaction('videos').objectStore('videos').get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error);
    });
  }

  const partsRange = id => IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]);
  const chunksRange = (id, index) => IDBKeyRange.bound(
    [id, index, 0], [id, index, Number.MAX_SAFE_INTEGER]);
  function removeByCursor(store, range) {
    const request = store.openCursor(range);
    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) { cursor.delete(); cursor.continue(); }
    };
  }
  async function deleteSession(id) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['sessions', 'videos', 'segments', 'chunks'], 'readwrite');
      tx.objectStore('sessions').delete(id);
      tx.objectStore('videos').delete(id);
      removeByCursor(tx.objectStore('segments'), partsRange(id));
      removeByCursor(tx.objectStore('chunks'),
        IDBKeyRange.bound([id, 0, 0], [id, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER]));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || Error('Delete failed.'));
      tx.onabort = () => reject(tx.error || Error('Delete was interrupted.'));
    });
  }
  async function segmentRows(id) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const request = db.transaction('segments').objectStore('segments').getAll(partsRange(id));
      request.onsuccess = () => resolve((request.result || [])
        .filter(part => part.sizeBytes > 0 && part.chunkCount > 0)
        .sort((a, b) => a.index - b.index));
      request.onerror = () => reject(request.error || Error('Could not read recording parts.'));
    });
  }
  async function rawChunks(id, part) {
    const db = await database();
    const rows = await new Promise((resolve, reject) => {
      const request = db.transaction('chunks').objectStore('chunks').getAll(chunksRange(id, part.index));
      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(request.error || Error('Recording part could not be opened.'));
    });
    return rows.sort((a,b)=>a.chunkIndex-b.chunkIndex);
  }
  async function getSegmentVideo(id, part) {
    const rows=await rawChunks(id,part);
    if(!rows.length)return null;
    return new Blob(rows.map(row=>row.video),{type:part.mimeType||'video/webm'});
  }
  async function createRecording(state) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('sessions', 'readwrite');
      tx.objectStore('sessions').put(state.meta);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error || Error('Could not initialise recording storage.'));
      tx.onabort = () => reject(tx.error || Error('Not enough storage to start recording.'));
    });
  }
  function snapshotRecording(state, changes = {}) {
    return {...state.meta, durationMs: Math.max(0, Date.now() - state.started),
      events: state.events.slice(-MAX_EVENTS), markers: state.markers.slice(), lessons: (state.lessons || []).slice(),
      byteCount: state.persistedBytes, updatedAt: new Date().toISOString(), ...changes};
  }
  async function persistChunk(state, part, chunkIndex, blob) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const updatedBytes = state.persistedBytes + blob.size;
      const seg = {
        sessionId: state.meta.id, index: part.index, startedAtMs: part.startedAtMs,
        durationMs: Math.max(0, Date.now() - state.started - part.startedAtMs),
        mimeType: part.mimeType, sizeBytes: part.persistedBytes + blob.size,
        chunkCount: part.persistedChunks + 1, status: 'writing'
      };
      const meta = snapshotRecording(state, {byteCount: updatedBytes, status: 'recording',
        segmentCount: Math.max(state.meta.segmentCount || 0, part.index + 1)});
      const tx = db.transaction(['sessions', 'segments', 'chunks'], 'readwrite');
      tx.objectStore('chunks').put({
        sessionId: state.meta.id, segmentIndex: part.index, chunkIndex, video: blob
      });
      tx.objectStore('segments').put(seg);
      tx.objectStore('sessions').put(meta);
      tx.oncomplete = () => {
        state.persistedBytes = updatedBytes;
        state.meta = meta;
        part.persistedBytes += blob.size;
        part.persistedChunks++;
        resolve();
      };
      tx.onerror = () => reject(tx.error || Error('Video chunk could not be saved.'));
      tx.onabort = () => reject(tx.error || Error('Browser storage quota exceeded.'));
    });
  }
  async function verifyPart(state, part) {
    const blob = await getSegmentVideo(state.meta.id, part);
    if (!blob || blob.size !== part.persistedBytes) return {verified:false, reason:'Missing recording bytes'};
    const video = document.createElement('video');
    const url = URL.createObjectURL(blob);
    return new Promise(resolve => {
      let timer;
      const done = result => { clearTimeout(timer); video.onloadedmetadata = video.onerror = null; video.removeAttribute('src'); URL.revokeObjectURL(url); resolve(result); };
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        const actual = video.duration * 1000, expected = part.endedAtMs-part.startedAtMs;
        done({verified:Number.isFinite(actual) && actual > 0 && Math.abs(actual-expected) <= Math.max(2000,expected*.1), actualDurationMs:Number.isFinite(actual)?actual:null, reason:'Duration check'});
      };
      video.onerror = () => done({verified:false,reason:'Playback metadata unavailable'});
      timer = setTimeout(() => done({verified:false,reason:'Playback verification timed out'}), 4000);
      video.src = url;
    });
  }
  async function completeSegment(state, part) {
    if (!part.persistedChunks) return;
    const db = await database();
    return new Promise((resolve, reject) => {
      const seg = {
        sessionId: state.meta.id, index: part.index, startedAtMs: part.startedAtMs,
        durationMs: Math.max(0, part.endedAtMs - part.startedAtMs),
        mimeType: part.mimeType, sizeBytes: part.persistedBytes,
        chunkCount: part.persistedChunks, status: state.writeFailed || !part.verification?.verified ? 'partial' : 'complete', verification:part.verification || null
      };
      const meta = snapshotRecording(state, {
        status: 'recording',
        segmentCount: Math.max(state.meta.segmentCount || 0, part.index + 1)
      });
      const tx = db.transaction(['sessions', 'segments'], 'readwrite');
      tx.objectStore('segments').put(seg);
      tx.objectStore('sessions').put(meta);
      tx.oncomplete = () => { state.meta = meta; resolve(); };
      tx.onerror = () => reject(tx.error || Error('Checkpoint metadata could not be saved.'));
      tx.onabort = () => reject(tx.error || Error('Checkpoint could not be finalised.'));
    });
  }
  // A completed chunk is committed atomically with its session manifest; no
  // unbounded array of video blobs is retained while the learner works.
  function queueWrite(state, task) {
    const next = state.writeQueue.then(task);
    state.writeQueue = next.catch(error => {
      if (!state.writeFailed) {
        state.writeFailed = error;
        inform('Storage stopped accepting recording data. Earlier saved parts are still available.');
        if (current === state) stopCapture('storage-error');
      }
    });
    return next;
  }
  function addChunk(state, part, blob) {
    if (state.writeFailed || !blob?.size) return;
    const index = part.nextChunk++;
    state.queuedChunks++;
    if (state.queuedChunks > MAX_PENDING_CHUNKS) {
      state.queuedChunks--;
      state.writeFailed = Error('Browser storage is too slow to keep up.');
      inform('Recording stopped because storage writes could not keep up. Saved parts remain available.');
      stopCapture('slow-storage');
      return;
    }
    void queueWrite(state, () => persistChunk(state, part, index, blob))
      .catch(() => {}).finally(() => {
        state.queuedChunks--;
        if (current === state) updateStorageIndicator(state);
      });
  }
  async function recoverInterrupted() {
    if (recovering) return recovering;
    recovering = (async () => {
      const items = await allSessions();
      for (const meta of items) {
        if (meta.status !== 'recording' || meta.id === current?.meta?.id) continue;
        // Do not mark a recording in another open tab as crashed. The last
        // durable chunk write is a heartbeat; stale sessions remain reviewable.
        const lastUpdate = Date.parse(meta.updatedAt || meta.createdAt);
        if (Date.now() - lastUpdate > 60000)
          await updateSession({...meta, status: 'interrupted'});
      }
    })().finally(() => { recovering = null; });
    return recovering;
  }
  const formatBytes = size => {
    if (!Number.isFinite(size) || size < 0) return 'Unavailable';
    if (size < 1000 * 1000) return (size / 1000).toFixed(0) + ' KB';
    if (size < 1000 * 1000 * 1000) return (size / 1e6).toFixed(1) + ' MB';
    return (size / 1e9).toFixed(2) + ' GB';
  };
  const formatDuration = ms => {
    const min = Math.max(0, Math.floor(ms / 60000));
    return min >= 60 ? Math.floor(min / 60) + ' h ' + (min % 60) + ' min' : min + ' min';
  };
  async function storageEstimate() {
    try {
      if (!navigator.storage?.estimate) return null;
      const data = await navigator.storage.estimate();
      if (!Number.isFinite(data.quota) || !Number.isFinite(data.usage)) return null;
      return {quota: data.quota, usage: data.usage,
        remaining: Math.max(0, data.quota - data.usage)};
    } catch { return null; }
  }
  async function recordingRate() {
    if (current?.persistedBytes > 0 && Date.now() - current.started >= 30000)
      return current.persistedBytes / Math.max(1000, Date.now() - current.started);
    const entries = await allSessions();
    const sample = entries.find(item => item.source === 'screen' &&
      item.byteCount > 0 && item.durationMs >= 30000 && item.status !== 'interrupted');
    return sample ? sample.byteCount / sample.durationMs : null;
  }
  async function refreshStorage() {
    const usage = by('[data-session-storage-usage]');
    const time = by('[data-session-storage-time]');
    if (!usage || !time) return;
    const estimate = await storageEstimate();
    if (!estimate) {
      usage.textContent = 'Browser storage allowance: unavailable on this device.';
      time.textContent = 'Recording time cannot be estimated without a storage allowance.';
      return;
    }
    const protect = by('[data-session-persist]');
    const protectionStatus = by('[data-session-persist-status]');
    if (protect && protectionStatus) {
      protect.hidden = !navigator.storage?.persist;
      let persisted = false;
      try { persisted = Boolean(await navigator.storage?.persisted?.()); } catch {}
      protectionStatus.textContent = persisted ? 'Browser storage protection: granted.' :
        navigator.storage?.persist ? 'Browser storage protection: not granted.' :
          'Browser storage protection: unsupported.';
      protect.hidden = !navigator.storage?.persist || persisted;
    }
    let recorderBytes = 0, olderUnknown = false;
    try {
      (await allSessions()).forEach(meta => {
        if (Number.isFinite(meta.byteCount)) recorderBytes += meta.byteCount;
        else olderUnknown = true;
      });
    } catch {}
    usage.textContent = 'Browser allowance remaining: ' + formatBytes(estimate.remaining) +
      ' · Used across this site (other apps included): ' + formatBytes(estimate.usage) +
      ' · Total allowance: ' + formatBytes(estimate.quota) +
      ' · InClass recordings: ' + formatBytes(recorderBytes) +
      (olderUnknown ? ' + older recordings of unknown size' : '');
    try {
      const measuredRate = await recordingRate();
      const bytesPerMs = measuredRate > 0 ? measuredRate : (15e6 / 60000);
      time.textContent = 'Estimated recording time remaining: about ' +
        formatDuration(estimate.remaining * 0.8 / bytesPerMs) +
        (measuredRate > 0 ? ' (measured ' : ' (initial approximation: ') +
        formatBytes(bytesPerMs * 60000) + '/min; 20% safety margin).';
    } catch {
      time.textContent = 'Time remaining: not yet measurable.';
    }
  }
  async function updateStorageIndicator(state) {
    const label = notice?.querySelector('[data-session-space]');
    if (!label || current !== state) return;
    label.textContent = formatBytes(state.persistedBytes) + ' saved';
    if (Date.now() - (state.lastStorageCheck || 0) < 30000) return;
    state.lastStorageCheck = Date.now();
    const estimate = await storageEstimate();
    if (current !== state || !estimate) return;
    label.textContent = formatBytes(state.persistedBytes) + ' saved · ' +
      formatBytes(estimate.remaining) + ' available';
    if (estimate.remaining < 50 * 1e6) {
      inform('Browser storage is almost full (' + formatBytes(estimate.remaining) +
        '). Stopping safely; export older recordings to free space.');
      stopCapture('low-storage');
    } else if (estimate.remaining < 200 * 1e6 && !state.lowSpaceWarned) {
      state.lowSpaceWarned = true;
      inform('Low browser storage (' + formatBytes(estimate.remaining) +
        '). Recording continues, but export older videos or free space soon.');
    }
  }

  function revokePreview() {
    if (playbackUrl) URL.revokeObjectURL(playbackUrl);
    playbackUrl = null;
    transientVideo = null;
  }
  function download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function fileExtension(type) {
    return /quicktime/i.test(type || '') ? 'mov' : /mp4/i.test(type || '') ? 'mp4' : 'webm';
  }
  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'inclassRecorderDialog';
    dialog.setAttribute('aria-label', 'Session recording and parent review');
    dialog.innerHTML = [
      '<div class="inclassRecorderHead"><div><p class="inclassRecorderEyebrow">INCLASS · LEARNING OBSERVATION</p>',
      '<h2>Session recorder</h2></div><button type="button" data-session-close aria-label="Close session recorder">✕</button></div>',
      '<p class="inclassRecorderIntro">Watch a lesson back with the child’s explanation, pauses and on-screen choices.</p>',
      '<p class="inclassRecorderPrivacy"><strong>Private by default.</strong> Videos contain screen content and voices. ',
      'Stored locally first. Optional authenticated private backup is managed in Parent session review. Never sent to public feedback or GitHub. ',
      'Anyone using this browser profile may be able to view them. Export or delete them yourself.</p>',
      '<label class="inclassRecorderAuto"><input type="checkbox" data-session-auto> ',
      '<span><strong>Auto-record lessons</strong><small>Start recording when homework opens. The device will still ask for screen and microphone permission. Recording remains visible.</small></span></label>',
      '<section class="inclassRecorderSpace" aria-label="Available recording storage">',
      '<div class="inclassRecorderSectionHead"><h3>Storage & recording time</h3><button type="button" data-session-storage-refresh>Refresh</button></div>',
      '<p data-session-storage-usage>Checking browser storage…</p>',
      '<p data-session-storage-time>Estimating recording time…</p>',
      '<small>Browser quota is shared with other apps on this origin. It is not the iPad’s physical free space and may change.</small>',
      '<div class="inclassRecorderStorageProtection"><span data-session-persist-status></span>',
      '<button type="button" data-session-persist hidden>Request storage protection</button></div></section>',
      '<div class="inclassRecorderActions"><button type="button" class="inclassRecorderPrimary" data-session-start>● Record screen + microphone</button>',
      '<button type="button" data-session-import>Import Apple screen recording</button>',
      '<input type="file" accept="video/*,.mov,.mp4,.webm" data-session-file hidden></div>',
      '<p data-session-capability class="inclassRecorderHint"></p>',
      '<details class="inclassRecorderGuide"><summary>Recording on an iPad or iPhone</summary>',
      '<ol><li>Swipe down from the top right to open Control Centre.</li>',
      '<li>Touch and hold <strong>Screen Recording</strong>, switch <strong>Microphone On</strong>, then tap Start Recording.</li>',
      '<li>Return to InClass and work through the lesson. Stop via the red recording indicator.</li>',
      '<li>Return here and use <strong>Import Apple screen recording</strong> to select it from Photos or Files.</li></ol>',
      '<p>If the Record button is enabled, this browser supports requesting screen sharing directly. The system still asks for permission each session. Other devices can use Apple Control Centre and import the video.</p></details>',
      '<p data-session-status class="inclassRecorderStatus" role="status" aria-live="polite"></p>',
      '<div class="inclassRecorderSectionHead"><h3>Recordings on this device</h3><button type="button" data-session-refresh>Refresh</button></div>',
      '<div data-session-list class="inclassRecorderList"></div>',
      '<section data-session-review class="inclassRecorderReview" hidden>',
      '<h3 data-session-review-title>Parent review</h3>',
      '<nav class="inclassRecorderParts" data-session-parts hidden aria-label="Recording parts">',
      '<strong data-session-part-status></strong>',
      '<div class="inclassRecorderActions"><button type="button" data-session-part-previous>Previous part</button>',
      '<button type="button" data-session-part-next>Next part</button></div>',
      '<div data-session-part-list class="inclassRecorderPartList"></div>',
      '<small>Parts play in order. Download each part separately for long-term backup. An interrupted last part may not play.</small></nav>',
      '<video controls playsinline preload="metadata" data-session-video aria-label="Recorded lesson video"></video>',
      '<div class="inclassRecorderActions"><button type="button" data-session-download>Download video</button>',
      '<button type="button" data-session-export>Export observations (.json)</button>',
      '<button type="button" data-session-inspect>Inspect recoverable video &amp; answers</button>',
      '<button type="button" data-session-raw>Export original raw chunks</button>',
      '<button type="button" data-session-parent>Parent session review</button>',
      '<button type="button" data-session-delete class="inclassRecorderDanger">Delete recording</button></div>',
      '<section data-session-recovery hidden aria-live="polite"></section>',
      '<p class="inclassRecorderHint">Pause the video at a useful moment, then add an observation. ',
      'No speech is transcribed or analysed automatically.</p>',
      '<div class="inclassRecorderObservations"><label>Observation type ',
      '<select data-session-note-type><option value="confusion">Confusing concept</option>',
      '<option value="hesitation">Hesitation</option><option value="help">Needed help</option>',
      '<option value="independent">Independent understanding</option><option value="interface">App problem</option></select></label>',
      '<label>Optional parent note (stored locally)<textarea maxlength="400" rows="2" data-session-note-text ',
      'placeholder="What happened and what could teach it better?"></textarea></label>',
      '<button type="button" data-session-note>Add observation at current video time</button></div>',
      '<div data-session-events class="inclassRecorderTimeline"></div></section>'
    ].join('');
    dialog.querySelector('[data-session-close]').onclick = () => dialog.close();
    dialog.querySelector('[data-session-start]').onclick = () => { void startCapture({automatic: false}); };
    dialog.querySelector('[data-session-import]').onclick = () => { by('[data-session-file]').click(); };
    dialog.querySelector('[data-session-auto]').addEventListener('change', event => {
      setAutoEnabled(event.target.checked);
      message(event.target.checked
        ? 'Auto-record is enabled for future lessons. System permission is still required.'
        : 'Auto-record is off; manual recording remains available.');
    });
    dialog.querySelector('[data-session-file]').addEventListener('change', async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (file) await importVideo(file);
    });
    dialog.querySelector('[data-session-refresh]').onclick = () => { void renderLibrary(); void refreshStorage(); };
    dialog.querySelector('[data-session-storage-refresh]').onclick = () => { void refreshStorage(); };
    dialog.querySelector('[data-session-persist]').onclick = async () => {
      try {
        const granted = await navigator.storage.persist();
        message(granted ? 'Browser storage protection enabled. Keep external video backups too.' :
          'The browser did not grant persistent storage. Export important recordings.');
        void refreshStorage();
      } catch (error) {
        message('Storage protection was unavailable: ' + (error?.message || error));
      }
    };
    dialog.querySelector('[data-session-part-previous]').onclick = () => { void openPart(activeSegmentIndex - 1, 0); };
    dialog.querySelector('[data-session-part-next]').onclick = () => { void openPart(activeSegmentIndex + 1, 0); };
    dialog.querySelector('[data-session-note]').onclick = () => { void addObservation(); };
    dialog.querySelector('[data-session-download]').onclick = () => { void exportVideo(); };
    dialog.querySelector('[data-session-export]').onclick = exportReview;
    dialog.querySelector('[data-session-raw]').onclick = ()=>void exportRaw();
    dialog.querySelector('[data-session-inspect]').onclick = ()=>void inspectRecovery();
    dialog.querySelector('[data-session-parent]').onclick=()=>{dialog.close();window.InClassPrivateReview?.open();};
    dialog.querySelector('[data-session-delete]').onclick = () => { void removeSelected(); };
    dialog.addEventListener('close', revokePreview);
    document.body.append(dialog);
    return dialog;
  }
  function openDialog() {
    const el = ensureDialog();
    if (!el.open) {
      el.showModal();
    }
    by('[data-session-auto]').checked = autoEnabled();
    const canRecord = capable();
    const button = by('[data-session-start]');
    button.disabled = !canRecord || Boolean(current) || pendingStart;
    by('[data-session-capability]').textContent = canRecord
      ? 'System permission is needed for each screen-sharing session. Select the InClass screen, then allow microphone access.'
      : 'Browser screen and microphone capture is unavailable here. Use Apple Screen Recording, then import the video.';
    void renderLibrary();
    void refreshStorage();
  }
  async function renderLibrary() {
    const list = by('[data-session-list]');
    if (!list) return;
    list.replaceChildren();
    try {
      await recoverInterrupted();
      const entries = await allSessions();
      if (!entries.length) {
        const empty = document.createElement('p');
        empty.className = 'inclassRecorderHint';
        empty.textContent = 'No recordings saved here yet. Import a recording or start a new one.';
        list.append(empty);
        return;
      }
      entries.forEach(meta => {
        const item = document.createElement('button');
        item.type = 'button';
        item.className = 'inclassRecorderItem';
        const state = meta.status === 'interrupted' || meta.status === 'partial'
          ? ' · Recoverable parts' : meta.status === 'recording' ? ' · Recording or interrupted' : '';
        const pieces = meta.storageFormat === 'chunks-v2'
          ? ' · ' + (meta.segmentCount || 0) + ' part(s)'
          : '';
        item.textContent = new Date(meta.createdAt).toLocaleString('en-GB') + ' · ' +
          (meta.subject || 'Lesson') + ' · ' + clock(meta.durationMs) +
          pieces + (meta.byteCount ? ' · ' + formatBytes(meta.byteCount) : '') + state +
          ' · ' + (meta.source === 'import' ? 'Imported video' : 'Screen + microphone');
        item.addEventListener('click', () => { void showSession(meta); });
        list.append(item);
      });
    } catch (error) {
      list.textContent = 'Recordings could not be opened: ' + (error?.message || error);
    }
  }
  function renderTimeline() {
    const area = by('[data-session-events]');
    area.replaceChildren();
    if (!selected) return;
    const evidence=window.InClassPrivateReview?.recoverEvidence?.(selected)||selected;
    const events = (evidence.events || []).map(e => ({...e, kind: 'event'}));
    const notes = (selected.markers || []).map(e => ({...e, kind: 'note'}));
    const combined = notes.concat(events).sort((a, b) => a.at - b.at);
    const heading = document.createElement('h4');
    heading.textContent = 'Observation & interaction timeline';
    area.append(heading);
    if (!combined.length) {
      const empty = document.createElement('p');
      empty.textContent = 'No markers yet. Add a note while watching the recording.';
      area.append(empty);
      return;
    }
    combined.slice(0, 250).forEach(entry => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = entry.kind === 'note' ? 'inclassRecorderMarker' : 'inclassRecorderEvent';
      button.textContent = clock(entry.at) + '  ·  ' +
        (entry.kind === 'note' ? entry.type + (entry.note ? ': ' + entry.note : '') : entry.attempt ? (entry.attempt.question||entry.attempt.item)+' · '+String(entry.attempt.response??'')+' · '+(entry.attempt.correct?'Correct':'Incorrect')+' · '+entry.label : entry.label);
      button.onclick = () => {
        void seekVideoTime(entry.at);
      };
      area.append(button);
    });
    if (combined.length > 250) {
      const more = document.createElement('p');
      more.textContent = 'First 250 timeline entries shown; the complete metadata can be exported.';
      area.append(more);
    }
  }
  function renderParts() {
    const wrap = by('[data-session-parts]');
    if (!wrap) return;
    wrap.hidden = !selectedSegments.length;
    if (!selectedSegments.length) {
      by('[data-session-download]').textContent = 'Download video';
      return;
    }
    const part = selectedSegments[activeSegmentIndex];
    const saved = selectedSegments.filter(p => p.status === 'complete').length;
    by('[data-session-part-status]').textContent = 'Part ' + (activeSegmentIndex + 1) +
      ' of ' + selectedSegments.length + ' · ' + formatBytes(part.sizeBytes) +
      (part.status === 'complete' ? ' · saved' : ' · incomplete') +
      ' · ' + saved + ' complete';
    by('[data-session-download]').textContent = 'Download this part (' +
      (activeSegmentIndex + 1) + '/' + selectedSegments.length + ')';
    by('[data-session-part-previous]').disabled = activeSegmentIndex === 0;
    by('[data-session-part-next]').disabled = activeSegmentIndex >= selectedSegments.length - 1;
    const list = by('[data-session-part-list]');
    list.replaceChildren();
    selectedSegments.forEach((entry, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'inclassRecorderPart' + (i === activeSegmentIndex ? ' active' : '');
      button.textContent = (i + 1) + '. ' + clock(entry.startedAtMs) + '–' +
        clock(entry.startedAtMs + entry.durationMs) +
        (entry.status !== 'complete' ? ' (partial)' : '');
      button.onclick = () => { void openPart(i, 0); };
      list.append(button);
    });
  }
  async function noteHistoricalCheck(meta,part,actualMs,bytes){
    if(!meta||!part||meta.status==='recording'||meta.id===current?.meta?.id)return;
    const expected=part.durationMs||0,verified=Number.isFinite(actualMs)&&actualMs>0&&expected>0&&Math.abs(actualMs-expected)<=Math.max(2000,expected*.1)&&bytes===part.sizeBytes;
    if(verified===part.verification?.verified&&part.verification?.actualDurationMs===actualMs)return;
    const db=await database();
    await new Promise((resolve,reject)=>{const tx=db.transaction(['sessions','segments'],'readwrite'),store=tx.objectStore('sessions'),req=store.get(meta.id);req.onsuccess=()=>{const fresh=req.result;if(!fresh||fresh.status==='recording')return;const updated={...part,status:verified&&part.status==='complete'?'complete':'partial',verification:{verified,actualDurationMs:actualMs,reason:verified?'Playback duration and bytes match':'Historical playback duration or byte count mismatch'}};tx.objectStore('segments').put(updated);if(!verified){fresh.status='partial';fresh.recordingError='One or more parts do not match the recorded duration or byte count';}fresh.updatedAt=new Date().toISOString();store.put(fresh);};tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Verification update aborted'))});
    window.InClassPrivateReview?.recordingReady();
  }
  async function openPart(index, localMs = 0, autoplay = false) {
    if (!selected || index < 0 || index >= selectedSegments.length) return;
    const token = ++reviewToken;
    const id = selected.id;
    const part = selectedSegments[index];
    let blob;
    try { blob = await getSegmentVideo(id, part); }
    catch (error) { message('Could not open recording part: ' + (error?.message || error)); return; }
    if (token !== reviewToken || selected?.id !== id) return;
    if (!blob) { message('This recording part is missing.'); return; }
    const player = by('[data-session-video]');
    player.pause();
    if (playbackUrl) URL.revokeObjectURL(playbackUrl);
    playbackUrl = URL.createObjectURL(blob);
    activeSegmentIndex = index;
    player.src = playbackUrl;
    player.onloadedmetadata = () => {
      const desired = localMs / 1000;
      if (Number.isFinite(player.duration) && player.duration > 0) {
        if (Math.abs(player.duration*1000-part.durationMs)>Math.max(2000,part.durationMs*.1)) message('Recording duration mismatch: expected '+clock(part.durationMs)+', playable '+clock(player.duration*1000)+'. Use Recover raw chunks before deleting anything.');
        void noteHistoricalCheck(selected,part,Math.round(player.duration*1000),blob.size).catch(()=>{});
        if(desired>=player.duration){message('This timestamp is beyond the playable footage. Recover raw chunks to investigate.');return;}
        try { player.currentTime = desired; } catch {}
      }
      if (autoplay) void player.play().catch(() => {});
    };
    player.onended = () => {
      if (selected?.id === id && index + 1 < selectedSegments.length)
        void openPart(index + 1, 0, true);
    };
    player.onerror = () => message('This part cannot be played in this browser. ' +
      'Incomplete parts may be recoverable with external video tools.');
    player.load();
    renderParts();
  }
  async function seekVideoTime(milliseconds) {
    if (!selectedSegments.length) {
      const player = by('[data-session-video]');
      if (player) { player.currentTime = milliseconds / 1000; player.focus(); }
      return;
    }
    let index = selectedSegments.findIndex((part, i) =>
      milliseconds >= part.startedAtMs &&
      (i === selectedSegments.length - 1 || milliseconds < selectedSegments[i + 1].startedAtMs));
    if (index < 0) index = 0;
    const part = selectedSegments[index];
    await openPart(index, Math.max(0, milliseconds - part.startedAtMs));
    by('[data-session-video]')?.focus();
  }
  async function showSession(meta, unsavedBlob) {
    selected = meta;
    by('[data-session-recovery]').replaceChildren();by('[data-session-recovery]').hidden=true;
    ++reviewToken;
    const section = by('[data-session-review]');
    section.hidden = false;
    by('[data-session-review-title]').textContent = 'Review · ' +
      new Date(meta.createdAt).toLocaleString('en-GB') +
      (meta.status === 'interrupted' ? ' · interrupted session' : '');
    revokePreview();
    selectedSegments = [];
    activeSegmentIndex = 0;
    if (meta.storageFormat === 'chunks-v2') {
      try { selectedSegments = await segmentRows(meta.id); }
      catch (error) { message('Parts could not be read: ' + (error?.message || error)); }
      if (selected !== meta) return;
      if (selectedSegments.length) await openPart(0);
      else message('No saved video parts were found for this session.');
      renderParts();
    } else {
      renderParts();
      let blob;
      try { blob = unsavedBlob || await getVideo(meta.id); }
      catch (error) { message('Could not open video: ' + (error?.message || error)); return; }
      if (!blob || selected !== meta) { message('Video is missing from this device.'); return; }
      transientVideo = unsavedBlob || null;
      playbackUrl = URL.createObjectURL(blob);
      const player = by('[data-session-video]');
      player.onended = null;
      player.onerror = null;
      player.src = playbackUrl;
      player.onloadedmetadata = () => {
        if (selected !== meta || meta.durationMs || !Number.isFinite(player.duration)) return;
        meta.durationMs = Math.max(0, Math.round(player.duration * 1000));
        if (!unsavedBlob) void updateSession(meta).then(renderLibrary).catch(() => {});
      };
      player.load();
    }
    by('[data-session-raw]').hidden=!selectedSegments.length;
    renderTimeline();
    section.scrollIntoView({behavior: 'smooth', block: 'nearest'});
  }
  async function addObservation() {
    if (!selected) return;
    const video = by('[data-session-video]');
    selected.markers = selected.markers || [];
    selected.markers.push({
      at: Math.max(0, (selectedSegments[activeSegmentIndex]?.startedAtMs || 0) +
        Math.floor((video?.currentTime || 0) * 1000)),
      type: by('[data-session-note-type]').value,
      note: by('[data-session-note-text]').value.trim().slice(0, 400)
    });
    try {
      if (!transientVideo) {await updateSession(selected);window.InClassPrivateReview?.recordingReady();}
      by('[data-session-note-text]').value = '';
      message(transientVideo ? 'Added for this preview only. Storage was unavailable.' : 'Observation saved locally.');
      renderTimeline();
    } catch (error) {
      message('Observation could not be saved: ' + (error?.message || error));
    }
  }
  async function exportVideo() {
    if (!selected) return;
    try {
      const part = selectedSegments[activeSegmentIndex];
      const video = part ? await getSegmentVideo(selected.id, part) :
        (transientVideo || await getVideo(selected.id));
      if (!video) throw Error('No video is available.');
      const suffix = part ? '-part-' + String(activeSegmentIndex + 1).padStart(3, '0') : '';
      download(video, 'inclass-session-' + selected.id + suffix + '.' + fileExtension(video.type));
    } catch (error) { message('Download failed: ' + (error?.message || error)); }
  }
  async function exportRaw(){
    const meta=selected,part=selectedSegments[activeSegmentIndex];if(!meta||!part)return;
    try{
      const rows=await rawChunks(meta.id,part);
      const list=rows.map(row=>({index:row.chunkIndex,size:row.video.size,type:row.video.type}));
      const manifest=JSON.stringify({schema:1,id:meta.id,part:part.index,chunks:list});
      const data=new Blob(['INCLASS-RAW-1\n',manifest,'\n',...rows.map(row=>row.video)],{type:'application/octet-stream'});
      download(data,'inclass-recovery-'+meta.id+'-'+part.index+'.bin');
      message('Original '+rows.length+' chunks exported. Local originals were not changed.');
    }catch(e){message('Recovery export failed: '+e.message);}
  }
  async function inspectRecovery(){
    const meta=selected,area=by('[data-session-recovery]');if(!meta||!area)return;
    area.hidden=false;area.replaceChildren();
    const add=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;area.append(e);return e};
    add('h4','Recovery inspection — originals unchanged');
    const status=add('p','Checking stored chunks and saved marked answers…');
    by('[data-session-inspect]').disabled=true;
    try{
      const {inspectPart,probeVideo}=await import('./services/recording-recovery.mjs');
      const evidence=window.InClassPrivateReview?.recoverEvidence?.(meta)||meta;
      const marks=(evidence.events||[]).filter(e=>e.attempt&&typeof e.attempt.correct==='boolean');
      if(selected!==meta||!dialog.open)return;
      add('p',marks.length+' marked answers found in this recording time window ('+(evidence.historicalRecovered||0)+' recovered from device history). '+(marks.length?'Unsubmitted answers and independent understanding are not established by this evidence.':'No marked answers found. This does not mean no learning occurred.'));
      const packs=[...new Set(marks.map(e=>e.attempt.packId).filter(Boolean))];
      if(packs.length)add('p','Assessment evidence identifies: '+packs.join(', ')+'. Original recording label: '+meta.week+'.');
      const correct=marks.filter(e=>e.attempt.correct).length;
      if(marks.length)add('p',correct+' correct · '+(marks.length-correct)+' incorrect · See timeline for submitted responses.');
      let bytes=0,playable=0,parts=0;
      const originals=selectedSegments.length?selectedSegments.slice():[{index:0,mimeType:null,legacy:true,sizeBytes:meta.byteCount,durationMs:meta.durationMs}];
      for(const part of originals){
        if(selected!==meta||!dialog.open)return;
        const legacy=part.legacy?(transientVideo||await getVideo(meta.id)):null;
        const rows=part.legacy?(legacy?[{chunkIndex:0,video:legacy}]:[]):await rawChunks(meta.id,part);
        const result=await inspectPart(rows,part.mimeType||legacy?.type||'video/mp4',probeVideo);
        if(selected!==meta||!dialog.open)return;
        parts++;bytes+=result.bytes;
        add('h4','Part '+(part.index+1)+' · '+result.chunkCount+' stored chunk(s) · '+formatBytes(result.bytes));
        add('p','Expected: '+clock(part.durationMs||0)+' · '+(result.bytes===part.sizeBytes?'byte count matches metadata':'byte count does not match metadata'));
        if(result.structure)add('p','MP4 structure: '+(result.structure.complete?'complete box sequence':result.structure.reason||'incomplete')+' · '+result.structure.boxes.slice(0,30).join(', '));
        if(result.scanLimited)add('p','Large recording: only the first 32 alternative clips/chunks were probed. Export original chunks for complete offline recovery.');
        for(const c of result.candidates){
          add('p',c.label+' · '+(c.playable?clock(c.durationMs)+' readable by browser':c.reason));
          if(c.playable){
            playable++;
            const b=add('button','Download candidate: '+c.label);b.type='button';b.onclick=()=>download(c.blob,'inclass-recovery-'+meta.id+'-part-'+part.index+'-candidate-'+result.candidates.indexOf(c)+'.'+fileExtension(c.blob.type));
          }
        }
      }
      status.textContent='Inspection complete: '+parts+' part(s), '+formatBytes(bytes)+', '+playable+' browser-readable candidate(s). Candidates may overlap; do not add their durations. Readable metadata does not prove that every frame plays. No original data was changed.';
      renderTimeline();
    }catch(error){status.textContent='Recovery inspection failed: '+(error?.message||error)}
    finally{by('[data-session-inspect]').disabled=false}
  }
  function exportReview() {
    if (!selected) return;
    const evidence=window.InClassPrivateReview?.recoverEvidence?.(selected)||selected;
    const safe = {
      app: 'InClass', id: selected.id, createdAt: selected.createdAt,
      subject: selected.subject, week: selected.week, source: selected.source,
      durationMs: selected.durationMs, status: selected.status,
      recordingError: selected.recordingError || null,
      storageFormat: selected.storageFormat || 'legacy',
      parts: selectedSegments.map(({index, startedAtMs, durationMs, sizeBytes, status, mimeType,verification}) =>
        ({index, startedAtMs, durationMs, sizeBytes, status, mimeType,verification})),
      events: evidence.events || [], historicalRecovered:evidence.historicalRecovered||0, markers: selected.markers || [], lessons:selected.lessons || [],
      recordingNotIncluded: 'Attach the separately downloaded video if you choose to share it.'
    };
    download(new Blob([JSON.stringify(safe, null, 2)], {type: 'application/json'}),
      'inclass-observations-' + selected.id + '.json');
  }
  async function removeSelected() {
    if (!selected || transientVideo) { message('Unsaved preview: there is no stored recording to delete.'); return; }
    if (!window.confirm('Permanently delete this local recording, its event log and parent observations?')) return;
    try {
      await deleteSession(selected.id);
      selected = null;
      revokePreview();
      by('[data-session-video]').removeAttribute('src');
      by('[data-session-video]').load();
      by('[data-session-review]').hidden = true;
      selectedSegments = [];
      message('Recording permanently deleted from this browser.');
      void refreshStorage();
      await renderLibrary();
    } catch (error) { message('Could not delete recording: ' + (error?.message || error)); }
  }
  async function importVideo(file) {
    if (!file.type.startsWith('video/') && !/\.(mov|mp4|webm)$/i.test(file.name)) {
      message('Select a video recording, not an audio or document file.');
      return;
    }
    if (!file.size || file.size > MAX_IMPORT_BYTES) {
      message('This video is empty or over 750 MB. Trim it in Photos, then try again.');
      return;
    }
    const meta = {
      id: uniqueId(), createdAt: new Date().toISOString(), ...lessonInfo(),
      source: 'import', durationMs: 0, byteCount: file.size, events: [], markers: []
    };
    try {
      await saveSession(meta, file);window.InClassPrivateReview?.recordingReady();
      message('Apple screen recording saved locally for review. It was not uploaded.');
      await renderLibrary();
      await showSession(meta);
    } catch (error) {
      message('The browser could not store this large video (' + (error?.message || error) +
        '). You can review and download this temporary preview; the original remains in Photos/Files.');
      await showSession(meta, file);
    }
  }

  function eventLabel(event) {
    const element = event.target?.closest?.('button, a, select, input, textarea, [role="button"]');
    if (!element || element.closest('.inclassRecorderDialog, .inclassRecordingBadge')) return null;
    const tag = element.tagName.toLowerCase();
    const id = /^[a-z0-9_-]{1,48}$/i.test(element.id || '') ? '#' + element.id : '';
    // Capture action labels, never arbitrary input values or key presses.
    const action = element.matches('button, a, [role="button"]') ? (element.getAttribute('aria-label') || element.textContent || '').trim().replace(/\s+/g,' ').slice(0,100) : (element.getAttribute('aria-label') || '').slice(0,100);
    return tag + id + (action ? ' · '+action : '');
  }
  function trackEvents(state) {
    const click = event => {
      if (!current || current !== state || state.events.length >= MAX_EVENTS) return;
      const label = eventLabel(event);
      if (label) state.events.push({at: Date.now() - state.started, label,week:state.meta.week});
    };
    const step = event => {
      if (current !== state) return;
      const info = lessonInfo(), pack = event?.detail?.packId || info.week;
      const next = {subject:info.subject, week:pack};
      if (state.meta.week !== pack || state.meta.subject !== info.subject) {
        state.meta = {...state.meta,...next};
        state.lessons.push({at:Date.now()-state.started,...next});
      }
      if (state.events.length < MAX_EVENTS) state.events.push({at:Date.now()-state.started,label:'Lesson opened: '+pack,...next});
    };
    const attempt = event => { if(current===state && state.events.length<MAX_EVENTS) state.events.push({at:Date.now()-state.started,label:'Marked answer',attempt:event.detail}); };
    window.addEventListener('inclass:attempt',attempt);
    document.addEventListener('click', click, true);
    window.addEventListener('inclass:lessonchange', step);
    state.untrack = () => {
      document.removeEventListener('click', click, true);
      window.removeEventListener('inclass:lessonchange', step);
      window.removeEventListener('inclass:attempt',attempt);
    };
  }
  function showNotice(state) {
    if (!notice) {
      notice = document.createElement('div');
      notice.className = 'inclassRecordingBadge';
      notice.setAttribute('role', 'region');
      notice.setAttribute('aria-label', 'Visible session recording controls');
      notice.innerHTML = '<span data-session-elapsed aria-live="off">● 00:00</span>' +
        '<small data-session-space>Saving locally</small>' +
        '<button type="button" data-session-stuck aria-label="Mark stuck" title="Mark stuck">?</button>' +
        '<button type="button" data-session-stop aria-label="Stop recording" title="Stop recording">⋯</button>';
      notice.querySelector('[data-session-stop]').onclick = () => { if (window.confirm('Stop recording and save this session? Choose Cancel to keep recording.')) stopCapture('manual'); };
      notice.querySelector('[data-session-stuck]').onclick = () => {
        if (current) {
          current.markers.push({at: Date.now() - current.started, type: 'help',
            note: 'Learner or parent marked a difficult moment'});
        }
      };
      document.body.append(notice);
    }
    notice.hidden = false;
    const update = () => {
      if (current !== state) return;
      notice.querySelector('[data-session-elapsed]').textContent =
        '● ' + clock(Date.now() - state.started);
    };
    update();
    state.timer = setInterval(update, 1000);
    void updateStorageIndicator(state);
  }
  function hideNotice(state) {
    clearInterval(state?.timer);
    if (state?.part) {
      clearTimeout(state.part.rotateTimer);
      clearInterval(state.part.flushTimer);
    }
    if (notice) notice.hidden = true;
  }
  function release(state) {
    state?.untrack?.();
    hideNotice(state);
    [state?.display, state?.mic, state?.combined].forEach(stream =>
      stream?.getTracks?.().forEach(track => { try { track.stop(); } catch {} }));
    if (state?.mixer) void state.mixer.close().catch(() => {});
  }
  function pickMime() {
    const supported = window.MediaRecorder.isTypeSupported?.bind(window.MediaRecorder);
    return ['video/mp4;codecs=h264,aac', 'video/mp4', 'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus', 'video/webm'].find(type => supported && supported(type));
  }
  function startPart(state) {
    // Each short MP4 / five-minute WebM part is independently finalised; the screen
    // and microphone streams are shared so permissions are NOT requested again.
    const mime = pickMime();
    const recorder = new MediaRecorder(state.combined, mime ? {mimeType: mime} : undefined);
    const part = {
      index: state.nextPart++, startedAtMs: Date.now() - state.started,
      nextChunk: 0, persistedChunks: 0, persistedBytes: 0,
      mimeType: recorder.mimeType || mime || 'video/webm',
      endedAtMs: 0, rotateTimer: null, flushTimer: null, rotating: false
    };
    state.recorder = recorder;
    state.part = part;
    recorder.ondataavailable = event => {
      if (event.data?.size) addChunk(state, part, event.data);
    };
    recorder.onerror = event => {
      state.captureError = event.error?.message || 'Media recording error';
      stopCapture('error');
    };
    recorder.onstop = () => { void finishPart(state, part); };
    const isMP4 = /mp4/i.test(part.mimeType);
    // Safari MP4 timeslices/requestData can produce inconsistent movie fragments.
    // Use short independently finalised files instead; retain WebM chunk checkpoints.
    if (isMP4) recorder.start(); else recorder.start(CHUNK_MS);
    // Some iPads ignore MediaRecorder.start(timeslice). requestData helps
    // flush usable blocks when the browser supports it.
    if (!isMP4 && typeof recorder.requestData === 'function') {
      part.flushTimer = setInterval(() => {
        if (recorder.state === 'recording') {
          try { recorder.requestData(); } catch {}
        }
      }, CHUNK_MS);
    }
    if (isMP4) part.rotateTimer = setTimeout(() => rotatePart(state), MP4_SEGMENT_MS);
    else part.rotateTimer = setTimeout(() => rotatePart(state), SEGMENT_MS);
  }
  function rotatePart(state) {
    const part = state?.part;
    if (!part || part.rotating || state.recorder?.state === 'inactive') return;
    part.rotating = true;
    clearTimeout(part.rotateTimer);
    clearInterval(part.flushTimer);
    try { state.recorder.stop(); }
    catch (error) {
      state.captureError = error?.message || String(error);
      state.stopping = true;
      void finishPart(state, part);
    }
  }
  async function finishPart(state, part) {
    if(part.finished)return;
    part.finished=true;clearTimeout(part.rotateTimer);clearInterval(part.flushTimer);
    part.endedAtMs=Date.now()-state.started;
    // Restart before metadata decoding or storage I/O. Serialise verification
    // with chunk writes so later parts cannot overwrite session state.
    const finalise=queueWrite(state,async()=>{
      if(!part.persistedChunks){state.verificationFailed=true;return;}
      part.verification=await verifyPart(state,part);
      if(!part.verification.verified)state.verificationFailed=true;
      await completeSegment(state,part);
    });
    if(current!==state)return;
    if(!state.stopping&&!state.writeFailed){
      try{startPart(state);}catch(error){state.captureError=error?.message||String(error);state.stopping=true;}
    }
    if(state.stopping){await finalise.catch(()=>{});await finishCapture(state);}
    else void finalise.catch(()=>{});
  }
  async function startCapture(options = {}) {
    if (current || pendingStart) return;
    const automatic = Boolean(options.automatic);
    if (!capable()) {
      const detail = 'Screen capture is unavailable. Use Apple Screen Recording and import the video.';
      if (automatic) inform(detail);
      else message(detail);
      return;
    }
    // Call getDisplayMedia in the SAME learner click/tap. No asynchronous
    // prerequisite and no extra approval checkbox. iPad permission cannot be bypassed.
    pendingStart = true;
    endingLesson = false;
    dismissNotification();
    const button = by('[data-session-start]');
    if (button) button.disabled = true;
    message('Choose the InClass screen in the sharing picker. Microphone permission follows.');
    // Do not include the app's own recorder modal in the opening video.
    if (dialog?.open) dialog.close();
    let display = null, mic = null, mixer = null, combined = null;
    try {
      display = await navigator.mediaDevices.getDisplayMedia({video: {frameRate: 12}, audio: true});
      if (endingLesson) throw Error('Lesson was closed before recording began.');
      if (!display.getVideoTracks().length) throw Error('No screen was selected.');
      mic = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation:true, noiseSuppression:true}});
      if (endingLesson) throw Error('Lesson was closed before recording began.');
      if (!mic.getAudioTracks().length) throw Error('No microphone was available.');
      let audioOutput = mic.getAudioTracks()[0];
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (Audio && display.getAudioTracks().length) {
        try {
          mixer = new Audio();
          if (mixer.state === 'running') {
            const dest = mixer.createMediaStreamDestination();
            [mic, display].forEach(stream => {
              if (stream.getAudioTracks().length)
                mixer.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(dest);
            });
            audioOutput = dest.stream.getAudioTracks()[0] || audioOutput;
          } else {
            // A suspended iPad AudioContext silently records nothing. Keep raw mic.
            void mixer.close().catch(() => {});
            mixer = null;
          }
        } catch (error) {
          console.warn('Audio mix unavailable; keeping microphone audio.', error);
          if (mixer) { void mixer.close().catch(() => {}); mixer = null; }
        }
      }
      combined = new MediaStream([...display.getVideoTracks(), audioOutput]);
      const info = options.info || lessonInfo();
      const started = Date.now();
      const state = {
        display, mic, mixer, combined, recorder: null, part: null,
        started, info: {subject: String(info.subject || 'home').slice(0, 80),
          week: String(info.week || 'general').slice(0, 120)},
        automatic, events: [], markers: [], lessons:[{at:0,subject:String(info.subject || 'home'),week:String(info.week || 'general')}], stopping: false, captureError: null,
        persistedBytes: 0, nextPart: 0, queuedChunks: 0,
        writeQueue: Promise.resolve(), writeFailed: null, lowSpaceWarned: false
      };
      state.meta = {
        id: uniqueId(), createdAt: new Date(started).toISOString(),
        subject: state.info.subject, week: state.info.week,
        source: 'screen', storageFormat: 'chunks-v2', automatic,
        status: 'recording', durationMs: 0, segmentCount: 0,
        byteCount: 0, events: [], markers: []
      };
      await createRecording(state);
      if (endingLesson) throw Error('Lesson was closed before recording began.');
      current = state;
      startPart(state);
      display.getVideoTracks()[0].addEventListener('ended', () => stopCapture('screen-ended'), {once:true});
      trackEvents(state);
      showNotice(state);
    } catch (error) {
      const wasEnding = endingLesson;
      if (current && current.display === display) {
        const pending = current;
        current = null;
        release(pending);
        if (pending.meta) void updateSession(snapshotRecording(pending, {status:'interrupted'})).catch(() => {});
      }
      [display, mic, combined].forEach(stream => stream?.getTracks?.().forEach(track => {
        try { track.stop(); } catch {}
      }));
      if (mixer) void mixer.close().catch(() => {});
      if (!wasEnding) {
        const explanation = error?.name === 'NotAllowedError' || error?.name === 'AbortError'
          ? 'Screen or microphone permission was cancelled or denied.'
          : (error?.message || String(error));
        if (automatic) inform('Automatic recording did not start: ' + explanation,
          {kind:'retry', info:options.info || lessonInfo()});
        else {
          openDialog();
          message('Recording did not start: ' + explanation + ' Retry or import an Apple recording.');
        }
      }
    } finally {
      pendingStart = false;
      endingLesson = false;
      if (button) button.disabled = !capable() || Boolean(current);
    }
  }
  function beginLesson(info) {
    if (autoEnabled() && !current && !pendingStart)
      void startCapture({automatic:true, info:info || lessonInfo()});
  }
  function endLesson() {
    if (pendingStart) endingLesson = true;
    if (current) stopCapture('lesson-ended');
  }
  function stopCapture(reason) {
    const state = current;
    if (!state || state.stopping) return;
    state.stopping = true;
    state.stopReason = reason;
    state.stoppedAt=Date.now();
    hideNotice(state);
    if (state.part?.rotating) return; // onstop will close the active part.
    if (state.recorder?.state !== 'inactive') rotatePart(state);
    else if (state.part && !state.part.finished) void finishPart(state, state.part);
    else void finishCapture(state);
  }
  async function finishCapture(state) {
    if (current !== state || state.finalising) return;
    state.finalising = true;
    await state.writeQueue;
    const durationMs = Math.max(0, (state.stoppedAt||Date.now()) - state.started);
    const hasVideo = state.persistedBytes > 0;
    const spaceStop = state.stopReason === 'low-storage' || state.stopReason === 'slow-storage' ||
      state.stopReason === 'storage-error';
    const status = state.writeFailed || state.captureError || state.verificationFailed ? 'partial' :
      hasVideo ? 'saved' : 'empty';
    const meta = snapshotRecording(state, {
      status, durationMs, stopReason: state.stopReason || 'ended',
      recordingError: state.writeFailed?.message || state.captureError || (state.verificationFailed ? 'One or more parts failed playback duration verification' : null)
    });
    try { await updateSession(meta);window.InClassPrivateReview?.recordingReady(); }
    catch (error) { inform('Recording ended, but status could not be updated: ' + (error?.message || error)); }
    current = null;
    release(state);
    if (!state.automatic) openDialog();
    try {
      await renderLibrary();
      void refreshStorage();
      if (!hasVideo) {
        const warning = 'No video data could be saved. ' +
          (state.captureError || state.writeFailed?.message || 'Please retry.');
        if (state.automatic) inform(warning);
        else message(warning);
        return;
      }
      if (state.automatic) {
        inform(spaceStop
          ? 'Recording stopped because browser storage was low or slow. Saved parts are available.'
          : status === 'saved'
            ? 'Lesson saved in ' + (meta.segmentCount || 1) + ' part(s) (' + clock(durationMs) + ').'
            : 'Recording stopped early; saved parts can still be reviewed.',
          {kind:'review', meta});
      } else {
        message(spaceStop
          ? 'Storage stopped the recording. Previously saved parts are available.'
          : status === 'saved'
            ? 'Screen + microphone recording saved on this device only.'
            : 'Recording stopped early. Previously saved parts remain available.');
        await showSession(meta);
      }
    } catch (error) {
      inform('Recording parts were saved, but the library could not refresh: ' +
        (error?.message || error));
    }
  }
  window.addEventListener('beforeunload', event => {
    if (current) { event.preventDefault(); event.returnValue = ''; }
  });
  window.addEventListener('pagehide', () => { if (current) stopCapture('pagehide'); });
  // A best-effort flush before an iPad backgrounds/suspends the page.
  document.addEventListener?.('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && current?.recorder?.state === 'recording') {
      if (/mp4/i.test(current.part?.mimeType || '')) rotatePart(current);
      else try { current.recorder.requestData?.(); } catch {}
    }
  });
  window.addEventListener('inclass:open-session-recorder', openDialog);
  window.InClassSessionRecorder = {
    open:openDialog, beginLesson, endLesson, autoEnabled, setAutoEnabled,
    listLocal:allSessions, listParts:segmentRows, readPart:getSegmentVideo, readLegacy:getVideo, recoverLocal:recoverInterrupted,
    openAt:async(id,ms)=>{const meta=(await allSessions()).find(x=>x.id===id);if(!meta)throw Error('Recording is not on this device');openDialog();await showSession(meta);await seekVideoTime(ms);},
    checkpointNow:() => { if (current && !current.stopping) rotatePart(current); },
    capabilities:() => ({screenAndMic:capable(), localLibrary:Boolean(window.indexedDB),
      autoStart:autoEnabled()})
  };
})();
