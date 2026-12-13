import { Dashboard } from '@gas-leak/dashboard';

export default function HomePage() {
  return (
    <Dashboard
      config={{
        ruIds: [(process.env.NEXT_PUBLIC_RU_ID || 'RU4').toUpperCase()],
        allowAllSites: false,
        readOnly: false,
        mesh: true,
        demo: process.env.NEXT_PUBLIC_DEMO_MODE === 'true',
        pollMs: Math.max(1000, Number(process.env.NEXT_PUBLIC_POLL_MS) || 10000),
      }}
    />
  );
}
