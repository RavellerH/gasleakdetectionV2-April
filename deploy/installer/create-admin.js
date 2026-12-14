// Creates the site's first administrator. Does nothing if any account already exists.
const { PrismaClient } = require('./backend/generated/prisma-client');
const bcrypt = require('./backend/node_modules/bcrypt');

const prisma = new PrismaClient();
(async () => {
  const email = (process.env.GLD_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.GLD_ADMIN_PASSWORD || '';
  const ru = (process.env.RU_ID || '').trim().toUpperCase();
  if (await prisma.user.count()) {
    console.log('Accounts already exist. No new administrator was created.');
    return;
  }
  if (!email || password.length < 12 || !ru) throw new Error('email, a password of at least 12 characters and RU_ID are required');
  await prisma.user.create({ data: { email, name: `${ru} Admin`, password: await bcrypt.hash(password, 12), role: 'ADMIN', ruId: ru } });
  console.log(`Administrator ${email} created for ${ru}.`);
})()
  .catch(e => { console.error(e.message || e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
