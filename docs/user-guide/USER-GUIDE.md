# GasGuard GLD — User Guide

**For:** control-room operators, supervisors and administrators at the Refinery Units (RU2–RU7) and at HQ.
**You do not need any technical background to use this guide.**

> The screenshots in this guide use demo data, such as "Demo Area" and names like "RU7 GLD-01". Your screen shows your own refinery's devices and names.

---

## Contents

1. [What GasGuard GLD does](#1-what-gasguard-gld-does)
2. [Which dashboard do I use?](#2-which-dashboard-do-i-use)
3. [Signing in and out](#3-signing-in-and-out)
4. [The screen at a glance](#4-the-screen-at-a-glance)
5. [Colours, risk levels and gas types](#5-colours-risk-levels-and-gas-types)
6. [**What to do when an alarm appears**](#6-what-to-do-when-an-alarm-appears) ← read this first
7. [Overview](#7-overview)
8. [Map View](#8-map-view)
9. [Looking back in time (time slider)](#9-looking-back-in-time-time-slider)
10. [Devices](#10-devices)
11. [Unit Layout](#11-unit-layout)
12. [Alerts](#12-alerts)
13. [Events (the logbook) and exporting reports](#13-events-the-logbook-and-exporting-reports)
14. [Analytics](#14-analytics)
15. [Settings (administrators only)](#15-settings-administrators-only)
16. [Light and dark theme](#16-light-and-dark-theme)
17. [The HQ dashboard](#17-the-hq-dashboard)
18. [Who can do what (roles)](#18-who-can-do-what-roles)
19. [Problems and solutions](#19-problems-and-solutions)
20. [Words used in this guide](#20-words-used-in-this-guide)

---

## 1. What GasGuard GLD does

GasGuard GLD watches for gas leaks across your refinery, 24 hours a day.

Small battery-powered **gas sensors (GLD)** are placed around the plant. Every few minutes each sensor "sniffs" the air and an on-board AI decides what it smells: **clean air**, **LPG** or **hydrogen (H2)**, and how sure it is.

The sensors pass their readings along a wireless chain:

```
 Gas sensor (GLD)  →  Cluster Head (CH)  →  Gateway (GW)  →  Server PC  →  This dashboard
   sniffs the air       collects from          connects the       stores and
                        nearby sensors         field to the PC    checks the data
```

When a sensor is confident it smells gas, the dashboard raises an **alarm**, shows **where** it is on the map, and records it in the **logbook**.

> ⚠️ **Safety note.** GasGuard is a monitoring aid. It does **not** replace your refinery's emergency procedures, permits or portable gas detectors. When an alarm appears, always follow your site's emergency response procedure.

---

## 2. Which dashboard do I use?

There are two dashboards. They look the same but show different things.

| | **RU dashboard** | **HQ dashboard** |
|---|---|---|
| Where it runs | On the server PC inside each refinery | At Pertamina HQ |
| What it shows | Only **this** refinery | **All six** refineries (RU2–RU7) |
| Works without internet / VPN? | **Yes**: alarms keep working even if the link to HQ is down | No, it needs the link to each refinery |
| Who uses it | Control-room operators at the RU | HQ supervisors and management |
| Address | Given by your IT/OT team, e.g. `http://<server-pc>:3002` | Given by HQ IT |

**Each person has their own account.**
- **RU accounts** only ever see their own refinery, on either dashboard.
- **HQ accounts** see all refineries on the HQ dashboard. On an RU server they still see only that RU.

---

## 3. Signing in and out

![Sign-in screen](img/01-login.png)

1. Open the dashboard address in **Google Chrome** or **Microsoft Edge**.
2. Type your **email address** and **password**.
3. Click **ACCESS CONTROL PANEL**.

The dashboard opens on your refinery, and the map zooms straight to your site.

**To sign out**, click **Sign Out** at the bottom-left of the screen. Always sign out on shared computers.

### If sign-in fails

![Account from another refinery](img/15-wrong-site.png)

| Message | What it means | What to do |
|---|---|---|
| *Invalid email or password* | The email or password is wrong. Passwords are case-sensitive: `A` is not `a`. | Type it again carefully. Make sure there are no spaces before or after it. |
| *This account belongs to RU4, not this dashboard* | You are using another refinery's account on this refinery's dashboard. | Use the dashboard for your own refinery, or ask your administrator for an account here. |
| *This account belongs to another refinery unit* | Same as above, reported by the server. | Same as above. |
| *Too many login attempts. Try again in 15 minutes.* | Several wrong passwords in a row. The account is paused to stop password guessing. | Wait 15 minutes, then try again. If you have forgotten your password, ask your administrator. |
| *Connecting to the GLD server…* stays on screen | The dashboard cannot reach the server PC. | Check the network cable / Wi-Fi, then call your IT/OT contact (see [section 19](#19-problems-and-solutions)). |

> 🔒 Never share your password or write it on the monitor. Passwords are never sent by chat or e-mail.

---

## 4. The screen at a glance

![Overview screen](img/02-overview.png)

| Area | What it is |
|---|---|
| **Left menu** | Switch between pages: Map View, Overview, Devices, Unit Layout, Alerts, Events, Analytics, Settings. The red number next to **Alerts** is the number of active alarms. |
| **Search box** (top of left menu) | Type part of a device name, e.g. `GLD-03`, to filter the device lists. |
| **Site label** (`Site: RU7`) | Which refinery you are looking at. |
| **Alarm banner** (red box) | Appears only when there is an active alarm. See [section 6](#6-what-to-do-when-an-alarm-appears). |
| **Updated … / ⟳** (top-right) | When the data was last refreshed. The screen refreshes itself automatically; click ⟳ to refresh now. |
| **Light / Dark** | Switch the colour theme. See [section 16](#16-light-and-dark-theme). |
| **Export** | Opens the Events logbook, where you can download reports. |
| **Clock** (top-right) | Current time in WIB. |
| **Your name** (bottom-left) | The account you are signed in with. |
| **Status line** (bottom of every page) | **System live** with a green dot when live data is flowing. One dot each for **MQTT** and **Node-RED**: green = connected, red = not connected, grey = not configured. The GasGuard version is on the right. |

---

## 5. Colours, risk levels and gas types

The dashboard uses colour **only when something needs your attention**. Blue and grey mean normal.

### Risk levels

Each reading has a **confidence**: how sure the AI is that it smells gas (0–100%).

| Level | Colour | When | What it means |
|---|---|---|---|
| **0: Normal** | Blue / grey | Clean air, or gas confidence below 70% | Nothing to do. |
| **1: Warning** (MIDDLE) | **Amber** | Gas confidence **70% or more** | Possible gas. Watch closely and be ready to check the area. |
| **2: Alarm** (HIGH) | **Red** | Gas confidence **80% or more** | Likely gas leak. Follow the alarm procedure in [section 6](#6-what-to-do-when-an-alarm-appears). |

*The 70% and 80% limits are the defaults. Administrators can change them in [Settings](#15-settings-administrators-only).*

### Gas types the sensor reports

| Shown as | Meaning |
|---|---|
| **Clean Air** | No gas detected. |
| **LPG** | Liquefied petroleum gas (propane/butane mixture). |
| **H2** | Hydrogen. |

### Device status

| Status | Meaning |
|---|---|
| **ONLINE** | The device is sending data normally. |
| **OFFLINE** | No data from the device recently. It may be out of battery, out of range, or switched off. |

When a device counts as offline:

| Device | Offline after |
|---|---|
| **Sensor (GLD)** | 15 minutes without a message |
| **Cluster head** | 16 minutes without being heard by Node-RED, or when Node-RED no longer lists it |
| **Gateway** | 30 seconds without a status report |

A cluster head that is heard but whose two-way route is not yet confirmed (Unit Layout shows **DISCOVERY**) stays **ONLINE** with lower health (60%). The **Events** log shows when each device was last heard when it goes offline.

### Health, battery and signal

| Item | Meaning | Good | Needs attention |
|---|---|---|---|
| **Health** | Overall condition of the device (0–100%) | 70% or more | Below 40% |
| **Battery** | Battery charge | 60% or more | Below 30% |
| **Signal** (dBm) | Radio signal strength. Closer to 0 is stronger, e.g. −60 is better than −90. | Above −80 dBm | Below −90 dBm |

---

## 6. What to do when an alarm appears

When a sensor raises an alarm, a **red banner** appears at the top of every page and the **Alerts** count in the left menu goes up.

![Alarm banner](img/03-alarm-banner.png)

The banner tells you:
- **Which sensor**, e.g. *RU7 GLD-01*, and its ID, e.g. *RU7-0x1001*.
- **When**, e.g. *12 h ago*.
- **What gas and how sure**, e.g. *LPG, confidence 0.91* (91%).
- **Where**: the area name and GPS coordinates, and which Cluster Head it reported through.
- A small sketch showing the sensor (red square) among its neighbours.

### Step by step

1. **Follow your refinery's emergency procedure first.** Inform the shift supervisor and field team as your procedure requires.
2. Click **Show on map**. The map zooms to the sensor and opens its details on the left.

   ![The alarm on the map](img/05-map-alarm.png)

   - The red label above the sensor shows the gas and confidence.
   - The **blue line** shows the sensor's path back to the gateway.
   - The panel on the left shows the confidence bar, battery, signal and exact location.
3. Send the field team to the location shown. Use the **area name** and the map.
4. Click **Acknowledge** in the banner. This records that **you** have seen the alarm, and the time. It does **not** close the alarm.
5. When the field team confirms the situation is safe, go to **Alerts** and click **Resolve** ([section 12](#12-alerts)). For the official record, acknowledge the event with a note in **Events** ([section 13](#13-events-the-logbook-and-exporting-reports)).

> 💡 If the alarm happened hours ago, **Show on map** automatically moves the map's time slider to the moment of the alarm, so you see the readings as they were then. Click **● LIVE** to return to the present. See [section 9](#9-looking-back-in-time-time-slider).

---

## 7. Overview

The **Overview** page is a summary of your refinery on one page.

![Overview, full page](img/02b-overview-full.png)

| Card | What it shows |
|---|---|
| **Total Devices** | How many devices are installed, and how many are **Online** and **Offline**. |
| **AVG Health** | Average health of all devices. |
| **Compliance Rate** | The share of devices that are online. Aim for 100%. |
| **Active Alerts** | Alarms that have not been resolved. |
| **Avg Battery** | Average battery charge of all devices. |
| **Sensor Status** | One row per gas sensor: area, status, what the AI detects now, confidence and risk level (0, 1 or 2). **Click a row** to show that sensor on the map. |
| **Alarm Timeline (latest)** | The most recent warnings and alarms, with their status (ACTIVE / RESOLVED). Click **All alarms →** to open the Alerts page. |

Further down the page you'll find:
- **Gas / Environment Trend**: a colour grid of the last 24 hours, one row per sensor.
- **Refinery Unit Health** and **Health by Device Type**.

---

## 8. Map View

The map shows where every device is and how they are connected.

![Map View](img/04-map.png)

### Markers

| Marker | Device |
|---|---|
| **Large rounded square, Wi-Fi icon** | **Gateway (GW)**: links the field devices to the server PC. |
| **Diamond, network icon** | **Cluster Head (CH)**: collects readings from nearby sensors. |
| **Small circle, signal icon** | **Gas sensor (GLD)** |

- **Blue border**: normal.
- **Filled amber**: warning. **Filled red, pulsing**: alarm.
- A **small amber dot** on a marker's corner means the device's health is fair (below 70%). A **red dot** means poor (below 40%). No dot means healthy.
- When you zoom out, nearby devices group into a **site card** showing the site name, number of devices and a small status bar (red = alarms, amber = warnings, blue = normal). **Click the card** to zoom in.

### Lines

| Line | Meaning |
|---|---|
| Thin **grey** | Radio link working normally. |
| **Amber** | Weak link. |
| **Red dashed** | Poor link. The device may soon lose contact. |
| Thick **blue** | The path from the device you selected back to the gateway. |

### Buttons on the right of the map

| Button | What it does |
|---|---|
| **TREND** | Show or hide the gas trend grid on the right. Click a sensor name in the grid to find it on the map. |
| **MAP / SATELLITE** | Switch between a street map and satellite photos. Satellite needs internet. |
| **TOPO** | Show or hide the link lines. |
| **3D / 2D** | Tilt the map, or view it flat from above. |
| **Compass** | Turn the map so north is up again. |

### Using the map

- **Zoom:** mouse wheel, or pinch on a touch screen.
- **Move:** click and drag.
- **Device details:** click any marker. A panel opens on the left with battery, signal, health, its parent device and exact coordinates. Close it with **✕**.
- **Administrators only:** you can drag a marker to correct its position. Only do this after the field team has confirmed the real location.

Scroll below the map to see the **Network Topology Map**: the same devices drawn as a simple diagram instead of on the map.

---

## 9. Looking back in time (time slider)

Under the map there is a **time slider**. It lets you replay what every sensor was showing at any moment in the **last 30 days**.

![Time slider](img/06-time-slider.png)

- **Drag the slider** to a time. The markers change to show the readings at that moment, and the date and time are shown on the right.
- The small **red and amber marks** above the slider are past **alarms** and **warnings**. Click one to jump straight to it.
- Click **● LIVE** to return to live readings.

> Use this to answer questions like *"What was happening at 02:00 last night?"* or *"Did this sensor warn before the alarm?"*

---

## 10. Devices

A table of every device at your refinery.

![Devices](img/07-devices.png)

- **Columns:** device name, type, site, area, status, health, battery, signal and last gas reading.
- **Sort:** click a column heading.
- **Search:** use the search box at the top of the left menu.
- **Device details:** click a row.

### Claiming a new device (administrators only)

When a new sensor, cluster head or gateway is switched on, it starts sending data, but GasGuard does not store that data until the device is registered. Such devices appear at the top of the Devices page in a box called **New devices found**, with their node ID (for example `0x1001`), type and when they were last heard.

![New devices found](img/07c-new-devices.png)

1. Click **Claim** next to the device.
2. The **Claim** form opens with the node ID and type already filled in. Change the **Name** to the name agreed by your refinery (see *RU naming rules*), and fill in **Area / Unit** and **Latitude / Longitude**.

   ![Claim a device](img/07d-claim.png)

3. Click **Register Device**. The device leaves the *New devices found* box, joins the device list, and its next readings appear on the map.

If a device you expect is not in the box, check that it is switched on and connected, and wait a few minutes.

### Adding, editing or removing a device by hand (administrators only)

![Register a device](img/07b-register.png)

1. Click **+ Register**.
2. Fill in:
   - **Node ID**: the device's ID as shown in Node-RED or on its label, e.g. `0x1005`. The dashboard matches incoming data to this ID, so it must be exact.
   - **Name**: use the name agreed by your refinery (see *RU naming rules*).
   - **Device Type**: Sensor (GLD), Cluster head (CH) or Gateway (GW).
   - **RU Site**.
   - **Area / Unit**.
   - **Latitude / Longitude**.
3. Click **Register Device**.

- To change a device, click **Edit** on its row.
- To remove it, click **Delete**. Deleting removes the device's history from the dashboard, so only do it when the device is permanently removed.

> New devices are normally added by the GasGuard team from your refinery's device register during installation. Only add devices by hand if your administrator tells you to.

---

## 11. Unit Layout

**Unit Layout** shows how the wireless network is built at your refinery.

![Unit Layout](img/08-unit-layout.png)

- **Unit Topology** lists the gas sensors grouped under the **Cluster Head** they report to. Each sensor card shows:
  - its ID, area and status (ONLINE / OFFLINE)
  - **Safe** or the gas detected, with the confidence
  - battery and signal bars
- Below the list is a **diagram** of the network: gateway at the top, Cluster Heads under it, sensors beside them. Click a device to select it.
- On refinery servers connected to the live radio network, a **LoRa Mesh — Node-RED** panel also appears at the top. It shows the gateway and each Cluster Head:
  - **Status:** whether it is connected.
  - **Route:** whether it has a working path to the gateway.
  - **Battery.**
  - **Last seen:** when it last reported.
  - **Request data:** asks a Cluster Head to send its stored readings now. Useful after a communication gap.

| Message | Meaning |
|---|---|
| *Gateway not connected. Data requests are disabled.* | The gateway is offline. Check its power and network cable. |
| *Route is stale (no HELLO for over 16 min)* | The CH has not checked in for a while. It may be out of battery or blocked. |
| *Node-RED not responding / timed out* | The data-collection program on the server PC is not answering. Call IT/OT. |

---

## 12. Alerts

The **Alerts** page (the alarm console) lists every warning and alarm, newest first.

![Alerts](img/09-alerts.png)

Each alert has a **status**:

| Status | Meaning | Button |
|---|---|---|
| **ACTIVE** | New. Nobody has responded yet. | **Acknowledge**: "I have seen this and someone is responding." (**Resolve** is also available if it is already safe.) |
| **ACKNOWLEDGED** | Someone is handling it. | **Resolve**: "The situation is safe and closed." |
| **RESOLVED** | Closed. | — |

**Map** shows the alert's location on the map.

> Only resolve an alarm when the field team has confirmed it is safe.

---

## 13. Events (the logbook) and exporting reports

**Events** is the system's **logbook**. Everything important is recorded here with the time:
- alarms and warnings
- devices going offline or coming back online
- sign-ins and sign-outs
- acknowledgements

![Events](img/10-events.png)

- **Filter by type** with the buttons at the top: GLD Alarm, Threshold Breach, Device Offline, Login, and so on.
- **Filter by acknowledgement:** All, Unacknowledged or Acknowledged.
- **Search events…** finds words in the messages.

### Acknowledging an event with a note

For the audit trail, important events should be acknowledged **with a note**.

![Acknowledge Event](img/11-event-ack.png)

1. Click **Acknowledge** on the event.
2. Write what was done, e.g. *"Field team checked GLD-01 at 14:10, small flange leak at pump P-101, isolated and repaired, area clear."*
3. Click **Confirm Acknowledgement**.

The logbook records your name, the time and your note. It cannot be changed afterwards.

### Exporting a report

At the top of the Events page:
- **CSV** opens in Excel.
- **PDF** is ready to print or attach to a report.

The export contains the events that match your current filters.

---

## 14. Analytics

**Analytics** shows trends over time, useful for weekly or monthly reports.

![Analytics](img/12-analytics.png)

| Chart | Question it answers |
|---|---|
| **Gas Detection Trend** | How many detections were there each hour/day? |
| **Gas Detection Heatmap** | At what times of day do detections happen most? |
| **Gas Detection Events** | Which detections happened, and how serious were they? |
| **Top Risky Sensors** | Which sensors detect gas most often? These areas may need inspection. |
| **Fleet Health** | How many devices are online/offline, and how healthy are they? |
| **Avg Confidence per RU / Breach Count per RU** | How do refineries compare? (HQ dashboard) |

---

## 15. Settings (administrators only)

![Settings](img/13-settings.png)

### System Configuration

| Setting | What it does | Default |
|---|---|---|
| **MIDDLE Risk Threshold** | Gas confidence at which a **warning** is raised. | 0.70 (70%) |
| **HIGH Risk Threshold** | Gas confidence at which an **alarm** is raised. | 0.80 (80%) |
| **Data Refresh Rate** | How often the screen updates: every 5 s (real-time), 10 s (balanced), 30 s (power save) or 1 min (low data). | 10 seconds |

Click **Save Configuration** to apply your changes.

> ⚠️ Changing the thresholds changes **when alarms are raised**. Only change them with approval through your refinery's change process (MoC).

### System Status

Shows the GasGuard version and the two live-data links:

| Link | What it carries | If it says *Not connected* |
|---|---|---|
| **MQTT broker** | Live gas readings, alarms and device status | No new readings arrive. Call IT/OT: the broker address, login or network may be wrong. |
| **Node-RED** | Gateway and cluster-head topology | Unit Layout and the gateway/cluster-head status stop updating. Check that Node-RED runs on the server PC. |

*Last message* / *Last update* shows how long ago data last arrived. On the server PC, **C:\GasGuard\Check-Connections.cmd** runs the same test, and **Change-Settings.cmd** changes the addresses.

### User Management

1. Click **+ Add User**.
2. Enter the person's **full name**, **e-mail** and a **temporary password** (8 or more characters).
3. Choose their role:
   - **OPERATOR**: day-to-day monitoring.
   - **ADMIN**: can also change devices, settings and users.
4. Give the person their password **in person**. Ask them to keep it private.

Remove accounts of people who leave **on the same day**.

---

## 16. Light and dark theme

Click **Light** (top-right, or bottom-left) to switch to a light theme for bright rooms. Click **Dark** to switch back. Dark is easier on the eyes in a control room at night. The setting is remembered on that computer.

![Light theme](img/14-light-theme.png)

---

## 17. The HQ dashboard

The HQ dashboard works exactly like the RU dashboard, but shows **all six refineries**.

![HQ overview](img/16-hq-overview.png)

- The **site buttons** at the top (**ALL**, **RU2** … **RU7**) switch between refineries. **ALL** shows everything together.
- On the map, each refinery appears as a **site card** with its number of devices and alarms. Click a card to zoom into that refinery.

![HQ map of all refineries](img/17-hq-map.png)

> The HQ dashboard depends on the network link to each refinery. If a refinery's link is down, HQ may show old data for it, but **the refinery's own dashboard keeps working**.

---

## 18. Who can do what (roles)

| Action | Operator | Admin |
|---|:---:|:---:|
| See map, overview, devices, alerts, events, analytics | ✅ | ✅ |
| Acknowledge and resolve alarms | ✅ | ✅ |
| Acknowledge events with a note, export reports | ✅ | ✅ |
| Request data from a Cluster Head | ✅ | ✅ |
| Register, edit, move or delete devices | — | ✅ |
| Change alarm thresholds and refresh interval | — | ✅ |
| Add, change or remove user accounts | — | ✅ |
| Remove a Cluster Head from the mesh | — | ✅ |

**RU accounts** (Operator or Admin) only see and change their own refinery. **HQ accounts** can see all refineries on the HQ dashboard.

---

## 19. Problems and solutions

| Problem | Try this |
|---|---|
| The screen says *Connecting to the GLD server…* or shows no data | Check the computer's network connection. Then check that the server PC is switched on. If it still fails, call IT/OT. |
| The status line at the bottom is amber or a dot is red | A live-data link is down. Open **Settings → System Status** to see which one, and call IT/OT. |
| *This server has no refinery unit set* | The server PC is not configured yet. Call the GasGuard team / IT. |
| The map is blank or grey | Wait a few seconds, then press **F5** to reload. Satellite view needs internet; switch back to **MAP**. |
| A device shows **OFFLINE** | It may have a flat battery, have lost signal, or be switched off. Check **Unit Layout** and inform maintenance. |
| Many devices offline at once | Likely the **gateway** or the server PC's data link. Check **Unit Layout** → gateway status, and call IT/OT. |
| I can't see Settings or the + Register button | Your account is an **Operator**. Ask an administrator. |
| I forgot my password | Ask your refinery's administrator to set a new one. |
| *Too many login attempts* | Wait 15 minutes. |
| Times look wrong | Times are shown in **WIB**. Check the computer's clock and time zone. |

**Who to call:** write your refinery's contacts here.

| Role | Name | Phone / extension |
|---|---|---|
| Refinery GasGuard administrator | | |
| IT / OT support | | |
| GasGuard team | | |

---

## 20. Words used in this guide

| Word | Meaning |
|---|---|
| **GLD** | Gas Leak Detector: the gas sensor. |
| **CH (Cluster Head)** | A relay that collects readings from nearby sensors and passes them on. |
| **GW (Gateway)** | The box that connects the wireless field network to the server PC. |
| **Mesh / LoRa** | The long-range, low-power radio network the devices use to talk to each other. |
| **Node ID** | The device's unique number, e.g. `0x1001`. It never changes. |
| **Confidence** | How sure the AI is about what it smells (0–100%). |
| **Threshold** | The confidence level that triggers a warning (70%) or alarm (80%). |
| **Acknowledge** | Confirm that you have seen an alarm or event. |
| **Resolve** | Close an alarm once the area is safe. |
| **RU** | Refinery Unit: RU2 Dumai, RU3 Plaju, RU4 Cilacap, RU5 Balikpapan, RU6 Balongan, RU7 Kasim. |
| **HQ** | Pertamina headquarters. |
| **MoC** | Management of Change: your refinery's approval process for changes. |
| **WIB** | Western Indonesia Time (UTC+7). |
