'use strict';
// The Encyclopedia is an acquisition reference: it intentionally omits lore and item-effect descriptions.
(() => {
  const root = document.getElementById('encyclopedia');
  root.innerHTML = `<style>.enc-related{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.enc-progress-status{padding:8px;border:1px solid var(--line);border-radius:6px}.enc-entry summary{display:flex;align-items:center;gap:8px;flex-wrap:wrap}</style><div class="toolbar"><div><h1>Encyclopedia</h1><div class="sub" id="encCount">Loading…</div></div></div>
    <div class="enc-bar"><input type="search" id="encSearch" placeholder="Search names and acquisition details"><select id="encCat"><option value="">All categories</option></select>
    <select id="encGame"><option value="">Base game and DLC</option><option value="0">Base game</option><option value="1">Shadow of the Erdtree</option><option value="2">Tarnished Edition</option></select></div>
    <div class="enc-bar"><button class="btn" id="encShowFavorites" type="button">Favorites</button><button class="btn" id="encShowRecent" type="button">Recently viewed</button><button class="btn" id="encShowAll" type="button">All entries</button></div><div id="encList"></div><button class="btn" id="encMore" hidden>Show more</button>`;
  const el = id => document.getElementById(id);
  let all = [], limit = 50, exactName = null, quickMode = null;
  const storageKey = type => "erc-character-" + activeCharacterIndex + "-" + type + "-v1";
  const readNames = type => { try { const value=JSON.parse(localStorage.getItem(storageKey(type))||"[]"); return Array.isArray(value)?value.filter(x=>typeof x==="string"):[]; } catch { return []; } };
  const writeNames = (type, values) => { try { localStorage.setItem(storageKey(type),JSON.stringify(values)); } catch(error) { console.warn("Could not save Encyclopedia shortcuts.",error); } };
  let favorites=readNames("encyclopedia-favorites"), recent=readNames("encyclopedia-recent");
  const cache = new Map();
  const node = (tag, text) => { const n = document.createElement(tag); n.textContent = text; return n; };
  const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const categoryFor = item => {
    const kind = item.k;
    if (kind === 'weapon') return 'Weapons';
    if (kind === 'shield') return 'Shields';
    if (kind === 'talisman') return 'Talismans';
    if (['head', 'chest', 'arms', 'legs'].includes(kind)) return 'Armor';
    if (kind === 'ash') return 'Ashes of War';
    if (kind === 'spell') return /incantation/i.test(item.t || '') ? 'Incantations' : 'Sorceries';
    if (kind === 'cookbook') return 'Cookbooks';
    return null;
  };
  const gameFor = item => item.g === 'SOTE' ? 1 : item.g === 'Tarnished Edition' ? 2 : 0;
  function matchingDbItem(entry) {
    if (typeof DB === 'undefined' || !Array.isArray(DB)) return null;
    const kindForCategory = {
      'Weapons': item => item.k === 'weapon',
      'Shields': item => item.k === 'shield',
      'Armor': item => ['head', 'chest', 'arms', 'legs'].includes(item.k),
      'Talismans': item => item.k === 'talisman',
      'Sorceries': item => item.k === 'spell' && !/incantation/i.test(item.t || ''),
      'Incantations': item => item.k === 'spell' && /incantation/i.test(item.t || ''),
      'Ashes of War': item => item.k === 'ash',
      'Cookbooks': item => item.k === 'cookbook'
    };
    const matchesCategory = kindForCategory[entry.c];
    if (!matchesCategory) return null;
    const candidates = DB.filter(item => norm(item.n) === norm(entry.n) && matchesCategory(item));
    return candidates.find(item => gameFor(item) === Number(entry.dlc || 0)) || candidates[0] || null;
  }
  let mapItemIndex = null;
  function matchingMapItem(entry) {
    if (!mapItemIndex) {
      mapItemIndex = new Map();
      for (const item of (window.ER_DATA?.items || [])) {
        const key = norm(item[0]).replace(/^ash of war /, '');
        if (!mapItemIndex.has(key)) mapItemIndex.set(key, []);
        mapItemIndex.get(key).push(item);
      }
    }
    const candidates = mapItemIndex.get(norm(entry.n).replace(/^ash of war /, '')) || [];
    if (!candidates.length) return null;
    const categoryForEntry = {
      'Weapons':'weapon', 'Shields':'shield', 'Armor':'armor',
      'Talismans':'talisman', 'Sorceries':'sorcery', 'Incantations':'incant',
      'Ashes of War':'ash', 'Spirit Ashes':'spirit', 'Crystal Tears':'tear',
      'Great Runes':'key', 'Whetblades':'key', 'Cookbooks':'book',
      'Bell Bearings':'key', 'Ammunition':'ammo', 'Multiplayer':'key',
      'Consumables':'consumable', 'Materials':'material',
      'Upgrade Materials':'upgrades'
    };
    const expectedCategory = categoryForEntry[entry.c];
    const matching = expectedCategory
      ? candidates.filter(item => window.ER_DATA?.cats?.[item[1]]?.id === expectedCategory)
      : candidates;
    if (!matching.length) return candidates.length === 1 ? candidates[0] : null;
    return matching.find(item => Number(item[3] || 0) === Number(entry.dlc || 0)) || matching[0];
  }
  function fieldsFor(entry) {
    if (cache.has(entry._key)) return cache.get(entry._key);
    const item = matchingDbItem(entry), source = matchingMapItem(entry);
    const sourceFields = (entry.f || []).filter(([key, value]) =>
      /^(where to find|locations?|locations? & drops?|acquisition|how to acquire|how to obtain|obtained|drops?)$/i.test(String(key)) && String(value || '').trim()
    );
    const clean = value => String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    const acquisition = clean(item?.l)
      || sourceFields.map(field => clean(field[1])).filter(Boolean).join(' · ')
      || clean(source?.[7])
      || 'Acquisition information is not documented in the available sources.';
    const fields = [['Where to find / drop', acquisition]];
    const together = window.ERMap?.foundTogether?.(entry.n) || [];
    if (together.length) fields.push(['Found together with', together.join(', ')]);
    const sets = Array.isArray(item?.st) ? item.st : item?.st ? [item.st] : [];
    if (sets.length) fields.push(['Set', sets.join(', ')]);
    if (item && ['weapon', 'shield', 'head', 'chest', 'arms', 'legs', 'talisman'].includes(item.k)) {
      const statNames = ['STR', 'DEX', 'INT', 'FAI', 'ARC'];
      const requirements = Array.isArray(item.q)
        ? item.q.map((value, index) => Number(value) > 0 ? statNames[index] + ' ' + value : null).filter(Boolean)
        : [];
      fields.push(['Requirements', requirements.join(' · ') || 'None']);
      fields.push(['Weight', item.w !== undefined && item.w !== null ? String(item.w) : '—']);
      if (item.k === 'weapon' || item.k === 'shield') {
        fields.push(['Attribute scaling', item.sc || '—']);
        fields.push(['Upgrade level', '+0']);
        fields.push(['Note', 'Weapon and shield requirements, weight and scaling are shown at +0.']);
      } else if (item.sc) {
        fields.push(['Attribute scaling', item.sc]);
      }
    }
    cache.set(entry._key, fields);
    return fields;
  }
  function searchText(entry) {
    return (entry.n + ' ' + fieldsFor(entry).map(field => field[1]).join(' ')).toLowerCase();
  }
  function render() {
    const q = el('encSearch').value.trim().toLowerCase(), cat = el('encCat').value, game = el('encGame').value;
    const sourceRows = quickMode==='favorites'?all.filter(e=>favorites.includes(e._key)):quickMode==='recent'?recent.map(key=>all.find(e=>e._key===key)).filter(Boolean):all;
    const rows = sourceRows.filter(e => (!cat || e.c === cat) && (game === '' || String(e.dlc) === game) && (!exactName || e.n === exactName) && (!q || searchText(e).includes(q)));
    el('encCount').textContent = `${rows.length.toLocaleString('en-US')} ${quickMode==='favorites'?'favorites':quickMode==='recent'?'recent entries':'entries'}`;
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
      const item = matchingDbItem(e);
      const favorite=node('button',favorites.includes(e._key)?'★ Favorite':'☆ Favorite');favorite.type='button';favorite.className='btn enc-map';favorite.onclick=event=>{event.preventDefault();favorites=favorites.includes(e._key)?favorites.filter(key=>key!==e._key):[e._key,...favorites];writeNames('encyclopedia-favorites',favorites);favorite.textContent=favorites.includes(e._key)?'★ Favorite':'☆ Favorite';if(quickMode==='favorites')render();};head.append(favorite);
      if (item && (item.k === 'weapon' || item.k === 'shield')) {
        const upgrade = node('button', '⬆ Upgrades');
        upgrade.type = 'button'; upgrade.className = 'btn enc-map';
        upgrade.onclick = async event => {
          event.preventDefault();
          switchTab('optimizer', 4);
          try {
            await window.loadNativeOptimizer(activeCharacterIndex, getCharacterNames());
            window.EROptimizer.openUpgradeItem(item.n);
          } catch (error) {
            console.error('Could not open this item in Upgrades:', error);
          }
        };
        head.append(upgrade);
      }
      d.append(head);
      d.addEventListener('toggle', () => {
        if(d.open){recent=[e._key,...recent.filter(key=>key!==e._key)].slice(0,20);writeNames('encyclopedia-recent',recent);}
        if(d.open&&d.childElementCount===1){
          const status=node('p',item?(dbDone(item)?'Progress: Found in your inventory':'Progress: Not found yet'):'Progress: No Collectible Database checklist record');status.className='enc-progress-status';d.append(status);
          const related=[];
          if(item){const sets=Array.isArray(item.st)?item.st:item.st?[item.st]:[];const together=window.ERMap?.foundTogether?.(item.n)||[];DB.filter(candidate=>candidate!==item&&((sets.length&&sets.some(set=>(Array.isArray(candidate.st)?candidate.st:candidate.st?[candidate.st]:[]).includes(set)))||together.some(name=>norm(name)===norm(candidate.n)))).slice(0,8).forEach(candidate=>related.push(candidate));}
          if(related.length){const box=node('div','Related items');box.className='enc-related';d.append(box);related.forEach(candidate=>{const button=node('button',candidate.n);button.type='button';button.className='btn enc-map';button.onclick=()=>openItem(candidate);box.append(button);});}
          fieldsFor(e).forEach(([key,value])=>{const p=document.createElement('p');p.append(node('b',key+': '),document.createTextNode(String(value??'')));d.append(p);});
        }
      });
      return d;
    }));
    el('encMore').hidden = rows.length <= limit;
  }
  for (const id of ['encSearch', 'encCat', 'encGame']) el(id).addEventListener('input', () => { exactName = null; limit = 50; render(); });
  el('encShowFavorites').onclick=()=>{quickMode='favorites';exactName=null;render();};
  el('encShowRecent').onclick=()=>{quickMode='recent';exactName=null;render();};
  el('encShowAll').onclick=()=>{quickMode=null;exactName=null;render();};
  window.addEventListener('erc:character-changed',()=>{favorites=readNames('encyclopedia-favorites');recent=readNames('encyclopedia-recent');quickMode=null;render();});
  function refresh() { cache.clear(); mapItemIndex = null; render(); }
  window.addEventListener('erc:map-ready', refresh);
  window.addEventListener('erc:db-ready', refresh);
  window.addEventListener('erc:companion-inventory', refresh);
  el('encMore').onclick = () => { limit += 50; render(); };
  const ready = fetch('./encyclopedia-data.json').then(response => {
    if (!response.ok) throw Error('HTTP ' + response.status);
    return response.json();
  }).then(data => {
    for (const [category, list] of Object.entries(data.categories)) {
      el('encCat').add(new Option(category, category));
      list.forEach((entry, index) => all.push({...entry, c: category, _key: category + '|' + entry.n + '|' + entry.dlc + '|' + index}));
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
      entry = {n: item.n, c: category, dlc: game, f: [], _key: 'db-item|' + String(item.ix)};
      all.push(entry);
    }
    quickMode=null;exactName = item.n;
    el('encSearch').value = item.n;
    el('encCat').value = category;
    el('encGame').value = String(game);
    limit = 50;
    render();
    const target = [...el('encList').querySelectorAll('details')].find(d =>
      d.dataset.encName === item.n && d.dataset.encCategory === category && d.dataset.encGame === String(game)
    );
    if (target) { target.open = true; target.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }
  }
  window.EREncyclopedia = {ready, openItem};
  window.dispatchEvent(new Event('erc:encyclopedia-ready'));
})();