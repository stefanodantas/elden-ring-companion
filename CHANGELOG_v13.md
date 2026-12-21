# v1.3 changes

- Renamed the application to **Elden Ring Companion** across the app title, Android installation manifest, and branding.
- Clarified that the app covers the Lands Between, Underground, and Land of Shadow (Shadow of the Erdtree).
- Updated service-worker cache namespace to `erc-v13` to ensure clients download the renamed release.
- Retrieved and inspected the real optimizer source. Confirmed its `erao4` profile structure and item-ID convention used by the Build Planner bridge.
- Added step-by-step GitHub Pages publishing instructions to README.

## Validation
- JavaScript syntax checks pass.
- Optimizer schema checked against source fetched from `stefanodantas/er-optimizer`.
- Full browser integration, optimizer calculation equivalence, Android installation, and offline tests remain pending.
