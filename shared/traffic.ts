export const trafficModes = ["sum", "upload", "download", "max"] as const;
export type TrafficMode = typeof trafficModes[number];

export interface TrafficPlan {
  quota: number | null;
  resetDay: number;
  mode: TrafficMode;
  interfaces: string[];
}

export interface TrafficPeriod {
  start: string;
  end: string;
  upload: number;
  download: number;
  used: number;
  mode: TrafficMode;
  quota: number | null;
}

export interface TrafficSummary {
  plan: TrafficPlan;
  current: TrafficPeriod;
  history?: TrafficPeriod[];
  interfaces?: string[];
}

export const defaultPlan: TrafficPlan = { quota: null, resetDay: 1, mode: "sum", interfaces: [] };
export const trafficLevels = [80, 90, 100] as const;
export const GB = 1_000_000_000;

export function formatTraffic(bytes: number) {
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  let amount = bytes;
  let unit = 0;
  while (amount >= 1000 && unit < units.length - 1) {
    amount /= 1000;
    unit++;
  }
  return Number(amount.toFixed(2)) + " " + units[unit];
}

export function billedBytes(upload: number, download: number, mode: TrafficMode) {
  switch (mode) {
    case "upload": return upload;
    case "download": return download;
    case "sum": return upload + download;
    case "max": return Math.max(upload, download);
  }
}
