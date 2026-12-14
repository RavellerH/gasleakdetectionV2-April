const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('../generated/prisma-client');

const prisma = new PrismaClient();
const RUS = (process.argv[2] || 'RU2,RU3,RU4,RU5,RU6,RU7').split(',').map(s => s.trim().toUpperCase());
const GAS = { 1: 'LPG', 7: 'H2' };
const ALARM_HOURS_AGO = { RU2: 2, RU3: 30, RU4: 4, RU5: 6, RU6: 1, RU7: 12 };
const STEP_MIN = 10;
const HOURS = 48;

async function seedRu(ru, owner) {
  const file = path.join(__dirname, `../../../deploy/${ru.toLowerCase()}/devices.${ru.toLowerCase()}.example.json`);
  const reg = JSON.parse(fs.readFileSync(file, 'utf8'));
  const mac = m => `${ru}-${m}`;

  const old = (await prisma.device.findMany({ where: { ruId: ru, isDummy: true }, select: { id: true } })).map(d => d.id);
  await prisma.gasReading.deleteMany({ where: { deviceId: { in: old } } });
  await prisma.eventLog.deleteMany({ where: { deviceId: { in: old } } });
  await prisma.device.updateMany({ where: { id: { in: old } }, data: { parentId: null } });
  await prisma.device.deleteMany({ where: { id: { in: old } } });

  const order = { GATEWAY: 0, CLUSTER: 1, SENSOR: 2 };
  const byMac = {};
  const now = Date.now();
  for (const d of [...reg.devices].sort((a, b) => order[a.deviceType] - order[b.deviceType])) {
    byMac[d.macAddress] = await prisma.device.create({
      data: {
        macAddress: mac(d.macAddress),
        name: d.name,
        deviceType: d.deviceType,
        ruId: ru,
        area: d.area === 'TBD' ? 'Demo Area' : d.area,
        location: JSON.stringify(d.location),
        parentId: d.parent ? byMac[d.parent].id : null,
        batteryStats: JSON.stringify({ voltage: 3.9, soc: 70 + Math.floor(Math.random() * 28) }),
        networkStats: JSON.stringify({ rssi: -60 - Math.floor(Math.random() * 25), qualityScore: 'B', parentMac: d.parent ? mac(d.parent) : null }),
        healthScore: 85 + Math.floor(Math.random() * 15),
        status: 'ONLINE',
        lastSeenAt: new Date(now - 60000),
        isDummy: true,
        registeredBy: owner.id,
      },
    });
  }

  const sensors = reg.devices.filter(d => d.deviceType === 'SENSOR').map(d => byMac[d.macAddress]);
  const alarmSensor = sensors[0];
  const warnSensor = sensors[1] || sensors[0];
  const alarmAt = now - ALARM_HOURS_AGO[ru] * 3600000;
  const gasClass = ru === 'RU6' || ru === 'RU3' ? 7 : 1;
  const readings = [];
  for (const s of sensors) {
    for (let t = now - HOURS * 3600000; t <= now; t += STEP_MIN * 60000) {
      let aiClass = 0, confidence = 0.9 + Math.random() * 0.09, riskLevel = 'LOW';
      const fromAlarm = t - alarmAt;
      if (s.id === alarmSensor.id && fromAlarm >= 0 && fromAlarm < 40 * 60000) {
        aiClass = gasClass; confidence = 0.86 + Math.random() * 0.1; riskLevel = 'HIGH';
      } else if (s.id === warnSensor.id && fromAlarm >= -30 * 60000 && fromAlarm < 0) {
        aiClass = gasClass; confidence = 0.71 + Math.random() * 0.07; riskLevel = 'MIDDLE';
      }
      readings.push({ deviceId: s.id, aiClass, confidence: Math.round(confidence * 100) / 100, riskLevel, isDummy: true, timestamp: new Date(t) });
    }
  }
  await prisma.gasReading.createMany({ data: readings });

  const event = (s, type, severity, at, conf, risk) => ({
    type, severity, deviceId: s.id, ruId: ru, timestamp: new Date(at),
    message: `${s.name} — GLD ${risk === 'HIGH' ? 'alarm' : 'warning'} (${GAS[gasClass]}, confidence ${conf})`,
    details: JSON.stringify({ confidence: conf, aiClass: gasClass, riskLevel: risk, alarm: risk === 'HIGH', macAddress: s.macAddress, deviceName: s.name, area: s.area }),
  });
  await prisma.eventLog.createMany({
    data: [
      event(warnSensor, 'THRESHOLD_BREACH', 'WARNING', alarmAt - 25 * 60000, 0.74, 'MIDDLE'),
      event(alarmSensor, 'GAS_ALARM', 'CRITICAL', alarmAt, 0.91, 'HIGH'),
    ],
  });
  console.log(`${ru}: ${reg.devices.length} devices, ${readings.length} readings, alarm on ${alarmSensor.name} ${ALARM_HOURS_AGO[ru]} h ago`);
}

async function main() {
  const owner = await prisma.user.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!owner) throw new Error('create a user first');
  for (const ru of RUS) await seedRu(ru, owner);
}

main()
  .catch(e => { console.error(e.message || e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
