/// <reference types="vite/client" />

interface SubPulseDesktopPayload {
  subscriptions: unknown[];
  records: unknown[];
  settings: unknown;
}

interface SubPulseDesktopBridge {
  isElectron: boolean;
  readDataSync: () => SubPulseDesktopPayload | null;
  writeDataSync: (payload: SubPulseDesktopPayload) => boolean;
  getDataPathSync: () => string;
  openDataFolder: () => Promise<boolean>;
}

declare global {
  interface Window {
    subpulseDesktop?: SubPulseDesktopBridge;
  }
}

export {};
