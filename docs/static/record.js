// Growth-of-$1 chart: the market model vs SPY. Data: record.json in the public call-log repo, rebuilt each night
// by stamp_call.py from the same build_data.py that feeds the private "Scorecard vs S&P" page.
// record.json: {asof, start, live_start, d:[dates], s:[2x-tier daily returns], s1:[1x daily returns], m:[SPY], x:[exposure]}
(function () {
  const C = window.CALLS || {};
  const el = document.getElementById('record');
  if (!el) return;
  const url = `https://raw.githubusercontent.com/${C.repo}/${C.branch}/record.json`;
  const RANGES = [['all', 'Since 2006'], ['10y', '10Y'], ['5y', '5Y'], ['1y', '1Y'], ['ytd', 'YTD'], ['live', 'Live']];
  let D, range = 'all', lev = '1x';
  const fmtP = v => (v >= 0 ? '+' : '') + (v * 100).toFixed(1) + '%';
  const fmtD = s => new Date(s + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

  function startIndex() {
    const n = D.d.length, last = D.d[n - 1];
    const back = y => { const t = new Date(last + 'T12:00:00'); t.setFullYear(t.getFullYear() - y); const s = t.toISOString().slice(0, 10); return D.d.findIndex(v => v >= s); };
    if (range === 'all') return 0;
    if (range === 'live') return Math.max(0, D.d.findIndex(v => v >= D.live_start) - 1);
    if (range === 'ytd') { const i = D.d.findIndex(v => v >= last.slice(0, 4) + '-01-01'); return Math.max(0, i - 1); }
    return Math.max(0, back(+range.replace('y', '')));
  }

  function stats(r, d0, d1, n) {
    let eq = 1, pk = 1, dd = 0;
    for (const v of r) { eq *= 1 + v; pk = Math.max(pk, eq); dd = Math.min(dd, eq / pk - 1); }
    const yrs = (new Date(d1) - new Date(d0)) / 3.156e10;
    return { tot: eq - 1, cagr: yrs > 0.9 ? Math.pow(eq, 1 / yrs) - 1 : null, dd };
  }

  // Year-by-year table (model page only): shows the years the model lagged, to set expectations.
  function yearly() {
    const t = document.getElementById('yearly');
    if (!t) return;
    const sr = lev === '2x' ? D.s : D.s1, Y = {};
    for (let i = 1; i < D.d.length; i++) {
      const y = D.d[i].slice(0, 4);
      if (!Y[y]) Y[y] = { m: 1, s: 1, inv: 0, n: 0, first: D.d[i] };
      Y[y].m *= 1 + sr[i]; Y[y].s *= 1 + D.m[i]; Y[y].n++; if (D.x[i] > 0) Y[y].inv++;
    }
    const ys = Object.keys(Y).sort(), last = ys[ys.length - 1], first = ys[0];
    let lag = 0, full = 0, rows = '';
    for (const y of ys.slice().reverse()) {
      const r = Y[y], m = r.m - 1, s = r.s - 1, df = (m - s) * 100;
      const part = y === first ? ` <span class="yn">from ${fmtD(r.first)}</span>` : y === last ? ` <span class="yn">to ${fmtD(D.asof)}${D.live_start.startsWith(y) ? '; live from ' + fmtD(D.live_start) : ''}</span>` : '';
      if (y !== first && y !== last) { full++; if (df < 0) lag++; }
      rows += `<tr><td>${y}${part}</td><td>${fmtP(m)}</td><td>${fmtP(s)}</td><td class="${df >= 0 ? 'up' : 'dn'}">${(df >= 0 ? '+' : '−') + Math.abs(df).toFixed(1)}</td><td>${Math.round(100 * r.inv / r.n)}%</td></tr>`;
    }
    t.innerHTML = `<p class="yr-sum">${lev === '2x' ? '2x tier' : '1x'} version. The model trailed the S&amp;P 500 in <b>${lag} of ${full}</b> full calendar years. Most of its edge came from a few years with large declines it sat out; in strong, steady bull years it usually lags because it spends some days in T-bills.</p>
      <div class="tbl"><table class="yr"><thead><tr><th>Year</th><th>Model (${lev === '2x' ? '2x tier' : '1x'})</th><th>S&amp;P 500 (SPY)</th><th>Difference (pts)</th><th>Time invested</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="rec-note">Total returns. Before ${fmtD(D.live_start)} every row is a <b>hypothetical backtest</b> of the same rules, not live trading. Includes 2 bp per change in exposure and T-bill interest while out. Follows the 1x / 2x switch on the chart above.</p>`;
  }

  function draw() {
    const i0 = startIndex(), n = D.d.length;
    const sr = lev === '2x' ? D.s : D.s1;
    const dates = D.d.slice(i0), ms = [1], ss = [1];
    for (let i = i0 + 1; i < n; i++) { ms.push(ms[ms.length - 1] * (1 + sr[i])); ss.push(ss[ss.length - 1] * (1 + D.m[i])); }
    const W = Math.max(300, Math.min(760, (el.clientWidth || 760) - 14)), H = W < 500 ? 240 : 300, pl = 44, pr = 12, pt = 12, pb = 26;
    const lo = Math.log(Math.min(...ms, ...ss)), hi = Math.log(Math.max(...ms, ...ss));
    const X = k => pl + (W - pl - pr) * k / Math.max(1, dates.length - 1);
    const Y = v => pt + (H - pt - pb) * (1 - (Math.log(v) - lo) / Math.max(1e-9, hi - lo));
    // shading for invested days
    let sh = '';
    for (let k = 1; k < dates.length;) {
      const x = D.x[i0 + k]; if (!x) { k++; continue; }
      let j = k; while (j < dates.length && D.x[i0 + j] === x) j++;
      sh += `<rect x="${X(k - 1).toFixed(1)}" y="${pt}" width="${(X(j - 1) - X(k - 1)).toFixed(1)}" height="${H - pt - pb}" class="${x === 2 && lev === '2x' ? 'inv2' : 'inv'}"/>`;
      k = j;
    }
    const path = a => a.map((v, k) => (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
    // y ticks (log): pick nice multiples
    const ticks = []; const vmin = Math.exp(lo), vmax = Math.exp(hi);
    for (const t of [0.5, 0.75, 0.9, 0.95, 1, 1.05, 1.1, 1.25, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20, 30, 40, 60]) if (t >= vmin * 0.98 && t <= vmax * 1.02) ticks.push(t);
    const keep = []; for (const t of ticks.slice().reverse()) { if (!keep.length || Y(t) - Y(keep[keep.length - 1]) >= 26) keep.push(t); }
    const yt = keep.map(t => `<line x1="${pl}" x2="${W - pr}" y1="${Y(t).toFixed(1)}" y2="${Y(t).toFixed(1)}" class="grid"/><text x="${pl - 6}" y="${(Y(t) + 4).toFixed(1)}" class="yt">$${t}</text>`).join('');
    // x ticks: years
    const yrs = []; let lastY = '';
    dates.forEach((d, k) => { const y = d.slice(0, 4); if (y !== lastY) { yrs.push([k, y]); lastY = y; } });
    const xs = Math.ceil(yrs.length / 8);
    const xt = (yrs.length > 1 ? yrs.filter((_, i) => i % xs === 0) : [[0, fmtD(dates[0])]]).map(([k, y]) => `<text x="${X(k).toFixed(1)}" y="${H - 8}" class="xt">${y}</text>`).join('');
    // live marker
    const li = dates.findIndex(v => v >= D.live_start);
    const live = li > 0 ? `<line x1="${X(li).toFixed(1)}" x2="${X(li).toFixed(1)}" y1="${pt}" y2="${H - pb}" class="livel"/><text x="${(X(li) - 4).toFixed(1)}" y="${pt + 12}" class="livet">live →</text>` : '';
    const svg = `<svg viewBox="0 0 ${W} ${H}" class="rec-svg" role="img" aria-label="Growth of one dollar, model vs SPY">${sh}${yt}${xt}${live}
      <path d="${path(ss)}" class="spy"/><path d="${path(ms)}" class="mod"/>
      <line class="hov" x1="0" x2="0" y1="${pt}" y2="${H - pb}" style="display:none"/></svg>`;
    const a = stats(sr.slice(i0 + 1), dates[0], dates[dates.length - 1]), b = stats(D.m.slice(i0 + 1), dates[0], dates[dates.length - 1]);
    const inv = dates.slice(1).filter((_, k) => D.x[i0 + 1 + k] > 0).length / Math.max(1, dates.length - 1);
    const fig = (lab, va, vb) => `<div class="rf"><div class="rl">${lab}</div><div><b class="mc">${va}</b> <span class="sc">vs ${vb}</span></div></div>`;
    const btn = (k, t, cur) => `<button data-k="${k}" aria-pressed="${k === cur}">${t}</button>`;
    el.innerHTML = `<div class="rec-top"><div class="rec-btns">${RANGES.map(([k, t]) => btn(k, t, range)).join('')}</div>
      <div class="rec-btns lev"><span class="levlbl">Sizing:</span>${btn('1x', '1x', lev)}${btn('2x', '2x tier', lev)}</div></div>
      <p class="rec-lev">${lev === '2x'
        ? `<b>Showing the 2x tier.</b> Same calls, but on the strongest LONG days (very few bear points and the S&amp;P 500 above its 200-day average) the model doubles up using SSO, a 2x S&amp;P 500 ETF. The darker shading marks those days. More return over time, but deeper drops. <button class="lk" data-k="1x">Show 1x</button>`
        : `<b>Showing 1x.</b> The model's calls with no leverage: the S&amp;P 500 (SPY) when LONG, T-bills when DEFENSIVE. A second version doubles exposure on the strongest LONG days. <button class="lk" data-k="2x">Show the 2x tier</button>`}</p>
      <div class="rec-legend"><span class="lm"></span> Model (${lev === '2x' ? '2x tier in SSO' : '1x: SPY or T-bills'}) <span class="ls"></span> SPY buy and hold <span class="li"></span> invested</div>
      <div class="rec-chart">${svg}<div class="tip" style="display:none"></div></div>
      <div class="rec-figs">${fig('Total', fmtP(a.tot), fmtP(b.tot))}${a.cagr !== null ? fig('Per year', fmtP(a.cagr), fmtP(b.cagr)) : ''}${fig('Worst drop', fmtP(a.dd), fmtP(b.dd))}${fig('Time invested', Math.round(inv * 100) + '%', '100%')}</div>
      <p class="rec-note">${fmtD(dates[0])} to ${fmtD(D.asof)}. Before ${fmtD(D.live_start)} the line is a <b>hypothetical backtest</b> of the same rules; after it, the published live calls. Includes 2 bp per change in exposure and T-bill interest while out. Not investment advice; past results, real or hypothetical, do not predict future results.</p>`;
    el.querySelectorAll('.rec-btns button, .rec-lev .lk').forEach(b => b.onclick = () => { if (b.dataset.k === '1x' || b.dataset.k === '2x') lev = b.dataset.k; else range = b.dataset.k; draw(); });
    yearly();
    const sv = el.querySelector('svg'), tip = el.querySelector('.tip'), hv = el.querySelector('.hov');
    sv.addEventListener('mousemove', e => {
      const r = sv.getBoundingClientRect(), px = (e.clientX - r.left) * W / r.width;
      const k = Math.max(0, Math.min(dates.length - 1, Math.round((px - pl) / (W - pl - pr) * (dates.length - 1))));
      hv.setAttribute('x1', X(k)); hv.setAttribute('x2', X(k)); hv.style.display = '';
      tip.style.display = ''; tip.style.left = Math.min(r.width - 170, Math.max(0, (X(k) / W) * r.width + 8)) + 'px';
      tip.innerHTML = `${fmtD(dates[k])}<br>Model $${ms[k].toFixed(2)} · SPY $${ss[k].toFixed(2)}`;
    });
    sv.addEventListener('mouseleave', () => { tip.style.display = 'none'; hv.style.display = 'none'; });
  }

  fetch(url + '?t=' + Math.floor(Date.now() / 3.6e6)).then(r => { if (!r.ok) throw 0; return r.json(); })
    .then(j => { D = j; draw(); let w = el.clientWidth; window.addEventListener('resize', () => { if (Math.abs(el.clientWidth - w) > 20) { w = el.clientWidth; draw(); } }); })
    .catch(() => { el.innerHTML = '<p class="meta">The record chart could not be loaded right now.</p>'; });
})();
