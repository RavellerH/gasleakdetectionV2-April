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
   - MQTT broker address: where live sensor data comes from. Ask the
     PertaminaGLD installer. You can leave it empty and set it later.
   - Whether other control-room computers may open the dashboard.
4. When it says "GasGuard GLD is running", the dashboard opens in the browser.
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
Edit C:\GasGuard\config\gasguard-config.cmd as administrator, then restart
the computer.

Upgrade to a newer version
--------------------------
Run Install.cmd from the newer package. The database, accounts and settings
are kept, and a backup of the database is made first in C:\GasGuard\backup.

Uninstall
---------
Run C:\GasGuard\Uninstall.cmd. It keeps a copy of the database in
C:\GasGuard\backup unless you type YES to delete everything.

If something does not work
--------------------------
- Logs: C:\GasGuard\logs (backend.log and dashboard.log)
- Restart the computer; GasGuard starts by itself.
- The map background needs internet in the browser. Without internet the
  sensors, alarms and lines are still shown on a plain background.
