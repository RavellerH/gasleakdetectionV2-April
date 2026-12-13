'use client';

import { createContext, useContext } from 'react';

export interface DashboardConfig {
  /* sites this deployment may show; one entry = fixed-site RU build */
  ruIds: string[];
  /* offer an "ALL" chip that aggregates every site (HQ) */
  allowAllSites: boolean;
  /* hide every mutation: register/edit/delete, ack/resolve, settings, users, map drag */
  readOnly: boolean;
  /* Node-RED mesh panel on Unit Layout (RU server only) */
  mesh: boolean;
  demo: boolean;
  /* RU site build: take the site from the backend's RU_ID instead of ruIds */
  siteFromServer?: boolean;
  pollMs: number;
}

const ConfigContext = createContext<DashboardConfig | null>(null);
export const ConfigProvider = ConfigContext.Provider;

export function useConfig(): DashboardConfig {
  const c = useContext(ConfigContext);
  if (!c) throw new Error('useConfig outside <Dashboard>');
  return c;
}
