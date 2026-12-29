/**
 * Priority 3-wave image batch loader (0: instant HUD, 1: Stage-1 core, 2: background lazy) with retry and decode.
 */
class AssetBatchLoader {
  static MAX_BOOT_CONCURRENT = 12;
  static MAX_BG_CONCURRENT = 4;
  static MAX_RETRIES = 1;
  static queues = [[], [], []];
  static entries = {};
  static inFlight = 0;
  static bgReleased = false;

  /**
   * Resets all queues, tracked entries, active slot counters, and wave flags.
   * @returns {void}
   */
  static reset() {
    AssetBatchLoader.queues = [[], [], []];
    AssetBatchLoader.entries = {};
    AssetBatchLoader.inFlight = 0;
    AssetBatchLoader.bgReleased = false;
  }

  /**
   * Safely ignores rejected image decode promises without unhandled console warnings.
   * @returns {void}
   */
  static ignoreDecodeError() {}

  /**
   * Clamps any requested wave priority integer cleanly into [0, 2].
   * @param {number} priority - Raw wave priority (0, 1, or 2).
   * @returns {number} Clamped priority integer.
   */
  static clampPriority(priority) {
    const p = Number(priority);
    if (p === 0) { return 0; }
    if (p === 2) { return 2; }
    return 1;
  }

  /**
   * Central &&-gate checking whether an image request slot is free for a queued wave entry.
   * @returns {boolean} True when pump may dispatch the next queued image.
   */
  static canStartNext() {
    if (AssetBatchLoader.queues[0].length > 0 || AssetBatchLoader.queues[1].length > 0) {
      return AssetBatchLoader.inFlight < AssetBatchLoader.MAX_BOOT_CONCURRENT;
    }
    return Boolean(AssetBatchLoader.bgReleased && AssetBatchLoader.queues[2].length > 0 && AssetBatchLoader.inFlight < AssetBatchLoader.MAX_BG_CONCURRENT);
  }

  /**
   * Registers an image path inside its priority queue once and promotes if requested with higher urgency.
   * @param {string} path - Relative image asset path.
   * @param {number} [priority=1] - Wave priority (0: HUD, 1: Stage-1 mandatory, 2: background lazy).
   * @returns {HTMLImageElement} Shared tracked Image element.
   */
  static registerImage(path, priority = 1) {
    const prio = AssetBatchLoader.clampPriority(priority);
    const existing = AssetBatchLoader.entries[path];
    if (existing) {
      if (prio < existing.priority) { AssetBatchLoader.promotePath(path); }
      return existing.img;
    }
    const img = new Image();
    img.assetKey = path; img.assetPriority = prio; img.assetState = "queued";
    const entry = { path: path, img: img, priority: prio, state: "queued", retries: 0 };
    AssetBatchLoader.entries[path] = entry; AssetBatchLoader.queues[prio].push(entry);
    AssetBatchLoader.pump();
    return img;
  }

  /**
   * Promotes an already queued entry to priority 0 so on-demand sections load immediately.
   * @param {string} path - Relative image asset path to promote.
   * @returns {void}
   */
  static promotePath(path) {
    const entry = AssetBatchLoader.entries[path];
    if (!entry || entry.priority === 0) { return; }
    entry.priority = 0; entry.img.assetPriority = 0;
    if (entry.state === "queued") {
      AssetBatchLoader.queues[0].push(entry);
      AssetBatchLoader.pump();
    }
  }

  /**
   * Promotes every image path in an array to priority 0.
   * @param {Array<string>} paths - Ordered list of relative image paths.
   * @returns {void}
   */
  static promoteList(paths) {
    for (let i = 0; i < paths.length; i++) {
      AssetBatchLoader.promotePath(paths[i]);
    }
  }

