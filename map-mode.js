'use strict';
// Full-screen Interactive Map: filters live in a slide-over drawer.
(() => {
  const section = document.getElementById('map');
  const drawer = section.querySelector('.map-layout aside');
  const listPanel = document.getElementById('mappedList')?.closest('.panel');
  if (listPanel) drawer.append(listPanel);
  const bar = document.createElement('div');
  bar.className = 'map-bar';
  bar.innerHTML = '<button type="button" class="btn">← Menu</button><button type="button" class="btn">Filters</button>';
  const [back, filters] = bar.children;
  back.onclick = () => switchTab('catalog');
  filters.onclick = () => drawer.classList.toggle('open');
  section.append(bar);
  const sync = () => {
    const active = !section.classList.contains('hidden') && getComputedStyle(section).display !== 'none';
    document.body.classList.toggle('map-mode', active);
    if (!active) drawer.classList.remove('open');
    else setTimeout(() => leafletMap?.invalidateSize(), 60);
  };
  new MutationObserver(sync).observe(section, {attributes:true, attributeFilter:['class']});
  window.addEventListener('resize', sync);
  sync();
})();
