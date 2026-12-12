// OY! sync merge: combines two copies of the same vault item by item, so edits made on two
// devices (or offline) are both kept instead of the later save wiping out the earlier one.
//
// base   = the vault as it was the last time this device and Drive agreed (may be null)
// local  = the vault on this device now
// remote = the vault in Google Drive now
// With a base, a side that left an item unchanged gives way to the side that changed it.
// When both changed the same item, the most recent change wins. Without a base (first sync
// after this update), the most recent change wins and nothing is deleted.
// All three are already-decrypted vault data: { items: [], bin: [{ item, at }], prefs: {} }.

/** JSON with object keys sorted, so the same content always compares equal. */
export function canon(v) {
  return JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x)
    ? Object.keys(x).sort().reduce((o, key) => { o[key] = x[key]; return o; }, {}) : x));
}
const same = (a, b) => canon(a) === canon(b);

function entries(d) {
  const m = new Map();
  if (!d) return m;
  for (const it of d.items || []) if (it && it.id) m.set(it.id, { s: 'item', v: it, t: it.updated || it.created || 0 });
  for (const b of d.bin || []) if (b && b.item && b.item.id) m.set(b.item.id, { s: 'bin', v: b, t: Math.max(b.at || 0, b.item.updated || 0) });
  return m;
}
const view = (e) => (e ? { s: e.s, v: e.v } : null);

function pick(b, l, r, hasBase) {
  if (hasBase) {
    const lc = !same(view(l), view(b)), rc = !same(view(r), view(b));
    if (!rc) return l;
    if (!lc) return r;
  } else {
    if (!l) return r;
    if (!r) return l;
  }
  // Both sides changed it. Never lose an edit to a delete: keep the copy that still exists.
  if (!l) return r;
  if (!r) return l;
  // Both edited the same item: keep each side's changed fields; where both changed the same
  // field, the most recent edit wins.
  if (b && b.s === 'item' && l.s === 'item' && r.s === 'item') {
    const v = mergeKeys(b.v, l.v, r.v, r.t > l.t);
    v.fields = mergeKeys(b.v.fields, l.v.fields, r.v.fields, r.t > l.t);
    if (l.v.updated || r.v.updated) v.updated = Math.max(l.v.updated || 0, r.v.updated || 0);
    return { s: 'item', v, t: Math.max(l.t, r.t) };
  }
  return r.t > l.t ? r : l;
}
function mergeKeys(b, l, r, remoteNewer) {
  b = b || {}; l = l || {}; r = r || {};
  const out = {};
  for (const k of new Set([...Object.keys(l), ...Object.keys(r)])) {
    const lc = !same(l[k], b[k]), rc = !same(r[k], b[k]);
    const v = rc && (!lc || remoteNewer) ? r[k] : l[k];
    if (v !== undefined) out[k] = v;
  }
  return out;
}

function mergeFlat(b, l, r, hasBase, remoteNewer) {
  if (!hasBase) return remoteNewer ? { ...(l || {}), ...(r || {}) } : { ...(r || {}), ...(l || {}) };
  return mergeKeys(b, l, r, false);
}

// remoteNewer: with no base, settings that differ come from the copy saved most recently.
export function mergeData(base, local, remote, { remoteNewer = false } = {}) {
  const hasBase = !!base;
  const B = entries(base), L = entries(local), R = entries(remote);
  const chosen = new Map();
  for (const id of new Set([...L.keys(), ...R.keys()])) {
    const e = pick(B.get(id), L.get(id), R.get(id), hasBase);
    if (e) chosen.set(id, e);
  }
  // Keep Drive's order, then add items that only this device has, so both devices settle on one order.
  const items = [], bin = [];
  const seen = new Set();
  for (const src of [remote, local]) {
    for (const it of (src && src.items) || []) {
      const e = chosen.get(it && it.id);
      if (e && e.s === 'item' && !seen.has(it.id)) { items.push(e.v); seen.add(it.id); }
    }
  }
  for (const [id, e] of chosen) if (e.s === 'bin') bin.push(e.v);
  for (const [id, e] of chosen) if (e.s === 'item' && !seen.has(id)) { items.push(e.v); seen.add(id); }
  bin.sort((a, b) => (b.at || 0) - (a.at || 0));

  // Other top-level parts (prefs and anything added later) merge key by key.
  const out = mergeFlat(base && strip(base), strip(local), strip(remote), hasBase, remoteNewer);
  out.prefs = mergeFlat(base && base.prefs, local && local.prefs, remote && remote.prefs, hasBase, remoteNewer);
  out.items = items;
  out.bin = bin;
  return out;
}
function strip(d) {
  if (!d) return {};
  const { items, bin, prefs, ...rest } = d;
  return rest;
}

/** Which password / recovery-key wrapper to keep: the one changed most recently. */
export function newerKeys(a, b) {
  return (b.keysAt || 0) > (a.keysAt || 0) ? b : a;
}