  /**
   * Promotes all registered entries whose path begins with the specified prefix to priority 0.
   * @param {string} prefix - Relative asset path prefix (e.g. "assets/enemies/stage2/").
   * @returns {void}
   */
  static promotePrefix(prefix) {
    const keys = Object.keys(AssetBatchLoader.entries);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].indexOf(prefix) === 0) { AssetBatchLoader.promotePath(keys[i]); }
    }
  }

  /**
   * Releases Wave 2 background image loading after the Stage-1 pre-launch gate reaches READY.
   * @returns {void}
   */
  static releaseBackgroundWave() {
    AssetBatchLoader.bgReleased = true;
    AssetBatchLoader.pump();
  }

  /**
   * Returns the highest-priority queued entry that is still in the "queued" state.
   * @returns {Object|null} Next entry to start or null when no eligible entry remains.
   */
  static pickNextEntry() {
    let maxPrio = 1;
    if (AssetBatchLoader.bgReleased) { maxPrio = 2; }
    for (let p = 0; p <= maxPrio; p++) {
      const q = AssetBatchLoader.queues[p];
      while (q.length > 0) {
        const entry = q.shift();
        if (entry && entry.state === "queued") { return entry; }
      }
    }
    return null;
  }

  /**
   * Dispatches queued image loads up to the active wave concurrency ceiling.
   * @returns {void}
   */
  static pump() {
    while (AssetBatchLoader.canStartNext()) {
      const entry = AssetBatchLoader.pickNextEntry();
      if (!entry) { return; }
      AssetBatchLoader.startEntry(entry);
    }
  }

  /**
   * Assigns onload/onerror handlers, triggers src fetch, and handles synchronous cache hits.
   * @param {Object} entry - Queue entry descriptor to begin loading.
   * @returns {void}
   */
  static startEntry(entry) {
    AssetBatchLoader.inFlight += 1;
    entry.state = "loading"; entry.img.assetState = "loading";
    entry.img.onload = function onImgLoad() { AssetBatchLoader.onEntryLoaded(entry); };
    entry.img.onerror = function onImgError() { AssetBatchLoader.onEntryError(entry); };
    entry.img.src = entry.path;
    if (entry.img.complete && entry.img.naturalWidth > 0) {
      AssetBatchLoader.onEntryLoaded(entry);
    }
  }

  /**
   * Transitions a loaded image through GPU decode before marking it ready.
   * @param {Object} entry - Entry whose onload fired or cache hit resolved.
   * @returns {void}
   */
  static onEntryLoaded(entry) {
    if (entry.state !== "loading") { return; }
    entry.state = "decoding";
    if (entry.img.decode) {
      const done = function onImgDecoded() { AssetBatchLoader.finishEntry(entry, true); };
      entry.img.decode().then(done, done);
      return;
    }
    AssetBatchLoader.finishEntry(entry, true);
  }

  /**
   * Retries a failed image request once before marking it permanently failed.
   * @param {Object} entry - Entry whose onerror fired.
   * @returns {void}
   */
  static onEntryError(entry) {
    if (entry.state !== "loading") { return; }
    entry.img.onload = null; entry.img.onerror = null;
    AssetBatchLoader.inFlight = Math.max(0, AssetBatchLoader.inFlight - 1);
    if (entry.retries < AssetBatchLoader.MAX_RETRIES) {
      entry.retries += 1; entry.state = "queued"; entry.img.assetState = "queued";
      AssetBatchLoader.queues[entry.priority].push(entry);
      AssetBatchLoader.pump();
      return;
    }
    entry.state = "failed"; entry.img.assetState = "failed";
    AssetBatchLoader.pump();
  }

  /**
   * Finalizes an entry as ready or failed, clears handlers, frees a slot, and pumps the queue.
   * @param {Object} entry - Active entry to finalize.
   * @param {boolean} ok - True when loaded and decoded successfully.
   * @returns {void}
   */
  static finishEntry(entry, ok) {
    if (entry.state === "ready" || entry.state === "failed") { return; }
    entry.img.onload = null; entry.img.onerror = null;
    AssetBatchLoader.inFlight = Math.max(0, AssetBatchLoader.inFlight - 1);
    let nextState = "failed";
    if (ok) { nextState = "ready"; }
    entry.state = nextState; entry.img.assetState = nextState;
    AssetBatchLoader.pump();
  }
}
