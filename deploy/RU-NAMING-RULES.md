# GLD naming and register rules (draft for discussion)

Status: draft, 14 Dec 2026. Items marked **DECIDE** need agreement with HQ and the RUs before go-live.

## 1. Who owns what

| Item | Owner | GasGuard team role |
|---|---|---|
| Device names, area names, location descriptions | The RU | Checks format only; never invents final names |
| Node ID (nodeIdHex) | Set when the device is flashed; recorded by the RU at installation | Checks range and uniqueness |
| Coordinates | RU survey / walkdown | Checks they fall inside the RU boundary |
| RU accounts (operators) | RU admin | Creates the first RU admin only |
| HQ accounts (see all RUs) | HQ | Creates them |

1. Each RU names one **register PIC**. Only that PIC submits or approves the RU's register.
2. Names in the `devices.ruX.example.json` files are **placeholders** (`RU2 GLD-01`, area `TBD`). They must be replaced with RU names before go-live.
3. After go-live, adding, moving or renaming a device follows the RU's own MoC process (as RU4 did with MoC 15769). Each change is recorded in the register file and in the app.

## 2. Identity vs name

4. The **node ID is the identity**: the `macAddress` equals the PertaminaGLD `nodeIdHex` (GW `0x0001-0x000F`, CH `0x0010-0x0FFF`, GLD `0x1001-0xFEFF`).
5. A node ID is never reused within an RU, even after the device is removed. Two RUs may use the same node ID.
6. The **name is a label**. It can change, and history stays with the device.
7. **DECIDE:** when faulty hardware is swapped at the same spot, should it keep the name? The app currently starts a new history for a new node ID.

## 3. Device names

8. If the RU already has an instrument tag for the detector, the name is that tag, e.g. `GD-21-001`.
9. If there is no tag, the default pattern is `<TYPE>-<NN>`, with zero-padded numbers per RU: `GW-01`, `CH-01`, `GLD-01`.
10. **DECIDE:** should the RU code be part of the name (`RU6 GLD-01`)? On the HQ dashboard and in exports, alarms from all RUs are mixed. The app already stores the RU separately, so the prefix is only for people reading HQ screens and reports.
11. Names are unique within an RU, ignoring case.
12. Allowed characters: letters, digits, space, `-`, `/`, `.`, `(`, `)`. No commas, quotes or semicolons, because they break CSV and Excel exports. No emoji.
13. Maximum 32 characters, so the name fits the map pin label, the alarm banner and the report table. **DECIDE** the limit after checking the longest real tag.
14. Language: whatever the RU uses on site, Indonesian or English. Use one language consistently within an RU.
15. The name printed on the physical label on the enclosure must match the app name exactly, together with the node ID.

## 4. Areas (plant units)

16. Each RU sends one fixed **area list** using its official unit names from the plant layout or P&ID, e.g. `SRU`, `WHB`, `CDU-II`, `Tank Farm 3`.
17. Every device uses an area from that list, spelled exactly the same. The app groups by exact text, so `SRU`, `S.R.U.` and `Sulfur Recovery Unit` would appear as three areas.
18. **DECIDE:** should the area list be enforced as a dropdown in the app? Today area is free text, trimmed only.

## 5. Locations

19. Coordinates are WGS84 decimal degrees from a survey or a phone GPS at the device, with at least 5 decimals (about 1 m).
20. Each device has a short written landmark, e.g. `under WHB structure, north leg` or `carport roof edge, near office`, so the field team can find it without the map.
21. **DECIDE:** the app has no landmark field yet. Either add one, or put the landmark in the area/name.

## 6. Accounts

22. Each RU has its own accounts. An RU account sees only its own RU's devices, alarms, reports and users, on both the RU app and the HQ app.
23. Only HQ accounts (RU = `ALL`) see every RU, and only on the HQ frontend. An RU site server is locked to its own RU (`RU_ID`), even for an HQ login.
24. Accounts are personal (name + Pertamina email). Shared logins are only for the control-room screen. **DECIDE:** is a shared control-room login allowed?
25. Passwords are handed over in person or through Pertamina's own channel. They are never sent in chat or email, and never stored in Git.
26. When someone leaves the RU, the RU admin removes their account the same day.

## 7. Register hand-in

27. The RU fills the register template, one row per device, with these columns:
    - node ID
    - type
    - name
    - area
    - parent (CH or GW node ID)
    - lat / lng
    - landmark
    - power source (5 VDC / solar)
28. The GasGuard team converts the template to `deploy/ruX/devices.ruX.json` and loads it with the seed script. The filled file is gitignored and never committed.
29. Before go-live, a walkdown confirms for each device:
    - the physical label matches the register
    - the node ID matches the one flashed
    - the pin is at the right spot on the map
    - the device's parent link matches the mesh

## 8. What the app checks today vs later

| Rule | Today | After the rules are agreed |
|---|---|---|
| RU isolation (22, 23) | Enforced on the backend | - |
| Node ID unique per RU (5) | Enforced (DB unique key) | - |
| Name unique per RU (11) | Not checked | Reject duplicates |
| Allowed characters and length (12, 13) | Not checked | Validate on create and rename |
| Area from fixed list (17, 18) | Free text, trimmed | Dropdown from the RU area list |
| Landmark (20) | No field | Add field |
| Coordinates inside the RU boundary (19) | Not checked | Warn when outside |
