'use strict';
// Read-only reference. It never reads or writes character data.
(() => {
  const root = document.getElementById('encyclopedia');
  root.innerHTML = `<div class="toolbar"><div><h1>Encyclopedia</h1><div class="sub" id="encCount">Loading…</div></div></div>
    <div class="enc-bar"><input type="search" id="encSearch" placeholder="Search names and details"><select id="encCat"><option value="">All categories</option></select>
    <select id="encGame"><option value="">Base game and DLC</option><option value="0">Base game</option><option value="1">Shadow of the Erdtree</option><option value="2">Tarnished Edition</option></select></div>
    <div id="encList"></div><button class="btn" id="encMore" hidden>Show more</button>`;
  const el = id => document.getElementById(id);
  let all = [], limit = 50, exactName = null;

  const node = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
  const categoryFor = item => {
    const kind = item.k;
    if (kind === 'weapon') return 'Weapons';
    if (kind === 'shield') return 'Shields';
    if (kind === 'talisman') return 'Talismans';
    if (['head', 'chest', 'arms', 'legs'].includes(kind)) return 'Armor';
    if (kind === 'ash') return 'Ashes of War';
    if (kind === 'spell') return /incantation/i.test(item.t || '') ? 'Incantations' : 'Sorceries';
    return null;
  };
  const gameFor = item => item.g === 'SOTE' ? 1 : item.g === 'Tarnished Edition' ? 2 : 0;

  function render() {
    const q = el('encSearch').value.trim().toLowerCase(), cat = el('encCat').value, game = el('encGame').value;
    const rows = all.filter(e => (!cat || e.c === cat) && (game === '' || String(e.dlc) === game) && (!exactName || e.n === exactName) && (!q || e.s.includes(q)));
    el('encCount').textContent = `${rows.length.toLocaleString('en-US')} entries`;
    el('encList').replaceChildren(...rows.slice(0, limit).map(e => {
      const d = document.createElement('details'), head = node('summary', e.n);
      d.className = 'enc-entry';
      d.dataset.encName = e.n;
      d.dataset.encCategory = e.c;
      d.dataset.encGame = String(e.dlc);
      head.append(node('small', ` ${e.c}${e.dlc === 1 ? ' · Shadow of the Erdtree' : e.dlc === 2 ? ' · Tarnished Edition' : ''}`));
      const hits = window.ERMap?.find(e.n, e.c) || [];
      if (hits.length) {
        const link = node('button', hits.length > 1 ? `📍 Map (${hits.length})` : '📍 Map');
        link.type = 'button'; link.className = 'btn enc-map';
        link.onclick = event => { event.preventDefault(); window.ERMap.show(hits); };
        head.append(link);
      }
      d.append(head);
      d.addEventListener('toggle', () => {
        if (d.open && d.childElementCount === 1) e.f.forEach(([k, v]) => { const p = document.createElement('p'); p.append(node('b', k + ': '), document.createTextNode(String(v ?? ''))); d.append(p); });
      });
      return d;
    }));
    el('encMore').hidden = rows.length <= limit;
  }

  for (const id of ['encSearch', 'encCat', 'encGame']) el(id).addEventListener('input', () => { exactName = null; limit = 50; render(); });
  window.addEventListener('erc:map-ready', render);
  el('encMore').onclick = () => { limit += 50; render(); };

  const ready = fetch('./encyclopedia-data.json').then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); }).then(data => {
    for (const [c, list] of Object.entries(data.categories)) {
      el('encCat').add(new Option(c, c));
      list.forEach((e, i) => all.push({...e, c, _key: c + '|' + e.n + '|' + e.dlc + '|' + i, s: (e.n + ' ' + e.f.map(x => x[1]).join(' ')).toLowerCase()}));
    }
    all.sort((a, b) => a.n.localeCompare(b.n));
    render();
    return true;
  }).catch(error => {
    console.error(error);
    el('encCount').textContent = 'The encyclopedia could not be loaded. Reconnect and reload.';
    throw error;
  });

  function openItem(item) {
    const category = categoryFor(item);
    if (!category) throw new Error('This item type does not have an Encyclopedia category.');
    const game = gameFor(item);
    let entry = all.find(e => e.n === item.n && e.c === category && Number(e.dlc || 0) === game);
    if (!entry) {
      const fields = [['Edition', item.g === 'SOTE' ? 'Shadow of the Erdtree' : item.g === 'Tarnished Edition' ? 'Tarnished Edition' : 'Base game']];
      fields.push(['Acquisition', item.l || 'Acquisition information is not documented in this database record.']);
      const sets = Array.isArray(item.st) ? item.st : item.st ? [item.st] : [];
      if (sets.length) fields.push(['Set', sets.join(', ')]);
      entry = {
        n: item.n, c: category, dlc: game, f: fields,
        s: (item.n + ' ' + fields.map(x => x[1]).join(' ')).toLowerCase(),
        _key: 'db-item|' + String(item.ix)
      };
      all.push(entry);
    }
    exactName = item.n;
    el('encSearch').value = item.n;
    el('encCat').value = category;
    el('encGame').value = String(game);
    limit = 50;
    render();
    const target = [...el('encList').querySelectorAll('details')].find(d =>
      d.dataset.encName === item.n && d.dataset.encCategory === category && d.dataset.encGame === String(game)
    );
    if (target) {
      target.open = true;
      target.scrollIntoView({block: 'nearest', behavior: 'smooth'});
    }
  }

  window.EREncyclopedia = {ready, openItem};
  window.dispatchEvent(new Event('erc:encyclopedia-ready'));
})();
