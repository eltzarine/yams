/* Équivalent de Cloudflare D1 (prepare/bind/first/all/run/batch) sur SQLite (node:sqlite) */
export function d1(db) {
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    _run() { return db.prepare(sql).run(...args.map(v => v === undefined ? null : v)); },
    async first() { const r = db.prepare(sql).get(...args.map(v => v === undefined ? null : v)); return r ? { ...r } : null; },
    async all() { return { results: db.prepare(sql).all(...args.map(v => v === undefined ? null : v)).map(r => ({ ...r })) }; },
    async run() { const r = this._run(); return { success: true, meta: { changes: Number(r.changes) } }; },
  });
  return {
    prepare: sql => stmt(sql),
    async batch(list) {
      db.exec("BEGIN");
      try { const out = list.map(s => s._run()); db.exec("COMMIT"); return out.map(r => ({ success: true, meta: { changes: Number(r.changes) } })); }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
}
