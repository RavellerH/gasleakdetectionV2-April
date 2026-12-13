import { Dashboard } from '@gas-leak/dashboard';

export default function HomePage() {
  return (
    <Dashboard
      config={{
        ruIds: ['RU2', 'RU3', 'RU4', 'RU5', 'RU6', 'RU7'],
        allowAllSites: true,
        readOnly: process.env.NEXT_PUBLIC_READ_ONLY === 'true',
        mesh: false,
        demo: process.env.NEXT_PUBLIC_DEMO_MODE === 'true',
        pollMs: Math.max(1000, Number(process.env.NEXT_PUBLIC_POLL_MS) || 10000),
      }}
    />
  );
}
