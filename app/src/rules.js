// Editable rules of tablets and waystones: our defaults stay in the code, only what the user changed is saved.
import * as store from "./host.js";
const r5 = (v) => Math.max(0, Math.min(10, Math.round(v * 2) / 2));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const read = (k) => { const v = store.read(k); return Object.keys(v).length ? v : null; };
export function createStore(key, oldKey, defaults, fields, valid) {
  let state = { base: {}, own: [] };
  const write = () => store.write(key, state);
  // saved or imported data: anything unknown is dropped
  function clean(data) {
    const out = { base: {}, own: [] };
    const part = (d) => { const o = {}; for (const f of fields) { if (d[f] === undefined) continue; const v = f === "score" ? (Number.isFinite(d[f]) ? r5(d[f]) : null) : valid[f](d[f]); if (v !== null) o[f] = v; } return o; };
    for (const c of defaults) { const d = data?.base?.[c.id]; if (!d || typeof d !== "object") continue; const o = part(d); if (d.off === true) o.off = true; if (Object.keys(o).length) out.base[c.id] = o; }
    for (const d of Array.isArray(data?.own) ? data.own.slice(0, 200) : []) {
      if (!d || typeof d.id !== "string" || !/^own-[a-z0-9-]+$/.test(d.id) || out.own.some((x) => x.id === d.id)) continue;
      const o = part(d), at = valid.place(d);
      if (at && fields.every((f) => o[f] !== undefined)) out.own.push({ id: d.id, ...at, ...o, ...(d.off === true ? { off: true } : {}) });
    }
    return out;
  }
  const all = () => [...defaults.map((c) => ({ ...c, ...state.base[c.id], ours: true, def: c })), ...state.own.map((c) => ({ ...c, ours: false }))];
  return {
    all, clean, defaults,
    load() {
      let data = read(key);
      // scores changed with the earlier version
      if (!data && oldKey) data = { base: Object.fromEntries(Object.entries(read(oldKey) || {}).map(([id, score]) => [id, { score }])) };
      state = clean(data);
    },
    active: () => all().filter((c) => !c.off),
    save(rule) {
      const def = defaults.find((c) => c.id === rule.id);
      if (def) {
        const o = {};
        for (const f of fields) if (!same(rule[f], def[f])) o[f] = rule[f];
        if (state.base[rule.id]?.off) o.off = true;
        if (Object.keys(o).length) state.base[rule.id] = o; else delete state.base[rule.id];
      } else {
        const i = state.own.findIndex((x) => x.id === rule.id), { ours, ...r } = rule;
        if (i < 0) state.own.push(r); else state.own[i] = r;
      }
      write();
    },
    toggle(id) {
      const mine = state.own.find((x) => x.id === id), o = mine || (state.base[id] ||= {});
      if (o.off) delete o.off; else o.off = true;
      if (!mine && !Object.keys(o).length) delete state.base[id];
      write();
    },
    remove(id) { if (defaults.some((c) => c.id === id)) delete state.base[id]; else state.own = state.own.filter((x) => x.id !== id); write(); },
    resetOurs() { state.base = {}; write(); },
    snapshot: () => structuredClone(state),
    restore(data) { state = clean(data); write(); },
    count: () => Object.keys(state.base).length + state.own.length,
  };
}
