'use strict';
// Read-only reference. It never reads or writes character data.
(() => {
  const root = document.getElementById('encyclopedia');
  root.innerHTML = `<div class="toolbar"><div><h1>Encyclopedia</h1><div class="sub" id="encCount">Loading…</div></div></div>
    <div class="enc-bar"><input type="search" id="encSearch" placeholder="Search names and details"><select id="encCat"><option value="">All categories</option></select>
    <select id="encGame"><option value="">Base game and DLC</option><option value="0">Base game</option><option value="1">Shadow of the Erdtree</option></select></div>
    <div id="encList"></div><button class="btn" id="encMore" hidden>Show more</button>`;
  const el = id => document.getElementById(id);
  let all = [], limit = 50;

  const node = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };

  function render() {
    const q = el('encSearch').value.trim().toLowerCase(), cat = el('encCat').value, game = el('encGame').value;
    const rows = all.filter(e => (!cat || e.c === cat) && (game === '' || String(e.dlc) === game) && (!q || e.s.includes(q)));
    el('encCount').textContent = `${rows.length.toLocaleString('en-US')} entries`;
    el('encList').replaceChildren(...rows.slice(0, limit).map(e => {
      const d = document.createElement('details'), head = node('summary', e.n);
      d.className = 'enc-entry';
      head.append(node('small', ` ${e.c}${e.dlc ? ' · DLC' : ''}`));
      const hits = window.ERMap?.find(e.n, e.c) || [];
      if (hits.length) {
        const link = node('button', hits.length > 1 ? `📍 Map (${hits.length})` : '📍 Map');
        link.type = 'button'; link.className = 'btn enc-map';
        link.onclick = event => { event.preventDefault(); window.ERMap.show(hits); };
        head.append(link);
      }
      d.append(head);
      d.addEventListener('toggle', () => {
        if (d.open && d.childElementCount === 1) e.f.forEach(([k, v]) => { const p = document.createElement('p'); p.append(node('b', k + ': '), v); d.append(p); });
      });
      return d;
    }));
    el('encMore').hidden = rows.length <= limit;
  }

  for (const id of ['encSearch', 'encCat', 'encGame']) el(id).addEventListener('input', () => { limit = 50; render(); });
  window.addEventListener('erc:map-ready', render);
  el('encMore').onclick = () => { limit += 50; render(); };

  fetch('./encyclopedia-data.json').then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }).then(data => {
    for (const [c, list] of Object.entries(data.categories)) {
      el('encCat').add(new Option(c, c));
      list.forEach(e => all.push({...e, c, s: (e.n + ' ' + e.f.map(x => x[1]).join(' ')).toLowerCase()}));
    }
    all.sort((a, b) => a.n.localeCompare(b.n));
    render();
  }).catch(error => { console.error(error); el('encCount').textContent = 'The encyclopedia could not be loaded. Reconnect and reload.'; });
})();
