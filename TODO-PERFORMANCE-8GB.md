# Performance tasks — RU site PC server (4 core / 8 GB RAM / SSD 256 GB)

Target from GLD Report V2 (`scripts/build_dashboard_rapat_22okt.py`, `build_presentasi_balongan_13nov.js`):
one physical PC runs MQTT broker, Node-RED, MariaDB, the PertaminaGLD Python recorder, our backend
and the RU dashboard. Only the RU app runs on site; the HQ app does not.

Measured on the dev PC, 14 Dec 2026:

| Process | Dev mode (`run.bat` today) | Production mode |
|---|---|---|
| RU dashboard server (Next.js) | ~880 MB | **87 MB** |
| Backend (NestJS) | `nest start --watch` + tsc watcher | 280 MB (`node dist/main.js`) |
| Browser tab, Map View idle | — | ~6 s CPU per 30 s (≈20 % of one core) |
| Browser tab, Overview idle | — | 0.2 s CPU per 30 s |

## P0 — breaks or exhausts the site PC

- [x] **Map goes white after a few seconds.** `isWebGLSupported()` in `DeviceMap.tsx` opened a new
      WebGL context on every render; after ~16 Chrome kills the oldest, which is the map's.
      Fixed: checked once, test context released. Verified: 2 contexts after 45 s (was 30+).
- [ ] **Launchers run dev mode.** `run.bat` / `start.bat` use `npm run start:dev` and `next dev`
      (~1.5–2 GB together). Add a server launcher that builds once and runs
      `node dist/main.js` + `next start` (call `node node_modules/next/dist/bin/next`, not `npx`,
      to skip a 70 MB wrapper process). Auto-start at boot (Task Scheduler or NSSM service).
- [ ] **Cap Node heap** so one process can't starve MariaDB/Node-RED:
      `--max-old-space-size=384` backend, `=256` dashboard.

## P1 — slows down as data grows

- [ ] **No index on `GasReading.timestamp`.** `getDashboardStats` runs every 10 s per open browser with
      `ORDER BY timestamp DESC LIMIT 500` over the whole table; analytics and `gatewayPull` filter by
      time only. Add `@@index([timestamp])` to both Prisma schemas (+ migrations for SQLite and MySQL).
- [ ] **No data retention.** 4 GLD at one reading per ~90 s ≈ 1.4 M rows/year, growing forever. Add a
      daily job: keep raw readings N days (setting), roll older ones into hourly aggregates or delete.
      Agree N with Pertamina (audit/report needs).
- [ ] **Analytics loads every 7-day reading of every RU into memory** (`device.service.ts` ~line 46),
      then filters by RU in JS. Filter by RU in the query; aggregate in SQL (`GROUP BY` hour) instead
      of building arrays in Node.
- [ ] **Sensor timeline** (`getSensorTimeline`) pulls all 24 h raw readings per sensor every poll just
      to compute hourly averages. Aggregate in SQL.

## P2 — browser CPU on a PC without a real GPU

The dashboard will often be opened on the server PC itself (software WebGL) or on office PCs.

- [ ] **Map runs two `requestAnimationFrame` loops forever** (`DeviceMap.tsx`): zoom/bounds sync every
      frame, and the topology dash animation repainting at 20 fps even when topology lines are hidden
      (zoom < 11) or toggled off. Update zoom/bounds from `onMove`/`onMoveEnd`; run the dash animation
      only when the lines are visible, and pause both when the tab is hidden.
- [ ] **Event listeners climb on Map View** (508 → 1693 in 30 s idle). Find what re-mounts per frame
      (likely markers re-created by the bounds loop above); re-measure after that fix.
- [ ] **Default 3D pitch** on the map costs more tiles and GPU. Default to 2D on the site build; keep
      the 3D toggle.
- [ ] **Pause polling when the tab is hidden** (`document.visibilityState`) — `useDashboardData`,
      `EventsTab` (20 s), `MeshPanel`.

## Found during the audit (not performance, but blocks go-live)

- [x] Satellite map showed "Map data not yet available" past zoom 18 (Esri has no z19 imagery at any RU).
      Fixed: satellite source `maxzoom: 18`, overzoomed beyond.
- [x] RU4 example coordinates sat in the mangrove ~2 km SW of the refinery. Moved onto the refinery
      (still placeholders — replace with surveyed positions).
- [ ] The root `node_modules/.prisma/client` is a stale gateway build from Aug 2026. The apps don't use it
      (each imports its own `generated/prisma-client`), but ad-hoc scripts that `require('@prisma/client')`
      hit the gateway DB. Point scripts at `apps/backend/generated/prisma-client`.
- [ ] **Map imagery licence.** Esri World Imagery and Google tiles both need a paid/commercial licence for
      a Pertamina production system and an internet connection. Preferred: Pertamina's own orthophoto/drone
      GeoTIFF of each refinery → `gdal2tiles` → `public/tiles` (offline, no licence, sharper, current).
- [ ] `npm run tiles` bulk-downloads from tile.openstreetmap.org, which the OSM tile usage policy forbids.
      Switch to a source that allows offline packs, or render from OSM data (e.g. Protomaps/PMTiles extract).

## P3 — housekeeping

- [ ] Pre-download map tiles for each RU (`npm run tiles -- RU4`) so the site PC never depends on OSM
      online; also avoids 404 on `/tiles/manifest.json` (HQ app has no tiles script).
- [ ] MariaDB on the shared PC: confirm `innodb_buffer_pool_size` (default 128 MB is fine for this
      data volume; do not raise it past ~1 GB on 8 GB).
- [ ] Re-measure the whole site stack on a real 8 GB machine (or VM capped at 8 GB / 4 vCPU) with
      PertaminaGLD Hub + Node-RED + MariaDB + our app running, browser open on Map View, for 24 h.
      Record RAM, CPU and DB size in this file.
