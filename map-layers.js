'use strict';
(() => {
  const NAMED = {'Map Fragments':/^Map:/,'Memory Stones':/^Memory Stone/,'Paintings':/Painting/,'Stonesword Keys':/^Stonesword Key/,
    'Whetblades':/Whetblade/,'Deathroot':/^Deathroot/,'Dragon Hearts':/^Dragon Heart/,'Larval Tears':/^Larval Tear/,'Sacred Tears':/^Sacred Tear/,
    'Smithing Stones':/^(Ancient Dragon )?Smithing Stone/,'Somber Smithing Stones':/Somber.*Smithing Stone/};
  const CATS = {upgrades:'Flask & Blessing Upgrades',weapon:'Weapons',shield:'Shields',armor:'Armor',talisman:'Talismans',ash:'Ashes of War',sorcery:'Sorceries',incant:'Incantations',spirit:'Spirit Ashes',key:'Key Items',tear:'Crystal Tears',remembrance:'Remembrances & Great Runes',book:'Notes & Maps',smithing:'Upgrade Materials',consumable:'Consumables',ammo:'Ammunition',material:'Crafting Materials'};
  // Player-supplied list, not verified in game. Pinned at a representative Site of Grace.
  const FARM = {"Raya Lucaria Crystal Tunnel": "Raya Lucaria Crystal Tunnel: Smithing Stone [1] (best), Smithing Stone [2] (best), Smithing Stone [3] (alternative), Somber [2] (alternative), Somber [3] (best)", "Limgrave Tunnels": "Limgrave Tunnels: Smithing Stone [1] (alternative), Somber [1] (best)", "Castle Morne Rampart": "Castle Morne: Smithing Stone [2] (alternative)", "Sellia Crystal Tunnel": "Sellia Crystal Tunnel: Smithing Stone [3] (best), Somber [3] (alternative), Somber [4] (best)", "Ruin-Strewn Precipice": "Ruin-Strewn Precipice: Smithing Stone [4] (best)", "Gael Tunnel": "Gael Tunnel: Smithing Stone [4] (alternative)", "East Capital Rampart": "Leyndell: Smithing Stone [5] (best), Smithing Stone [6] (best)", "Old Altus Tunnel": "Old Altus Tunnel: Smithing Stone [5] (alternative), Smithing Stone [6] (alternative)", "Dragon Temple": "Farum Azula: Smithing Stone [7] (best), Smithing Stone [8] (best), Somber [9] (best)", "Yelough Anix Tunnel": "Yelough Anix Tunnel: Smithing Stone [7] (alternative), Smithing Stone [8] (alternative), Somber [8] (best)", "Morne Tunnel": "Morne Tunnel: Somber [1] (alternative)", "Lake-Facing Cliffs": "Liurnia: Somber [2] (best)", "Nokron, Eternal City": "Nokron: Somber [4] (alternative)", "Sealed Tunnel": "Sealed Tunnel: Somber [5] (best)", "Altus Plateau": "Altus Plateau: Somber [5] (alternative)", "Root-Facing Cliffs": "Deeproot Depths: Somber [6] (best)", "Ninth Mt. Gelmir Campsite": "Mt. Gelmir: Somber [6] (alternative)", "Nokstella, Eternal City": "Nokstella: Somber [7] (best)", "Lake of Rot Shoreside": "Lake of Rot: Somber [7] (alternative)", "Consecrated Snowfield": "Consecrated Snowfield: Somber [8] (alternative)", "Prayer Room": "Elphael: Somber [9] (alternative)"};
  const ICON = {'Sites of Grace':'✨','Spiritsprings':'🌀','Evergaols':'⛓️','Imp Statues':'👺','Stone farming':'⛏️','Flask & Blessing Upgrades':'🌱',Weapons:'⚔️',Shields:'🛡️',Armor:'🥋',Talismans:'📿','Ashes of War':'🔥',Sorceries:'🔷',Incantations:'🙏','Spirit Ashes':'👻','Key Items':'🔑','Crystal Tears':'🔮','Remembrances & Great Runes':'💠','Notes & Maps':'📖','Upgrade Materials':'⚒️',Consumables:'🧪',Ammunition:'🏹','Crafting Materials':'🪨','Memory Stones':'🧠',Paintings:'🖼️','Stonesword Keys':'🗝️',Deathroot:'🌿','Dragon Hearts':'❤️','Larval Tears':'🐛','Smithing Stones':'🪨','Somber Smithing Stones':'💎'};
  const pin = (icon, done) => L.divIcon({className:'', html:`<span class="map-pin ${done ? 'done' : ''}">${icon}</span>`, iconSize:[27,27], iconAnchor:[13,13], popupAnchor:[0,-12]});
  let highlight;
  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const RUNE_PICKUP = /^(?:Golden|Hero(?:'s)?|Lord(?:'s)?|Numen(?:'s)?|Elden Lord(?:'s)?|Marika(?:'s)?|Shadow Realm|Lands Between)\s+Rune(?:\s*\[?\d+\]?)?$/i;
  const isRunePickup = item => !!item && RUNE_PICKUP.test(String(item[0] || '').trim());
  // These special collectibles are already rendered by the companion's main location dataset.
  // Keep them out of the supplemental layers so the same pickup is not drawn twice.
  function isMainCollectible(item) {
    const name = String(item[0] || ''), type = String(item[4] || '');
    return name === 'Golden Seed' || name === 'Sacred Tear' ||
      type === 'Crystal Tear' || /Crystal Tear$/.test(name) ||
      /^Map:/.test(name) || /Bell Bearing/.test(name) ||
      /^Mending Rune/.test(name) || /Great Rune/.test(name) ||
      /Whetblade/.test(name) || name === 'Flask of Wondrous Physick' ||
      name === 'Ancient Dragon Smithing Stone' ||
      name === 'Somber Ancient Dragon Smithing Stone' ||
      /Cookbook|Recipe/.test(name);
  }

  // MapGenie associates some NPCs' entire inventory with every quest-stage spawn.
  // Keep only confirmed acquisition points for those items, rather than showing
  // their equipment/rewards at every place the NPC can appear.
  const ITEM_MARKER_ALLOWLIST = {
    // Stormhawk Axe has two fixed pickups (Leyndell and Castle Sol) plus Nepheli's
    // two-axe drop, which can be obtained at one of her alternative quest locations.
    // Her Roundtable-stage duplicate pins are coalesced by the proximity rule below.
    "Stormhawk Axe": ["10_00_00_00.10000730.2", "11_00_00_00.l11000105.0", "11_10_00_00.11100780.2", "11_10_00_00.11100781.2", "60_34_42_00.1034420700.2", "60_51_57_00.l1051570220.0"],
    "Scepter of the All-Knowing": ["11_05_00_00.11050850.1", "npc.sir-gideon-ofnir-the-all-knowing.4366.3708", "npc.sir-gideon-ofnir-the-all-knowing.4322.3708"],
    "All-Knowing Helm": ["11_05_00_00.11050850.1", "npc.sir-gideon-ofnir-the-all-knowing.4366.3708", "npc.sir-gideon-ofnir-the-all-knowing.4322.3708"],
    "All-Knowing Armor": ["11_05_00_00.11050850.1", "npc.sir-gideon-ofnir-the-all-knowing.4366.3708", "npc.sir-gideon-ofnir-the-all-knowing.4322.3708"],
    "All-Knowing Gauntlets": ["11_05_00_00.11050850.1", "npc.sir-gideon-ofnir-the-all-knowing.4366.3708", "npc.sir-gideon-ofnir-the-all-knowing.4322.3708"],
    "All-Knowing Greaves": ["11_05_00_00.11050850.1", "npc.sir-gideon-ofnir-the-all-knowing.4366.3708", "npc.sir-gideon-ofnir-the-all-knowing.4322.3708"],
    "Sword of Milos": ["11_10_00_00.11100745.2", "35_00_00_00.35000715.2", "35_00_00_00.35000716.2", "60_45_52_10.1045520705.1"],
    "Hoslow's Petal Whip": ["60_39_44_00.1039440711.2", "60_39_44_00.1039440710.2", "60_50_56_00.1050560700.1", "npc.juno-hoslow-knight-of-blood.5804.2095"],
    "Shard of Alexander": ["npc.alexander-warrior-jar.6652.2550"],
    "Flock's Canvas Talisman": ["npc.sage-gowry.5675.6738"],
    "Companion Jar": ["manual.jar-bairn.2966.5275"],
    "Beast Champion Helm": ["13_00_00_00.13000710.1"],
    "Beast Champion Armor (Altered)": ["13_00_00_00.13000710.1"],
    "Beast Champion Gauntlets": ["13_00_00_00.13000710.1"],
    "Beast Champion Greaves": ["13_00_00_00.13000710.1"],
    "Prosthesis-Wearer Heirloom": ["npc.millicent.5778.6666"],
    "Iron Kasa": ["60_49_53_00.1049530700.2"],
    "Ronin's Armor": ["60_49_53_00.1049530700.2"],
    "Ronin's Gauntlets": ["60_49_53_00.1049530700.2"],
    "Ronin's Greaves": ["60_49_53_00.1049530700.2"],
    "Eccentric's Hood": ["14_00_00_00.14000717.2", "npc.witch-hunter-jerren.1887.4837"],
    "Glintstone Kris": ["npc.sorceress-sellen.1850.4822", "npc.sorceress-sellen.1857.4805"],
    "Witch's Glintstone Crown": ["npc.sorceress-sellen.1850.4822", "npc.sorceress-sellen.1857.4805"],
    "Arsenal Charm": ["npc.nepheli-loux-warrior.3143.6599"],
    "Inseparable Sword": ["12_03_00_00.12030710.2"],
    "Carian Filigreed Crest": ["npc.smithing-master-iji.1705.4019", "npc.war-counselor-iji.1705.4019"],
    "Magic Scorpion Charm": ["npc.preceptor-seluvis.1609.3683"],
    "Royal Greatsword": ["60_34_50_00.1034500741.2", "npc.blaidd-the-half-wolf.1603.3706", "npc.blaidd-the-half-wolf.1632.3680"],
    "Blaidd's Armor": ["npc.blaidd-the-half-wolf.1603.3706", "npc.blaidd-the-half-wolf.1632.3680"],
    "Blaidd's Gauntlets": ["npc.blaidd-the-half-wolf.1603.3706", "npc.blaidd-the-half-wolf.1632.3680"],
    "Blaidd's Greaves": ["npc.blaidd-the-half-wolf.1603.3706", "npc.blaidd-the-half-wolf.1632.3680"],
    "Erdsteel Dagger": ["11_00_00_00.l11000590.0", "npc.kenneth-haight-limgrave-heir.4726.7298"],
    "Blackguard's Iron Mask": ["npc.blackguard.2262.5561", "npc.blackguard.4276.3138"],
    "Buckler": ["npc.gatekeeper-gostoc.3209.6793"],
    "Caestus": ["npc.gatekeeper-gostoc.3209.6793"],
    "Bandit Manchettes": ["npc.gatekeeper-gostoc.3209.6793"],
    "Bandit Boots": ["npc.gatekeeper-gostoc.3209.6793"],
    "Bandit Garb": ["npc.gatekeeper-gostoc.3209.6793"],
    "Parrying Dagger": ["npc.patches.4009.6971", "npc.patches.3993.6986", "npc.patches.2340.5728"],
    "Estoc": ["npc.patches.4009.6971", "npc.patches.3993.6986", "npc.patches.2340.5728", "npc.nomadic-merchant.2724.6142"],
    "Horse Crest Wooden Shield": ["npc.patches.4009.6971", "npc.patches.3993.6986", "npc.patches.2340.5728"],
    "Magma Whip Candlestick": ["npc.patches.2216.2867"],
    // Flamemace is a normal Fire Monk drop; keep only audited Fire Monk spawns.
    "Monk's Flamemace": [
      "30_17_00_00.30170310.2", "30_17_00_00.30170350.2",
      "60_35_54_00.1035540210.2",
      "60_52_55_00.1052550230.2", "60_52_55_00.1052550231.2",
      "60_52_55_00.1052550232.2", "60_52_55_00.1052550233.2",
      "60_52_55_00.1052550234.2", "60_52_55_00.1052550236.2",
      "60_52_55_00.1052550237.2", "60_52_55_00.1052550238.2",
      "60_52_55_00.1052550239.2", "60_52_55_00.1052550240.2",
      "60_52_55_00.1052550241.2", "60_52_55_00.1052550242.2",
      "60_52_55_00.1052550246.2", "60_52_55_00.1052550247.2",
      "60_52_55_00.1052550248.2", "60_52_55_00.1052550249.2"
    ],
    // Flameblade is dropped by one specific Fire Monk in Giant-Conquering Hero's Grave.
    "Monk's Flameblade": ["30_17_00_00.30170313.2"]
  };
  const ITEM_MARKER_EXCLUSIONS = {
    "Longhaft Axe": ["11_10_00_00.11100715.2", "60_41_38_00.1041380700.2"],
    "Blue Silver Mail Hood": ["npc.latenna-the-albinauric.5027.1674"],
    "Blue Silver Mail Armor": ["npc.latenna-the-albinauric.5027.1674"],
    "Blue Silver Bracelets": ["npc.latenna-the-albinauric.5027.1674"],
    "Blue Silver Mail Skirt": ["npc.latenna-the-albinauric.5027.1674"],
    "Sacrificial Twig": ["npc.patches.6180.6839", "npc.patches.6201.6782", "npc.patches.2532.2772", "npc.patches.2931.2635", "npc.edgar-the-revenger.1427.5221", "npc.fia-deathbed-companion.2881.7627", "npc.fia-deathbed-companion.2907.7595", "npc.fia-deathbed-companion.4472.3108", "npc.fia-deathbed-companion.4471.3109"]
  };
  // Pidia is stationary; the source duplicated his full inventory at a second nearby pin.
  // Keep the canonical merchant pin and suppress the duplicate item-marker row entirely.
  const DUPLICATE_ITEM_MARKER_IDS = new Set([
    "npc.pidia-carian-servant.1819.3731"
  ]);
  function isValidItemMarker(item, markerId) {
    if (!item) return false;
    const name = String(item[0] || ''), id = String(markerId || '');
    if (DUPLICATE_ITEM_MARKER_IDS.has(id)) return false;
    if (Object.prototype.hasOwnProperty.call(ITEM_MARKER_ALLOWLIST, name))
      return ITEM_MARKER_ALLOWLIST[name].includes(id);
    return !(ITEM_MARKER_EXCLUSIONS[name] || []).includes(id);
  }

  function addManualItemMarkers(mapData) {
    if (!mapData || !mapData.items || !mapData.markers || !mapData.markers.M00) return;
    const findIndex = name => mapData.items.findIndex(item => item[0] === name);
    const shabriri = mapData.markers.M00.find(row => String(row[3]) === '60_49_53_00.1049530700.2');
    if (shabriri) {
      shabriri[4] = Array.isArray(shabriri[4]) ? shabriri[4] : [];
      for (const name of ["Ronin's Armor", "Ronin's Gauntlets", "Ronin's Greaves"]) {
        const index = findIndex(name);
        if (index >= 0 && !shabriri[4].some(entry => Number(entry[0]) === index))
          shabriri[4].push([index, 1, 100]);
      }
    }
    const companionIndex = findIndex('Companion Jar');
    if (companionIndex >= 0 && !mapData.markers.M00.some(row =>
      String(row[3]) === 'manual.jar-bairn.2966.5275'
    )) {
      // Jar-Bairn's first Jarburg position; the talisman is left where he sat after his quest.
      mapData.markers.M00.push([2966.1, 5274.9, 2, 'manual.jar-bairn.2966.5275', [[companionIndex, 1, 100]], 0, '', '', 0]);
    }
  }

  // Merge repeated markers for the same item when they are geographically close.
  // Widely separated acquisition areas remain separate; merged IDs stay as aliases
  // so existing per-character found states continue to work.
  function coalesceNearbyItemMarkers(records, radius = 75) {
    const buckets = new Map(), passthrough = [];
    for (const record of records) {
      const itemIndex = Array.isArray(record) ? record[5] : record.itemIndex;
      if (itemIndex === undefined || itemIndex === null) { passthrough.push(record); continue; }
      const key = Array.isArray(record) ? String(itemIndex) : `${record.map}|${itemIndex}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(record);
    }
    const mergedRecords = [...passthrough];
    for (const bucket of buckets.values()) {
      const clusters = [];
      for (const record of bucket) {
        const x = Array.isArray(record) ? Number(record[0]) : Number(record.x);
        const y = Array.isArray(record) ? Number(record[1]) : Number(record.y);
        let target = null, nearest = Infinity;
        for (const cluster of clusters) {
          const cx = cluster.reduce((sum, item) => sum + (Array.isArray(item) ? Number(item[0]) : Number(item.x)), 0) / cluster.length;
          const cy = cluster.reduce((sum, item) => sum + (Array.isArray(item) ? Number(item[1]) : Number(item.y)), 0) / cluster.length;
          const distance = Math.hypot(x - cx, y - cy);
          if (distance <= radius && distance < nearest) { target = cluster; nearest = distance; }
        }
        if (target) target.push(record); else clusters.push([record]);
      }
      for (const cluster of clusters) {
        if (cluster.length === 1) { mergedRecords.push(cluster[0]); continue; }
        const x = cluster.reduce((sum, item) => sum + (Array.isArray(item) ? Number(item[0]) : Number(item.x)), 0) / cluster.length;
        const y = cluster.reduce((sum, item) => sum + (Array.isArray(item) ? Number(item[1]) : Number(item.y)), 0) / cluster.length;
        if (Array.isArray(cluster[0])) {
          const first = [...cluster[0]];
          first[0] = x; first[1] = y;
          const ids = [...new Set(cluster.flatMap(item => [item[3], ...(Array.isArray(item[8]) ? item[8] : [])]).filter(Boolean))];
          first[8] = ids.filter(id => id !== first[3]);
          mergedRecords.push(first);
        } else mergedRecords.push({...cluster[0], x, y});
      }
    }
    return mergedRecords;
  }

  function find(name, category) {
    if (!data) return [];
    const n = norm(name), hits = [];
    const add = (map, r, label, itemIndex) => hits.push({map, x:r[0], y:r[1], label, ...(itemIndex === undefined ? {} : {itemIndex})});
    const seenItems = new Set();
    for (const [map, list] of Object.entries(data.markers)) for (const r of list) {
      for (const entry of (Array.isArray(r[4]) ? r[4] : [])) {
        const itemIndex = Number(entry[0]);
        const item = data.items[itemIndex];
        if (!item || isRunePickup(item) || norm(item[0]) !== n || !isValidItemMarker(item, r[3])) continue;
        const key = `${map}|${Number(r[0]).toFixed(1)}|${Number(r[1]).toFixed(1)}|${itemIndex}`;
        if (seenItems.has(key)) continue;
        seenItems.add(key);
        add(map, r, item[0], itemIndex);
      }
    }
    for (const [map, poi] of Object.entries(data.poi)) {
      for (const r of [...(poi.bosses || []), ...(poi.npcs || [])]) if (norm(r[2]) === n || norm(r[2]).startsWith(n + ' ') || n.startsWith(norm(r[2]) + ' ')) add(map, r, r[2]);
      if (category === 'Locations') for (const r of poi.graces || []) if (norm(r[2]) === n || norm(r[3] || '') === n) add(map, r, r[2]);
    }
    return coalesceNearbyItemMarkers(hits);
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
  let togetherIndex = null, mapNameIndices = null;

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
      const markerId = String(m[3] || `${m[0]}_${m[1]}`);
      const entries = Array.isArray(m[4]) ? m[4] : [];
      entries.forEach((entry, entryIndex) => {
        const itemIndex = Number(entry[0]);
        const item = data.items[itemIndex];
        if (!item || isMainCollectible(item) || isRunePickup(item) || !isValidItemMarker(item, markerId)) return;
        const cat = data.cats[item[1]]?.id;
        if (!(NAMED[layer] ? NAMED[layer].test(item[0]) : CATS[cat] === layer)) return;
        // Keep the original marker ID for the first item so existing found-state keys survive.
        const occurrenceId = entryIndex === 0 ? markerId : `${markerId}:item-${itemIndex}`;
        out.push([m[0], m[1], item[0], occurrenceId, String(item[5] || item[6] || ''), itemIndex, Number(entry[1] || 1)]);
      });
    });
    // Suppress the same item at the same coordinates, even when the source lists it
    // once as an item placement and again as an NPC reward. Different item indices
    // at the same coordinates remain separate markers.
    const seen = new Map();
    const deduplicated = out.filter(p => {
      const baseKey = `${Number(p[0]).toFixed(1)}|${Number(p[1]).toFixed(1)}|${norm(p[2])}`;
      const key = p[5] !== undefined
        ? `${Number(p[0]).toFixed(1)}|${Number(p[1]).toFixed(1)}|item-${p[5]}`
        : baseKey;
      if (seen.has(key)) {
        const first = seen.get(key);
        if (p[3] && p[3] !== first[3]) {
          first[8] = [...(first[8] || []), p[3]];
        }
        return false;
      }
      seen.set(key, p);
      return true;
    });
    return coalesceNearbyItemMarkers(deduplicated);
  }

  function popup([, , name, id, info, , quantity, , aliases]) {
    const box = document.createElement('div');
    const quantityText = Number(quantity) > 1 ? `<br><small>Quantity: ${Number(quantity)}</small>` : '';
    box.innerHTML = `<b>${esc(name)}</b>${quantityText}${info ? `<br><small>${esc(info)}</small>` : ''}`;
    if (!id) return box;
    const item = dbItem(name), label = document.createElement('label');
    label.innerHTML = `<br><input type="checkbox"> ${item ? 'In my inventory' : 'Collected'}`;
    const input = label.querySelector('input'), allFound = found();
    input.checked = item ? !!inventory[item.ix] : !!(allFound[id] || (Array.isArray(aliases) && aliases.some(alias => allFound[alias])));
    input.onchange = () => {
      if (item) {
        const before = {...inventory};
        if (input.checked) inventory[item.ix] = true; else delete inventory[item.ix];
        if (!writeStore(STORAGE.inventory, inventory)) { inventory = before; return; }
        window.dispatchEvent(new CustomEvent('erc:companion-inventory', {detail:{characterIndex:activeCharacterIndex, inventory:{...inventory}}}));
        renderItems(); updateSummary();
      } else {
        const all = found();
        for (const key of [id, ...(Array.isArray(aliases) ? aliases : [])]) {
          if (input.checked) all[key] = 1; else delete all[key];
        }
        localStorage.setItem(foundKey(), JSON.stringify(all));
      }
      draw();
    };
    box.append(label);
    return box;
  }

  function draw() {
    group.clearLayers();
    const done = found(), rendered = new Set();
    for (const layer of on) for (const p of points(layer)) {
      if (query && !p[2].toLowerCase().includes(query)) continue;
      const identity = p[5] !== undefined
        ? `${$('mapLayer').value}|${Number(p[0]).toFixed(1)}|${Number(p[1]).toFixed(1)}|item-${p[5]}`
        : `${layer}|${Number(p[0]).toFixed(1)}|${Number(p[1]).toFixed(1)}|${norm(p[2])}`;
      if (rendered.has(identity)) continue;
      rendered.add(identity);
      const item = p[3] && dbItem(p[2]);
      const isDone = item ? !!inventory[item.ix] : !!(done[p[3]] || (Array.isArray(p[8]) && p[8].some(alias => done[alias])));
      L.marker(L.latLng(-p[1] / 64, p[0] / 64), {icon:pin(ICON[layer] || '📍', isDone)})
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
    addManualItemMarkers(data);
    try { extra = await (await fetch('./map-extra.json')).json(); } catch (e) { console.warn(e); }
    renderer = L.canvas({padding:.5, tolerance:6});
    group = L.markerClusterGroup({chunkedLoading:true, maxClusterRadius:55, disableClusteringAtZoom:6, showCoverageOnHover:false}).addTo(leafletMap);
    highlight = L.layerGroup().addTo(leafletMap);
    addPanel(); draw();
    function foundTogether(name) {
      if (!data) return [];
      if (!togetherIndex) {
        togetherIndex = new Map();
        mapNameIndices = new Map();
        data.items.forEach((item, index) => {
          const key = norm(item[0]).replace(/^ash of war /, '');
          if (!mapNameIndices.has(key)) mapNameIndices.set(key, []);
          mapNameIndices.get(key).push(index);
        });
        for (const rows of Object.values(data.markers)) for (const row of rows) {
          const entries = Array.isArray(row[4]) ? row[4] : [];
          const ids = [...new Set(entries.map(entry => Number(entry[0])))]
            .filter(index => Number.isInteger(index) && data.items[index]);
          for (const index of ids) {
            if (!togetherIndex.has(index)) togetherIndex.set(index, new Set());
            for (const otherIndex of ids) {
              if (otherIndex !== index) togetherIndex.get(index).add(data.items[otherIndex][0]);
            }
          }
        }
      }
      const indices = mapNameIndices.get(norm(name).replace(/^ash of war /, '')) || [];
      const names = new Set();
      for (const index of indices) for (const other of (togetherIndex.get(index) || [])) names.add(other);
      return [...names].sort((a, b) => a.localeCompare(b));
    }
    window.ERMap = {find, show, foundTogether};
    window.dispatchEvent(new Event('erc:map-ready'));
    document.getElementById('mapFrame').append(note);
    // First use: save the whole map automatically; an unfinished download resumes next launch.
    if (navigator.onLine && window.caches && !localStorage.getItem('erc-offline-map-v1')) document.querySelector('.layer-panel button').click();
    $('mapLayer').addEventListener('change', draw);
    window.addEventListener('erc:optimizer-inventory', () => setTimeout(draw));
  }, 500);
})();
