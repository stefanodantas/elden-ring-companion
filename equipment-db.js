'use strict';
// Equipment Database extras: subcategories, sets, "likely found" and Boc's alterations.
const setsOf = x => (Array.isArray(x.st) ? x.st : x.st ? [x.st] : []).filter(s => s !== 'Uncategorized');
const altered = x => DB.find(y => y.k === x.k && y.g === x.g && y.n === x.n + ' (Altered)');
const together = x => x.tg ? DB.filter(y => y.tg === x.tg && y !== x) : [];
function likelyFound(x) {
  if (dbDone(x)) return false;
  const base = x.n.replace(' (Altered)', '');
  return together(x).some(dbDone) || DB.some(y => y !== x && y.k === x.k && y.g === x.g && y.n.replace(' (Altered)', '') === base && dbDone(y));
}
function fillKinds() {
  const select = $('itemKind');
  if (select.querySelector('optgroup') || !DB.length) return;
  for (const [label, kinds] of [['Weapon types',['weapon']], ['Shield types',['shield']], ['Armor pieces',['head','chest','arms','legs']]]) {
    const group = document.createElement('optgroup'); group.label = label;
    [...new Set(DB.filter(x => kinds.includes(x.k) && x.t !== 'Torches').map(x => x.t))].sort().forEach(t => group.append(new Option(t === 'Gauntlets' ? 'Arms' : t, 't:' + t)));
    select.append(group);
  }
  select.append(new Option('Torches', 't:Torches'));
}
(() => {
  const key = () => `erc-character-${activeCharacterIndex}-boc-v1`;
  const boc = document.createElement('label');
  boc.innerHTML = '<input type="checkbox"> Boc can alter armor (mark altered versions too)';
  $('itemList').before(boc);
  const box = boc.firstChild;
  box.checked = localStorage.getItem(key()) === '1';
  box.onchange = () => localStorage.setItem(key(), box.checked ? '1' : '0');

  $('itemList').addEventListener('click', event => {
    const tag = event.target.closest('[data-set]');
    if (!tag) return;
    $('itemSearch').value = ''; $('itemKind').value = 'all'; $('itemGame').value = 'all'; $('itemFound').value = 'all';
    $('itemSet').value = tag.dataset.set; renderItems();
  });

  // Capture the checkbox change before the standard handler rerenders the list.
  // Keep confirm() synchronous within the user's interaction; browsers may block
  // confirmation dialogs scheduled later with setTimeout.
  $('itemList').addEventListener('change', event => {
    const input = event.target.closest('[data-item]');
    if (!input || !input.checked) return;

    const item = DB.find(x => String(x.ix) === input.dataset.item);
    if (!item) return;

    const rest = together(item).filter(x =>
      String(x.ix) !== String(item.ix) && !dbDone(x)
    );
    const confirmed = rest.length > 0 && confirm(
      `${item.tg} is obtained together. Also mark these as found?\n\n${rest.map(x => x.n).join('\n')}`
    );

    // The normal checkbox handler saves the selected item after this capture
    // listener. Apply additional selections afterward using the latest inventory.
    setTimeout(() => {
      const extra = new Set(confirmed ? rest : []);
      if (box.checked) {
        [item, ...extra].forEach(x => {
          const a = altered(x);
          if (a && !dbDone(a)) extra.add(a);
        });
      }
      if (!extra.size) return;

      const next = {...inventory};
      extra.forEach(x => { next[x.ix] = true; });
      if (!writeStore(STORAGE.inventory, next)) return;

      inventory = next;
      window.dispatchEvent(new CustomEvent('erc:companion-inventory', {
        detail: {characterIndex:activeCharacterIndex, inventory:{...inventory}}
      }));
      renderItems();
      updateSummary();
    }, 0);
  }, true);
})();
