// Reads the public, timestamped call log (calls.csv) straight from the GitHub repo, so the site never needs a rebuild for new calls.
(function () {
  const C = window.CALLS || {};
  const raw = f => `https://raw.githubusercontent.com/${C.repo}/${C.branch}/${f}`;
  const gh = `https://github.com/${C.repo}`;
  function parse(t) {
    const rows = [], lines = t.trim().split(/\r?\n/), head = split(lines[0]);
    for (const l of lines.slice(1)) { const v = split(l), o = {}; head.forEach((h, i) => o[h] = v[i]); rows.push(o); }
    return rows;
  }
  function split(l) { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmtD = d => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  // Tier from the action string: only an action that STARTS with 'LONG 2x' is the 2x tier
  // ('LONG: full exposure (1x) - 2x blocked below the 200-day' is 1x).
  const exp = a => /^LONG 2x/i.test(a || '') ? 'LONG 2x' : /^LONG/i.test(a || '') ? 'LONG 1x' : 'DEFENSIVE';
  const label = r => r.call === 'LONG' ? (/^LONG/i.test(r.action || '') ? exp(r.action) : 'LONG') : r.call;
  async function get(f) { const r = await fetch(raw(f) + '?t=' + Date.now()); if (!r.ok) throw new Error(r.status); return parse(await r.text()); }

  async function run() {
    let calls = [], back = [];
    try { calls = await get('calls.csv'); } catch (e) { }
    try { back = await get('backfill_before_timestamping.csv'); } catch (e) { }
    const last = calls[calls.length - 1];
    const cb = document.getElementById('cb-call'), sub = document.getElementById('cb-sub');
    if (cb) {
      if (!last) { cb.textContent = 'unavailable'; sub.textContent = 'Could not reach the call log right now.'; }
      else {
        cb.innerHTML = `<span class="${esc(last.call)}">${esc(label(last))}</span>`;
        sub.innerHTML = `After the ${fmtD(last.date)} close, for the next session · bull ${esc(last.bull_total)} vs 1.5 × bear ${esc(last.bear_total)} = ${esc(last.bear_weighted)}`;
      }
    }
    const st = document.getElementById('cb-streak');
    if (st && last) {
      const all = back.concat(calls).filter((r, i, a) => r.date && a.findIndex(x => x.date === r.date) === i).sort((a, b) => a.date < b.date ? -1 : 1);
      let n = 0, since = last.date;
      for (let i = all.length - 1; i >= 0 && all[i].call === last.call; i--) { n++; since = all[i].date; }
      st.textContent = `${last.call} for ${n} session${n === 1 ? '' : 's'} in a row (since ${fmtD(since)}) · ${all.length} live calls logged since ${fmtD(all[0].date)}`;
    }
    if (C.mini) return;
    const tb = document.getElementById('calls');
    if (!tb) return;
    const rows = calls.slice().reverse().map(r => `<tr><td>${esc(r.date)}</td><td class="${esc(r.call)}">${esc(label(r))}</td><td>${esc(r.bull_total)}</td><td>${esc(r.bear_total)}</td><td>${esc((r.stamped_local || '').replace('T', ' ').slice(0, 16))}</td></tr>`).join('');
    tb.innerHTML = rows || '<tr><td colspan="5">No timestamped calls yet.</td></tr>';
    const bb = document.getElementById('backfill');
    if (bb) bb.innerHTML = back.slice().reverse().map(r => `<tr><td>${esc(r.date)}</td><td class="${esc(r.call)}">${esc(label(r))}</td><td>${esc(r.bull_total)}</td><td>${esc(r.bear_total)}</td><td>not stamped</td></tr>`).join('');
    const n = document.getElementById('ncalls');
    if (n) {
      const L = calls.filter(r => r.call === 'LONG').length;
      n.textContent = calls.length ? `${calls.length} timestamped call${calls.length===1?'':'s'} since ${fmtD(calls[0].date)} (${L} LONG, ${calls.length - L} DEFENSIVE), plus ${back.length} earlier live calls that were not timestamped.` : '';
    }
    document.querySelectorAll('a[data-gh]').forEach(a => a.href = gh + a.dataset.gh);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
