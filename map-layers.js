'use strict';
(() => {
  const NAMED = {'Map Fragments':/^Map:/,'Memory Stones':/^Memory Stone/,'Paintings':/Painting/,'Stonesword Keys':/^Stonesword Key/,
    'Whetblades':/Whetblade/,'Deathroot':/^Deathroot/,'Dragon Hearts':/^Dragon Heart/,'Larval Tears':/^Larval Tear/,'Sacred Tears':/^Sacred Tear/,
    'Smithing Stones':/^(Ancient Dragon )?Smithing Stone/,'Somber Smithing Stones':/Somber.*Smithing Stone/};
  const CATS = {weapon:'Weapons',shield:'Shields',armor:'Armor',talisman:'Talismans',ash:'Ashes of War',sorcery:'Sorceries',incant:'Incantations',spirit:'Spirit Ashes',key:'Key Items'};
  // Player-supplied list, not verified in game. Pinned at a representative Site of Grace.
  const FARM = {"Raya Lucaria Crystal Tunnel": "Raya Lucaria Crystal Tunnel: Smithing Stone [1] (best), Smithing Stone [2] (best), Smithing Stone [3] (alternative), Somber [2] (alternative), Somber [3] (best)", "Limgrave Tunnels": "Limgrave Tunnels: Smithing Stone [1] (alternative), Somber [1] (best)", "Castle Morne Rampart": "Castle Morne: Smithing Stone [2] (alternative)", "Sellia Crystal Tunnel": "Sellia Crystal Tunnel: Smithing Stone [3] (best), Somber [3] (alternative), Somber [4] (best)", "Ruin-Strewn Precipice": "Ruin-Strewn Precipice: Smithing Stone [4] (best)", "Gael Tunnel": "Gael Tunnel: Smithing Stone [4] (alternative)", "East Capital Rampart": "Leyndell: Smithing Stone [5] (best), Smithing Stone [6] (best)", "Old Altus Tunnel": "Old Altus Tunnel: Smithing Stone [5] (alternative), Smithing Stone [6] (alternative)", "Dragon Temple": "Farum Azula: Smithing Stone [7] (best), Smithing Stone [8] (best), Somber [9] (best)", "Yelough Anix Tunnel": "Yelough Anix Tunnel: Smithing Stone [7] (alternative), Smithing Stone [8] (alternative), Somber [8] (best)", "Morne Tunnel": "Morne Tunnel: Somber [1] (alternative)", "Lake-Facing Cliffs": "Liurnia: Somber [2] (best)", "Nokron, Eternal City": "Nokron: Somber [4] (alternative)", "Sealed Tunnel": "Sealed Tunnel: Somber [5] (best)", "Altus Plateau": "Altus Plateau: Somber [5] (alternative)", "Root-Facing Cliffs": "Deeproot Depths: Somber [6] (best)", "Ninth Mt. Gelmir Campsite": "Mt. Gelmir: Somber [6] (alternative)", "Nokstella, Eternal City": "Nokstella: Somber [7] (best)", "Lake of Rot Shoreside": "Lake of Rot: Somber [7] (alternative)", "Consecrated Snowfield": "Consecrated Snowfield: Somber [8] (alternative)", "Prayer Room": "Elphael: Somber [9] (alternative)"};
  const ICON = {'Sites of Grace':'✨','Spiritsprings':'🌀','Evergaols':'⛓️','Imp Statues':'👺','Stone farming':'⛏️',Weapons:'⚔️',Shields:'🛡️',Armor:'🥋',Talismans:'📿','Ashes of War':'🔥',Sorceries:'🔷',Incantations:'🙏','Spirit Ashes':'👻','Key Items':'🔑','Memory Stones':'🧠',Paintings:'🖼️','Stonesword Keys':'🗝️',Deathroot:'🌿','Dragon Hearts':'❤️','Larval Tears':'🐛','Smithing Stones':'🪨','Somber Smithing Stones':'💎'};
  const pin = (icon, done) => L.divIcon({className:'', html:`<span class="map-pin ${done ? 'done' : ''}">${icon}</span>`, iconSize:[27,27], iconAnchor:[13,13], popupAnchor:[0,-12]});
  let highlight;
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

  function find(name, category) {
    if (!data) return [];
    const n = norm(name), hits = [];
    const add = (map, r, label) => hits.push({map, x:r[0], y:r[1], label});
    for (const [map, list] of Object.entries(data.markers)) for (const r of list) {
      const item = data.items[r[2]];
      if (item && norm(item[0]) === n) add(map, r, item[0]);
    }
    for (const [map, poi] of Object.entries(data.poi)) {
      for (const r of [...(poi.bosses || []), ...(poi.npcs || [])]) if (norm(r[2]) === n || norm(r[2]).startsWith(n + ' ') || n.startsWith(norm(r[2]) + ' ')) add(map, r, r[2]);
      if (category === 'Locations') for (const r of poi.graces || []) if (norm(r[2]) === n || norm(r[3] || '') === n) add(map, r, r[2]);
    }
    return hits;
  }

  function show(hits) {
    const count = map => hits.filter(h => h.map === map).length;
    const map = hits.map(h => h.map).sort((a, b) => count(b) - count(a))[0];
    switchTab('map');
    $('mapLayer').value = map; $('mapLayer').dispatchEvent(new Event('change'));
    setTimeout(() => {
      leafletMap.invalidateSize();
      highlight.clearLayers();
      const points = hits.filter(h => h.map === map).map(h => {
        const at = L.latLng(-h.y / 64, h.x / 64);
        L.marker(at, {icon:pin('📍'), zIndexOffset:1000}).bindTooltip(esc(h.label), {permanent:count(map) === 1}).addTo(highlight);
        return at;
      });
      if (points.length === 1) leafletMap.setView(points[0], 5);
      else leafletMap.fitBounds(L.latLngBounds(points), {padding:[60,60], maxZoom:5});
    }, 400);
  }
  const on = new Set(['Sites of Grace']);
  let data, extra = {springs:{}}, group, renderer, query = '';

  const foundKey = () => `erc-character-${activeCharacterIndex}-map-found-v1`;
  const found = () => { try { return JSON.parse(localStorage.getItem(foundKey())) || {}; } catch (e) { return {}; } };
  const dbItem = name => DB.find(x => x.n === name);

  function points(layer) {
    const out = [], map = $('mapLayer').value, poi = data.poi[map] || {};
    if (layer === 'Sites of Grace') (poi.graces || []).forEach(r => out.push([r[0], r[1], r[2]]));
    else if (layer === 'Spiritsprings') (extra.springs[map] || []).forEach(r => out.push([r[0], r[1], 'Spiritspring']));
    else if (layer === 'Evergaols') (extra.evergaols?.[map] || []).forEach(r => out.push([r[0], r[1], r[2]]));
    else if (layer === 'Imp Statues') (extra.imp?.[map] || []).forEach(r => out.push([r[0], r[1], r[2], `imp-${r[0]}-${r[1]}`]));
    else if (layer === 'Stone farming') (poi.graces || []).filter(r => FARM[r[2]]).forEach(r => out.push([r[0], r[1], FARM[r[2]]]));
    else (data.markers[map] || []).forEach(m => {
      const item = data.items[m[2]]; if (!item) return;
      const cat = data.cats[item[1]]?.id;
      if (NAMED[layer] ? NAMED[layer].test(item[0]) : CATS[cat] === layer) out.push([m[0], m[1], item[0], String(m[3]), item[6]]);
    });
    // Suppress exact duplicate records from source arrays without merging distinct locations.
    const seen = new Set();
    return out.filter(p => {
      const baseKey = `${Number(p[0]).toFixed(3)}|${Number(p[1]).toFixed(3)}|${norm(p[2])}`;
      // Collectible markers with different source IDs are distinct occurrences,
      // even when the game places them at the same coordinates with the same name.
      const key = p[3] ? `${baseKey}|${String(p[3])}` : baseKey;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function popup([, , name, id, info]) {
    const box = document.createElement('div');
    box.innerHTML = `<b>${esc(name)}</b>${info ? `<br><small>${esc(info)}</small>` : ''}`;
    if (!id) return box;
    const item = dbItem(name), label = document.createElement('label');
    label.innerHTML = `<br><input type="checkbox"> ${item ? 'In my inventory' : 'Collected'}`;
    const input = label.querySelector('input');
    input.checked = item ? !!inventory[item.ix] : !!found()[id];
    input.onchange = () => {
      if (item) {
        const before = {...inventory};
        if (input.checked) inventory[item.ix] = true; else delete inventory[item.ix];
        if (!writeStore(STORAGE.inventory, inventory)) { inventory = before; return; }
        window.dispatchEvent(new CustomEvent('erc:companion-inventory', {detail:{characterIndex:activeCharacterIndex, inventory:{...inventory}}}));
        renderItems(); updateSummary();
      } else {
        const all = found(); if (input.checked) all[id] = 1; else delete all[id];
        localStorage.setItem(foundKey(), JSON.stringify(all));
      }
      draw();
    };
    box.append(label);
    return box;
  }

  function draw() {
    group.clearLayers();
    const done = found();
    for (const layer of on) for (const p of points(layer)) {
      if (query && !p[2].toLowerCase().includes(query)) continue;
      const item = p[3] && dbItem(p[2]);
      const isDone = item ? !!inventory[item.ix] : !!done[p[3]];
      L.marker(L.latLng(-p[1] / 64, p[0] / 64), {icon:pin(ICON[layer], isDone)})
        .bindTooltip(esc(p[2])).bindPopup(() => popup(p)).addTo(group);
    }
  }

  function addPanel() {
    const control = L.control({position:'topleft'});
    control.onAdd = () => {
      const el = L.DomUtil.create('details', 'layer-panel');
      const names = ['Sites of Grace','Spiritsprings','Evergaols','Imp Statues','Stone farming', ...Object.values(CATS), ...Object.keys(NAMED).filter(n => !['Map Fragments','Whetblades','Sacred Tears'].includes(n))];
      el.innerHTML = '<summary>☰ Layers</summary><input type="search" placeholder="Search the map">' +
        names.map(n => `<label><input type="checkbox" value="${n}" ${on.has(n) ? 'checked' : ''}> ${ICON[n]} ${n}</label>`).join('') +
        '<button type="button">Download map for offline use</button><small></small>';
      el.querySelector('[type=search]').oninput = e => {
        query = e.target.value.trim().toLowerCase(); draw();
        $('mapSearch').value = e.target.value; $('mapSearch').dispatchEvent(new Event('input'));
      };
      el.querySelectorAll(':scope > label > [type=checkbox]').forEach(c => c.onchange = () => { c.checked ? on.add(c.value) : on.delete(c.value); draw(); });
      el.querySelector('button').onclick = e => download(e.target, el.querySelector('small'));
      const top = el.querySelector('[type=search]');
      top.after(...['mapLayer','mapGame','mapRegion','mapCompletion'].map(id => $(id)), document.querySelector('#map .poi-controls'), $('allLayers'), $('layerChecks'));
      for (const [id, icon] of [['showNpcs','♟'], ['showBosses','☠']]) el.querySelector("#" + id).after(` ${icon}`);
      // New buttons drive every layer; the original only covered collectibles.
      const row = document.createElement('div');
      row.className = 'layer-actions';
      for (const [text, all] of [['Select all', true], ['Unselect all', false]]) {
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'btn'; button.textContent = text;
        button.onclick = () => {
          activeMapCategories = all ? null : new Set();
          el.querySelector('#showNpcs').checked = el.querySelector('#showBosses').checked = all;
          on.clear();
          el.querySelectorAll(':scope > label > [type=checkbox]').forEach(c => { c.checked = all; if (all) on.add(c.value); });
          renderLayers(); renderMap(); draw();
        };
        row.append(button);
      }
      el.querySelector('#allLayers').hidden = true;
      el.querySelector('[type=search]').after(row);
      L.DomEvent.disableClickPropagation(el); L.DomEvent.disableScrollPropagation(el);
      return el;
    };
    control.addTo(leafletMap);
  }

  const note = document.createElement('div');
  note.className = 'tile-status';

  async function download(button, status) {
    button.disabled = true;
    const urls = new Set();
    for (const [map, codes] of Object.entries(data.tiles)) for (const c of codes) {
      const z = Math.floor(c / 10000), a = Math.floor(c / 100) % 100, b = c % 100;
      // Both orders are requested so no tile is missed; nonexistent ones are skipped.
      for (const path of [`${z}/${a}/${b}`, `${z}/${b}/${a}`])
        urls.add(`https://raw.githubusercontent.com/EthanShoeDev/elden-ring-compass/main/packages/data/images/map-tiles/${map}/base/${path}.webp`);
    }
    try {
      const cache = await caches.open('btl-v11-map-tiles'), list = [...urls];
      let done = 0, failed = 0, saved = 0;
      await Promise.all(Array.from({length:6}, async () => {
        while (list.length) {
          const url = list.pop();
          try {
            if (await cache.match(url)) saved++; else {
              const r = await fetch(url);
              if (r.ok) { await cache.put(url, r); saved++; } else if (r.status !== 404) failed++;
            }
          } catch (e) { failed++; }
          status.textContent = ` ${++done} / ${urls.size}`;
          note.textContent = `Saving offline map: ${Math.round(done / urls.size * 100)}%`;
        }
      }));
      status.textContent = failed ? ` ${failed} tiles failed. Tap again to retry.` : ' Map saved on this device.';
      note.textContent = '';
      if (!failed && saved) localStorage.setItem('erc-offline-map-v1', '1');
      navigator.storage?.persist?.();
    } catch (e) { note.textContent = ''; status.textContent = ' Download failed. Check free storage.'; }
    button.disabled = false;
  }

  const timer = setInterval(async () => {
    if (!leafletMap || !window.ER_DATA) return;
    clearInterval(timer);
    data = window.ER_DATA;
    try { extra = await (await fetch('./map-extra.json')).json(); } catch (e) { console.warn(e); }
    renderer = L.canvas({padding:.5, tolerance:6});
    group = L.markerClusterGroup({chunkedLoading:true, maxClusterRadius:55, disableClusteringAtZoom:6, showCoverageOnHover:false}).addTo(leafletMap);
    highlight = L.layerGroup().addTo(leafletMap);
    addPanel(); draw();
    window.ERMap = {find, show};
    window.dispatchEvent(new Event('erc:map-ready'));
    document.getElementById('mapFrame').append(note);
    // First use: save the whole map automatically; an unfinished download resumes next launch.
    if (navigator.onLine && window.caches && !localStorage.getItem('erc-offline-map-v1')) document.querySelector('.layer-panel button').click();
    $('mapLayer').addEventListener('change', draw);
    window.addEventListener('erc:optimizer-inventory', () => setTimeout(draw));
  }, 500);
})();
