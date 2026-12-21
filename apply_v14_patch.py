#!/usr/bin/env python3
"""Apply the Elden Ring Companion v1.4 source patch to an existing v1.3 checkout.

Run from the repository root:
    python apply_v14_patch.py
The script creates index.html.v13-backup before changing anything and refuses
unknown source layouts instead of silently producing a broken file.
"""
from pathlib import Path
import re
import sys

ROOT = Path.cwd()
INDEX = ROOT / "index.html"
if not INDEX.is_file():
    sys.exit("ERROR: index.html was not found. Run this script from the repository root.")

source = INDEX.read_text(encoding="utf-8")
if "Elden Ring Companion v1.3" not in source or "COMMUNITY_MAP_DATA_URL" not in source:
    sys.exit("ERROR: this patch expects the published Elden Ring Companion v1.3 index.html. No files were changed.")

original = source

def replace_once(old: str, new: str, label: str):
    global source
    count = source.count(old)
    if count != 1:
        sys.exit(f"ERROR: expected exactly one match for {label}; found {count}. No files were changed.")
    source = source.replace(old, new, 1)

# App identity/version only; the existing user-facing interface remains English.
replace_once("<title>Elden Ring Companion v1.3</title>", "<title>Elden Ring Companion v1.4</title>", "HTML title")
replace_once(
    '<div class="edition">BASE GAME + SHADOW OF THE ERDTREE · V1.3</div>',
    '<div class="edition">BASE GAME + SHADOW OF THE ERDTREE · V1.4</div>',
    "header version label",
)

# Save NPC/boss map points locally after the first successful online data load.
replace_once(
    "function loadPoiData(data){poiData=buildPoiData(data);const n=",
    "function loadPoiData(data){poiData=buildPoiData(data);writeStore('btll-poi-dataset-v1',poiData);const n=",
    "POI dataset persistence",
)

# Restore previously cached POIs when the community map source cannot be reached.
old_catch = "catch(err){$('communityDataStatus').textContent='Map data could not be refreshed. Previously saved locations remain available.';console.error(err)}"
new_catch = """catch(err){
 const savedPoi=readStore('btll-poi-dataset-v1',[]);
 if(Array.isArray(savedPoi)&&savedPoi.length){poiData=savedPoi;$('poiStatus').textContent=`${savedPoi.length} saved NPC/boss locations restored`;}
 $('communityDataStatus').textContent=locations.length?'Offline fallback active. Previously saved collectible locations remain available.':'Map data is unavailable until the first successful online load.';
 renderLayers();renderMap();renderCollectibles();updateSummary();renderProgressDashboard();console.warn('Community map source unavailable; local data fallback used.',err)
}"""
replace_once(old_catch, new_catch, "offline map data fallback")

# Persist questline data and restore it on offline startup.
pattern = re.compile(r"async function loadQuestlines\(\)\{.*?\nfunction dbKind\(x\)", re.S)
match = pattern.search(source)
if not match:
    sys.exit("ERROR: could not locate loadQuestlines(); no files were changed.")
new_quest_loader = """async function loadQuestlines(){
 try{
  const r=await fetch(QUESTLINES_URL);if(!r.ok)throw Error('HTTP '+r.status);
  const data=await r.json();if(!Array.isArray(data))throw Error('Unexpected questline format');
  questlines=data.filter(q=>q&&q.id&&q.name&&Array.isArray(q.steps));
  writeStore('btll-quest-dataset-v1',questlines);
  $('questStatus').textContent=questlines.length+' questlines loaded';$('questStatus').style.color='var(--green)';
 }catch(e){
  const saved=readStore('btll-quest-dataset-v1',[]);
  if(Array.isArray(saved)&&saved.length){questlines=saved;$('questStatus').textContent=questlines.length+' questlines · saved offline copy';$('questStatus').style.color='var(--green)';}
  else{$('questStatus').textContent='Quest data unavailable';$('questList').innerHTML='<div class=\"empty\">Connect once to load and save questline data for offline use.</div>';console.warn('Questline source unavailable and no local copy exists.',e);return;}
 }
 if(!selectedQuestId&&questlines.length)selectedQuestId=questlines[0].id;
 renderQuestlines();updateQuestSummary();renderProgressDashboard();
}
function dbKind(x)"""
source = source[:match.start()] + new_quest_loader + source[match.end():]

# Include equipment inventory in the all-progress export and restore it on import.
replace_once(
    "if(parsed&&parsed.poiProgress&&typeof parsed.poiProgress==='object'){poiProgress={...poiProgress,...parsed.poiProgress};writeStore('btll-poi-progress-v1',poiProgress)}if(parsed&&Array.isArray(parsed.buildProfiles))",
    "if(parsed&&parsed.poiProgress&&typeof parsed.poiProgress==='object'){poiProgress={...poiProgress,...parsed.poiProgress};writeStore('btll-poi-progress-v1',poiProgress)}if(parsed&&parsed.inventory&&typeof parsed.inventory==='object'){inventory={...inventory,...parsed.inventory};writeStore(STORAGE.inventory,inventory)}if(parsed&&Array.isArray(parsed.buildProfiles))",
    "inventory import",
)
replace_once(
    "const payload={schemaVersion:2,coordinateSystem:'ERDB-MASTER-10496',exportedAt:new Date().toISOString(),locationProgress,questProgress,poiProgress,buildProfiles,locations};",
    "const payload={schemaVersion:3,coordinateSystem:'ERDB-MASTER-10496',exportedAt:new Date().toISOString(),inventory,locationProgress,questProgress,poiProgress,buildProfiles,locations};",
    "complete progress export",
)

# Preserve existing storage keys; add only local dataset cache keys documented in the changelog.
if "btll-inventory-v1" not in source or "btll-builds-v1" not in source:
    sys.exit("ERROR: expected legacy progress keys were not found. No files were changed.")

backup = INDEX.with_name("index.html.v13-backup")
if backup.exists():
    sys.exit("ERROR: index.html.v13-backup already exists. Move it elsewhere before retrying.")
backup.write_text(original, encoding="utf-8")
INDEX.write_text(source, encoding="utf-8")
print("Elden Ring Companion v1.4 patch applied.")
print("Backup created: index.html.v13-backup")
print("Next: replace service-worker.js with the v1.4 file from this update package, then commit/push the changes.")
