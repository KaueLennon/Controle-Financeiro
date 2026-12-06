// Camada de armazenamento.
//  - Modo "cloud": login Google + Firestore (cada pessoa só enxerga os próprios dados).
//  - Modo "local": localStorage do navegador (usado ao abrir o arquivo direto, sem http).
// Estrutura no Firestore:  users/{uid}/meta/settings  e  users/{uid}/months/{AAAA-MM}
const Storage = {
  mode: 'local',
  KEY: 'controle-financeiro.v1',
  auth: null, db: null, user: null,
  _saved: {}, _queue: Promise.resolve(),
  onStatus: () => {},

  init() {
    const ok = typeof firebase !== 'undefined' && window.FIREBASE_CONFIG && location.protocol !== 'file:';
    if (!ok) return this.mode;
    firebase.initializeApp(window.FIREBASE_CONFIG);
    this.auth = firebase.auth();
    this.db = firebase.firestore();
    this.db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
    this.mode = 'cloud';
    return this.mode;
  },

  onAuth(cb) { this.auth.onAuthStateChanged(u => { this.user = u; this._saved = {}; cb(u); }); },
  signIn() { return this.auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()); },
  signOut() { return this.auth.signOut(); },

  _col() { return this.db.collection(`users/${this.user.uid}/months`); },
  _settingsDoc() { return this.db.doc(`users/${this.user.uid}/meta/settings`); },

  async load() {
    if (this.mode === 'local') {
      try { return JSON.parse(localStorage.getItem(this.KEY)); } catch { return null; }
    }
    const [sSnap, mSnap] = await Promise.all([this._settingsDoc().get(), this._col().get()]);
    if (!sSnap.exists && mSnap.empty) return null;
    const months = {};
    mSnap.forEach(d => { months[d.id] = d.data(); this._saved[d.id] = JSON.stringify(d.data()); });
    const settings = sSnap.exists ? sSnap.data() : {};
    this._saved.__settings = JSON.stringify(settings);
    return { v: 1, settings, months };
  },

  // Grava só o que mudou desde a última gravação.
  save(state) {
    if (this.mode === 'local') { localStorage.setItem(this.KEY, JSON.stringify(state)); return Promise.resolve(); }
    this._queue = this._queue.then(() => this._saveCloud(state));
    return this._queue;
  },

  async _saveCloud(state) {
    if (!this.user) return;
    this.onStatus('saving');
    try {
      const ops = [], applied = {};
      for (const [k, m] of Object.entries(state.months)) {
        const str = JSON.stringify(m);
        if (this._saved[k] !== str) { ops.push(b => b.set(this._col().doc(k), JSON.parse(str))); applied[k] = str; }
      }
      for (const k of Object.keys(this._saved)) {
        if (k !== '__settings' && !(k in state.months)) { ops.push(b => b.delete(this._col().doc(k))); applied[k] = null; }
      }
      const sStr = JSON.stringify(state.settings || {});
      if (this._saved.__settings !== sStr) { ops.push(b => b.set(this._settingsDoc(), JSON.parse(sStr))); applied.__settings = sStr; }
      for (let i = 0; i < ops.length; i += 400) {
        const batch = this.db.batch();
        ops.slice(i, i + 400).forEach(op => op(batch));
        await batch.commit();
      }
      for (const [k, v] of Object.entries(applied)) { if (v === null) delete this._saved[k]; else this._saved[k] = v; }
      this.onStatus('saved');
    } catch (e) {
      console.error(e);
      this.onStatus('error', e);
    }
  },
};
