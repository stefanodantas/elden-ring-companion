
(() => {
  'use strict';

  const SOURCE_URL = './optimizer-engine.txt';
  const GLOBAL_NAME = 'EROptimizer';

  const CALLBACKS = [
    'tab', 'swProf', 'save', 'pfOpts', 'applyClass',
    'cOut', 'rInv', 'rEq', 'modeUI',
    'run', 'modeUI2', 'uFilter', 'rUp', 'tg',
    'own', 'wset', 'wash', 'setEq', 'useSet', 'budTxt',
    'setAttribute', 'setGreatRune', 'setMemorySlots',
    'removeSpell', 'addSpell', 'setShowAllAshes',
    'setTwoHand', 'setRoll'
  ];

let instance = null;
let loading = null;
let loadingCharacterIndex = null;

  function setStatus(message, warning = false) {
    const status = document.getElementById('optimizerStatus');

    if (!status) return;

    status.textContent = message;
    status.classList.toggle('warn', warning);
  }


function syncProfile(activeIndex, characterNames) {
  const index = Number(activeIndex);

  if (!Number.isInteger(index) || index < 0 || index > 2) {
    throw new Error('Invalid active character index.');
  }

  const raw = localStorage.getItem('erao4');
  let profile;

  if (raw === null) {
    profile = {};
  } else {
    try {
      profile = JSON.parse(raw);
    } catch (e) {
      throw new Error(
        'Character profile data is corrupted. Original data was preserved.'
      );
    }

    if (
      !profile ||
      typeof profile !== 'object' ||
      Array.isArray(profile)
    ) {
      throw new Error(
        'Character profile has an invalid structure. Original data was preserved.'
      );
    }

    if (
      profile.names !== undefined &&
      !Array.isArray(profile.names)
    ) {
      throw new Error(
        'Character names have an invalid structure. Original data was preserved.'
      );
    }

    if (
      profile.data !== undefined &&
      !Array.isArray(profile.data)
    ) {
      throw new Error(
        'Character profiles have an invalid structure. Original data was preserved.'
      );
    }

    if (
      Array.isArray(profile.data) &&
      profile.data.some(entry =>
        entry !== null &&
        (
          typeof entry !== 'object' ||
          Array.isArray(entry)
        )
      )
    ) {
      throw new Error(
        'A character profile is invalid. Original data was preserved.'
      );
    }
  }

  profile.names = Array.isArray(profile.names)
    ? profile.names.slice(0, 3)
    : [];

  if (Array.isArray(characterNames)) {
    profile.names = characterNames.slice(0, 3);
  }

  while (profile.names.length < 3) {
    profile.names.push(`Character ${profile.names.length + 1}`);
  }

  profile.names = profile.names.map((name, i) => {
    const normalized = String(name || '').trim();
    return normalized || `Character ${i + 1}`;
  });

  profile.data = Array.isArray(profile.data)
    ? profile.data.slice(0, 3)
    : [];

  while (profile.data.length < 3) {
    profile.data.push(null);
  }

  // The app's selected character is authoritative; record it on first run.
  localStorage.setItem('erc-active-character-v1', String(index));

  profile.cur = index;

  localStorage.setItem('erao4', JSON.stringify(profile));
}

  function rewriteHandlers(source) {
    return source.replace(
      /\bon(click|change|input|submit|keydown|keyup|focus|blur)\s*=\s*(\\?)"([^"]*?)(?:\\)?"/gi,
      (_, eventName, quoteEscape, expression) => {
        let code = expression.replace(
          /\b(S|PR|U|DB)\b/g,
          `${GLOBAL_NAME}.$1`
        );

        const callbackPattern = new RegExp(
          `\\b(${CALLBACKS.join('|')})\\s*(?=\\()`,
          'g'
        );

        code = code.replace(
          callbackPattern,
          `${GLOBAL_NAME}.$1`
        );

        return `on${eventName}=${quoteEscape}"${code}${quoteEscape}"`;
      }
    );
  }

  function scopeStyles(css) {
    let result = css;

    result = result.replace(
      /body::before\{[^}]*\}/g,
      ''
    );

    result = result.replace(/:root/g, ':host');

    result = result.replace(
      /\bhtml(?=\s*\{)/g,
      ':host'
    );

    result = result.replace(
      /\bbody(?=\s*(?:\{|::))/g,
      ':host'
    );

    result += `
      :host {
        display: block;
        min-width: 0;
      }

      nav,
      #pf,
      #pn {
        display: none !important;
      }

      .bar:has(#pf) {
        display: none !important;
      }
    `;

    return result;
  }

  function extractSource(html) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    const styles = doc.querySelector('style');

    const scripts = [...doc.querySelectorAll('script')]
      .map(element => element.textContent || '')
      .filter(source => source.trim().length > 0)
      .sort((a, b) => b.length - a.length);

    if (!styles || !doc.body || !scripts.length) {
      throw new Error(
        'The original optimizer source could not be parsed.'
      );
    }

    const engine = scripts[0];

    doc.querySelectorAll('script').forEach(element => {
      element.remove();
    });

    let markup = doc.body.innerHTML;

    markup = markup.replace(
      '<h3>Character profile</h3>',
      '<h3>Starting class</h3>'
    );

    markup = markup.replace(
      'Up to 3 characters, each with its own attributes, found items and equipment. Applying a class sets your attributes, marks its starting items as found and equips them.',
      'Applying a starting class sets your attributes, marks its starting items as found and equips them.'
    );

    return {
      css: scopeStyles(styles.textContent),
      markup: rewriteHandlers(markup),
      script: rewriteHandlers(engine)
    };
  }

  function adaptEngine(source) {
    let script = source;

    const domHelper =
      'const $=id=>document.getElementById(id);';

    if (!script.includes(domHelper)) {
      throw new Error(
        'Could not locate the original optimizer DOM helper.'
      );
    }

    script = script.replace(
      domHelper,
      'const $=id=>root.getElementById(id);'
    );

    const profileInitEnd = 'PR.data[PR.cur]=S;';

    if (!script.includes(profileInitEnd)) {
      throw new Error(
        'Could not locate the optimizer profile initialization.'
      );
    }

    script = script.replace(
      profileInitEnd,
      profileInitEnd + '\nlet PK=null,PKA=false;'
    );

    script = script.replace(
      'window.PK=pick;window.PKA=!!all;',
      'PK=pick;PKA=!!all;'
    );

    script = script.replace(
      /window\.PK\[j\]/g,
      'PK[j]'
    );

    script = script.replace(
      /window\.PKA/g,
      'PKA'
    );

    const storageListener =
      /\nwindow\.addEventListener\("storage",event=>\{[\s\S]*?\}\);\s*$/;

    if (!storageListener.test(script)) {
      throw new Error(
        'Could not safely isolate the original storage listener.'
      );
    }

    script = script.replace(storageListener, '\n');

    const sharedSave =
      'localStorage.setItem(sharedInventoryKey(),JSON.stringify(found));';

    const sharedSavePattern =
      /localStorage\.setItem\(\s*sharedInventoryKey\(\),\s*JSON\.stringify\(found\)\s*\);/;

    if (!sharedSavePattern.test(script)) {
      throw new Error(
        'Could not locate the original shared inventory writer.'
      );
    }

    script = script.replace(
      sharedSavePattern,
      match => match + `
      window.dispatchEvent(new CustomEvent(
        'erc:optimizer-inventory',
        {
          detail: {
            characterIndex: PR.cur,
            inventory: found
          }
        }
      ));
      `
    );

    return script;
  }

