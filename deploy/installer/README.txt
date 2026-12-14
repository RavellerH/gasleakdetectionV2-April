GasGuard GLD - RU site installer (Windows, offline)
====================================================

This package installs the GasGuard gas-leak dashboard on the control-room
computer of ONE refinery unit (RU2, RU3, RU4, RU5, RU6 or RU7).
No internet connection is needed during installation.

Computer requirements
---------------------
- Windows 10 or 11, 64-bit (or Windows Server 2016 or newer)
- 8 GB RAM, 2 GB free disk space
- An administrator account on the computer

Install
-------
1. Unzip this folder anywhere, for example to the Desktop.
2. Double-click  Install.cmd  and click "Yes" when Windows asks for permission.
3. Answer the questions:
   - Refinery unit: type the RU of this site, for example RU7.
   - Administrator email and password (at least 12 characters).
     Write them down and keep them somewhere safe.
   - MQTT broker address: where live sensor data comes from. The broker of
     the Pertamina GLD field stack usually listens on port 1884 on the LAN
     address of its PC, for example mqtt://192.168.0.19:1884 (not on
     127.0.0.1). You can leave it empty and set it later.
   - MQTT username and password: the broker makes its own login. It is in
     the Pertamina GLD folder, apps\runtime\operator-hub\credentials.local.json
     (administrators only). The installer shows the path if it finds it.
   - Node-RED address: usually http://127.0.0.1:1880/pertamina-gld. It is
     filled in for you when Node-RED runs on this PC.
   - Whether other control-room computers may open the dashboard.
   Install the Pertamina GLD stack (broker, Node-RED) first if you can.
4. When it says "GasGuard GLD is running", it tests the MQTT and Node-RED
   links and prints OK or FAIL for each, then opens the dashboard.
   Sign in with the administrator account you just created.

After installing
----------------
- Desktop icon "GasGuard GLD Dashboard" opens the dashboard
  (http://localhost:3002). Other computers use http://<this computer's IP>:3002
- GasGuard starts by itself every time the computer starts. Nobody needs
  to be signed in to Windows.
- The user guide is in C:\GasGuard\GasGuard-GLD-User-Guide.pdf and in the
  Start menu under "GasGuard GLD".

Add the site's devices
----------------------
1. Copy the template for your RU from C:\GasGuard\device-registers,
   for example devices.ru7.example.json -> devices.ru7.json
2. Fill in the real node IDs, names, areas and coordinates
   (see RU-NAMING-RULES in the project documentation).
3. Open a Command Prompt as administrator and run:
     C:\GasGuard\app\Import-Devices.cmd C:\GasGuard\device-registers\devices.ru7.json

Change settings later (for example the MQTT address)
-----------------------------------------------------
Double-click C:\GasGuard\Change-Settings.cmd. It lists the settings, asks
which one to change, checks the value and restarts GasGuard.
Please do not edit C:\GasGuard\config\gasguard-config.cmd by hand.

- Restart GasGuard:          C:\GasGuard\Restart-GasGuard.cmd
- Test MQTT and Node-RED:    C:\GasGuard\Check-Connections.cmd
- In the dashboard, Settings > System Status shows both links, and the
  bottom of every page shows a green, amber or red dot for each.

Main settings: MQTT_URL, MQTT_USERNAME, MQTT_PASSWORD, NODERED_URL,
DEVICE_OFFLINE_AFTER_SEC (sensors go offline after this many seconds
without a message, default 900).

Upgrade to a newer version
--------------------------
Run Install.cmd from the newer package. The database, accounts and all
settings are kept, and a backup of the database is made first in
C:\GasGuard\backup. Check the download first: the release page lists the
SHA-256 of the zip. In PowerShell:
  Get-FileHash .\GasGuard-GLD-RU-Site-<version>-win-x64.zip -Algorithm SHA256

Uninstall
---------
Run C:\GasGuard\Uninstall.cmd. It keeps a copy of the database in
C:\GasGuard\backup unless you type YES to delete everything.

If something does not work
--------------------------
- Run C:\GasGuard\Check-Connections.cmd. FAIL on MQTT with ETIMEDOUT means
  this PC cannot reach the broker: check the address, that the broker
  listens on that address, the firewall, and (on PCs with two network
  adapters) that Windows sends the traffic out of the right adapter.
- Logs: C:\GasGuard\logs (backend.log and dashboard.log)
- Run C:\GasGuard\Restart-GasGuard.cmd, or restart the computer.
- The map background needs internet in the browser. Without internet the
  sensors, alarms and lines are still shown on a plain background.

Network security
----------------
The dashboard (port 3002) and the API (port 4000) use plain HTTP. If you
allowed other computers, both ports are open to the Domain and Private
networks of this PC. Use it only on the closed control-room network. To
allow only this computer again, run Change-Settings.cmd and set
DASHBOARD_HOST and API_HOST to 127.0.0.1, then remove the "GasGuard GLD" rules in
Windows Defender Firewall.
