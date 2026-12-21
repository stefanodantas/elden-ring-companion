# Elden Ring Companion v1.4

- Added offline persistence and fallback for NPC/boss point-of-interest data.
- Added offline persistence and fallback for questline data.
- Full progress export now includes equipment inventory; import merges inventory while preserving existing progress.
- Improved service-worker runtime caching and offline fallback behavior.
- Optional external precache failures no longer block service-worker installation.
- Preserved the existing downloaded map tile cache across the v1.4 upgrade.
- Preserved legacy companion and optimizer local-storage keys.
- Updated app version label to v1.4.

## Validation status

- Patch script: pending execution against the user's local v1.3 checkout.
- Service-worker syntax: pending automated check in this package build.
- Browser runtime, optimizer calculation exchange, Android installation, and airplane-mode end-to-end tests: pending on Android Chrome.