async function loadNativeOptimizer(activeIndex, characterNames) {
    const requestedIndex = Number(activeIndex);

    if (
      !Number.isInteger(requestedIndex) ||
      requestedIndex < 0 ||
      requestedIndex > 2
    ) {
      throw new Error('Invalid active character index.');
    }

if (instance) {
  if (Number(instance.api.PR.cur) !== requestedIndex) {
    instance = null;
    throw new Error(
      'Optimizer character mismatch. Reload the application before continuing.'
    );
  }

  return instance;
}

    if (loading) {
      if (loadingCharacterIndex !== requestedIndex) {
        throw new Error(
          'Another character is currently initializing. Please reload the application.'
        );
      }

      return loading;
    }

    loadingCharacterIndex = requestedIndex;

    loading = (async () => {
      const mount = document.getElementById('optimizerMount');

      if (!mount) {
        throw new Error(
          'The native optimizer mount element is missing.'
        );
      }

      syncProfile(activeIndex, characterNames);

      setStatus('Loading native Equipment Optimizer…');

      const response = await fetch(SOURCE_URL);

      if (!response.ok) {
        throw new Error(
          'Could not load the original optimizer source.'
        );
      }

      const parts = extractSource(await response.text());

      const root = mount.shadowRoot ||
        mount.attachShadow({ mode: 'open' });

      root.innerHTML =
        `<style>${parts.css}</style>${parts.markup}`;

      const engine = adaptEngine(parts.script);

const factory = new Function(
        'root',
        'expectedCharacterIndex',
        'setStatus',
        engine + `

        return {
          get DB() { return DB; },
          get S() { return S; },
          get PR() { return PR; },
          get U() { return U; },

          tab,
          swProf,
          save,
          pfOpts,
          applyClass,
          cOut,
          rInv,
          rEq,
          modeUI,
          run,
          modeUI2,
          uFilter,
          rUp,
          tg,
          openUpgradeItem(itemName) {
            const item = DB.find(entry =>
              (entry.k === 'weapon' || entry.k === 'shield') &&
              entry.n === String(itemName)
            );
            if (!item || !WCX[item.ix]) return false;
            U.w = item.ix;
            U.a = null;
            U.l = null;
            U.th = false;
            const search = root.getElementById('uq');
            if (search) search.value = item.n;
            tab(4);
            uFilter();
            return true;
          },
          own,
          wset,
          wash,
          setEq,
          useSet,
          budTxt,
          setAttribute,
          setGreatRune,
          setMemorySlots,
          removeSpell,
          addSpell,
          setShowAllAshes,
          setTwoHand,
          setRoll,


syncInventory(found) {
  if (
    !Number.isInteger(expectedCharacterIndex) ||
    PR.cur !== expectedCharacterIndex
  ) {
    setStatus(
      'Warning: Character identity mismatch. Inventory synchronization was blocked.',
      true
    );
    return false;
  }

  if (
    !found ||
    typeof found !== 'object' ||
    Array.isArray(found)
  ) {
    setStatus(
      'Warning: Invalid inventory data received. The current inventory was preserved.',
      true
    );
    return false;
  }

  const validInventory = {};
  const inventoryEntries = Object.entries(found);

  if (
    !inventoryEntries.every(([key, value]) =>
      /^\\d+$/.test(key) &&
      DB.some(item => String(item.ix) === key) &&
      (value === true || value === 1)
    )
  ) {
    setStatus(
      'Warning: Invalid inventory entries received. The current inventory was preserved.',
      true
    );
    return false;
  }

  inventoryEntries.forEach(([key]) => {
    validInventory[key] = true;
  });

const previousProfile = JSON.parse(JSON.stringify(S));
  delete previousProfile.own;

  const previousProfileJSON =
    JSON.stringify(previousProfile);

  applySharedInventory(validInventory);
  sanitizeEquippedInventory();

  const nextProfile = { ...S };
  delete nextProfile.own;

  const nextProfileJSON =
    JSON.stringify(nextProfile);

  if (nextProfileJSON !== previousProfileJSON) {
    if (currentProfileWriteBlocked) {
      setStatus(
        'Warning: Equipment was updated in memory, but the existing character profile could not be safely saved.',
        true
      );
      return false;
    }

    try {
      const profileKey =
        'erc-character-' + expectedCharacterIndex + '-optimizer-profile-v1';

      localStorage.setItem(
        profileKey,
        nextProfileJSON
      );

      PR.data[expectedCharacterIndex] = nextProfile;

    } catch (error) {
      setStatus(
        'Warning: Updated equipment could not be saved.',
        true
      );
      return false;
    }
  }

  rInv();
  rEq();

  return true;
},

syncProfile(profile) {
  if (
    !Number.isInteger(expectedCharacterIndex) ||
    PR.cur !== expectedCharacterIndex
  ) {
    setStatus(
      'Warning: Character identity mismatch. Profile synchronization was blocked.',
      true
    );
    return false;
  }
  if (
    !profile ||
    typeof profile !== 'object' ||
    Array.isArray(profile)
  ) {
    setStatus(
      'Warning: Invalid character profile received. Current data was preserved.',
      true
    );
    return false;
  }

  const isObject = value =>
    value &&
    typeof value === 'object' &&
    !Array.isArray(value);

  const validItemSlots = (slots, expectedLength) =>
    slots === undefined ||
    (
      Array.isArray(slots) &&
      slots.length === expectedLength &&
      slots.every(item => item === null || typeof item === 'string')
    );

  const validArmorSlots = eq =>
    ['head', 'chest', 'arms', 'legs'].every(slot =>
      eq[slot] === undefined ||
      eq[slot] === null ||
      typeof eq[slot] === 'string'
    );

  if (
    (
      profile.att !== undefined &&
      (
        !isObject(profile.att) ||
        !Object.entries(profile.att).every(([key, value]) =>
          ['VIG', 'MIN', 'END', 'STR', 'DEX', 'INT', 'FAI', 'ARC'].includes(key) &&
          Number.isInteger(value) &&
          value >= 1 &&
          value <= 99
        )
      )
    ) ||
    (profile.eq !== undefined && !isObject(profile.eq)) ||
    (
      isObject(profile.eq) &&
      (
        !validItemSlots(profile.eq.rh, 3) ||
        !validItemSlots(profile.eq.lh, 3) ||
        !validItemSlots(profile.eq.tal, 4) ||
        !validArmorSlots(profile.eq)
      )
    ) ||
    (
      profile.kt !== undefined &&
      (
        !Array.isArray(profile.kt) ||
        profile.kt.length > 2 ||
        !profile.kt.every(value =>
          ['STR', 'DEX', 'INT', 'FAI'].includes(value)
        )
      )
    ) ||
    (
      profile.sp !== undefined &&
      (
        !Array.isArray(profile.sp) ||
        !profile.sp.every(value =>
          typeof value === 'string' &&
          DB.some(item =>
            item.id === value &&
            item.k === 'spell'
          )
        ) ||
        new Set(profile.sp).size !== profile.sp.length
      )
    ) ||
    (
      profile.th !== undefined &&
      (
        !isObject(profile.th) ||
        !Object.entries(profile.th).every(([key, value]) =>
          /^(rh|lh)[0-2]$/.test(key) &&
          typeof value === 'boolean'
        )
      )
    ) ||
    (
      profile.wa !== undefined &&
      (
        !isObject(profile.wa) ||
        !Object.entries(profile.wa).every(([key, value]) =>
          /^(rh|lh)[0-2]$/.test(key) &&
          isObject(value) &&
          Object.keys(value).every(field =>
            ['af', 'up', 'ash'].includes(field)
          ) &&
          (value.af === undefined ||
            (Number.isInteger(value.af) && value.af >= -1 && value.af <= 12)) &&
          (value.up === undefined ||
            (Number.isInteger(value.up) && value.up >= 0 && value.up <= 25)) &&
          (value.ash === undefined || typeof value.ash === 'string')
        )
      )
    ) ||
    (
      profile.mode !== undefined &&
      !['type', 'phys', 'status', 'poise'].includes(profile.mode)
    ) ||
    (
      profile.dt !== undefined &&
      (!Number.isInteger(profile.dt) || profile.dt < 0 || profile.dt >= DT.length)
    ) ||
    (
      profile.rs !== undefined &&
      (!Number.isInteger(profile.rs) || profile.rs < 0 || profile.rs >= RS.length)
    ) ||
    (
      profile.pw !== undefined &&
      (typeof profile.pw !== 'number' || !Number.isFinite(profile.pw) || profile.pw < 0)
    ) ||
    (
      profile.roll !== undefined &&
      ![0.3, 0.7, 1].includes(profile.roll)
    ) ||
    (
      profile.ms !== undefined &&
      (!Number.isInteger(profile.ms) || profile.ms < 2 || profile.ms > 10)
    ) ||
    (
      profile.gr !== undefined &&
      !['', 'godrick', 'radahn', 'morgott'].includes(profile.gr)
    ) ||
    (
      profile.ao !== undefined &&
      typeof profile.ao !== 'boolean'
    ) ||
    (
      profile.kt !== undefined &&
      new Set(profile.kt).size !== profile.kt.length
    )
  ) {
    setStatus(
      'Warning: Invalid character profile structure. Current data was preserved.',
      true
    );
    return false;
  }

  const currentInventory = S.own;

  const next = Object.assign(
    {},
    defaults,
    profile
  );

  next.att = Object.assign(
    {},
    defaults.att,
    profile.att || {}
  );

  next.eq = Object.assign(
    {},
    defaults.eq,
    profile.eq || {}
  );

  ['rh', 'lh', 'tal'].forEach(slot => {
    const length = slot === 'tal' ? 4 : 3;

    if (!Array.isArray(next.eq[slot])) {
      next.eq[slot] = defaults.eq[slot].slice();
    } else {
      next.eq[slot] = Array.from(
        { length },
        (_, i) => next.eq[slot][i] || null
      );
    }
  });

  ['head', 'chest', 'arms', 'legs'].forEach(slot => {
    if (!(slot in next.eq)) {
      next.eq[slot] = null;
    }
  });

  next.own = currentInventory;

  S = next;
  sanitizeEquippedInventory();
  PR.data[PR.cur] = S;

  rChar();
  rEq();
  budTxt();

  const controls = [
    ['mode', S.mode],
    ['dt', S.dt],
    ['rs', S.rs],
    ['pw', S.pw],
    ['roll', S.roll],
    ['a_mode', S.mode],
    ['a_dt', S.dt],
    ['a_rs', S.rs],
    ['a_pw', S.pw],
    ['a_roll', S.roll]
  ];

  controls.forEach(([id, value]) => {
    const element = $(id);

    if (element) {
      element.value = value;
    }
  });

 ['dtw', 'a_dtw'].forEach(id => {
    const element = $(id);

    if (element) {
      element.style.display =
        S.mode === 'type' ? '' : 'none';
    }
  });

  ['rsw', 'a_rsw'].forEach(id => {
    const element = $(id);
    if (element) {
      element.style.display =
        S.mode === 'status' ? '' : 'none';
    }
  });

  return true;
},

          getInventory() {
            try {
              return JSON.parse(
                localStorage.getItem(sharedInventoryKey()) || '{}'
              ) || {};
            } catch (e) {
              return {};
            }
          }
        };
        `
      );

      const api = factory(root, requestedIndex, setStatus);

      window[GLOBAL_NAME] = api;

      instance = {
        root,
        api
      };

      window.addEventListener(
        'erc:companion-inventory',
        event => {
          const detail = event.detail || {};

          if (
            Number(detail.characterIndex) !==
            Number(api.PR.cur)
          ) {
            return;
          }

          api.syncInventory(detail.inventory);
        }
      );
      window.addEventListener(
        'storage',
        event => {
          const expectedKey =
            `erc-character-${api.PR.cur}-btll-inventory-v1`;

          if (event.key !== expectedKey) {
            return;
          }

          let nextInventory;

          try {
            if (event.newValue === null) {
              throw new Error('Inventory storage was removed.');
            }

            nextInventory = JSON.parse(event.newValue);

            if (
              !nextInventory ||
              typeof nextInventory !== 'object' ||
              Array.isArray(nextInventory)
            ) {
              throw new Error('Invalid inventory structure.');
            }

            const validInventory = {};

            for (const [key, value] of Object.entries(nextInventory)) {
              if (
                !/^\d+$/.test(key) ||
                !api.DB.some(item => String(item.ix) === key) ||
                (value !== true && value !== 1)
              ) {
                throw new Error('Invalid inventory entry.');
              }

              validInventory[key] = true;
            }

            api.syncInventory(validInventory);

          } catch (error) {
            console.warn(
              'Could not synchronize inventory from another tab. The current inventory was preserved.',
              error
            );
          }
        }
      );
      
      window.addEventListener(
        'storage',
        event => {
          const expectedKey =
            `erc-character-${api.PR.cur}-optimizer-profile-v1`;

          if (event.key !== expectedKey) {
            return;
          }

          try {
            if (event.newValue === null) {
              throw new Error('Character profile was removed.');
            }

            const nextProfile = JSON.parse(event.newValue);

            if (
              !nextProfile ||
              typeof nextProfile !== 'object' ||
              Array.isArray(nextProfile)
            ) {
              throw new Error('Invalid character profile.');
            }

            api.syncProfile(nextProfile);

          } catch (error) {
            console.warn(
              'Could not synchronize character profile from another tab. Current data was preserved.',
              error
            );
          }
        }
      );
      window.dispatchEvent(
        new CustomEvent('erc:optimizer-inventory', {
          detail: {
            characterIndex: api.PR.cur,
            inventory: api.getInventory()
          }
        })
      );

      setStatus(
        'Equipment Optimizer loaded and connected to the active character.'
      );

      return instance;
    })();

    try {
      return await loading;
    } catch (error) {
      setStatus(
        error.message || 'Could not initialize the Equipment Optimizer.',
        true
      );

      throw error;
    } finally {
      loading = null;
      loadingCharacterIndex = null;
    }
  }

  window.loadNativeOptimizer = loadNativeOptimizer;

})();
