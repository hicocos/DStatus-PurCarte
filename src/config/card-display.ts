import { DEFAULT_CONFIG, type ConfigOptions } from "./default.ts";

export const cardSections = ["tags", "hardware", "resources", "network", "load", "time", "latency"] as const;
export type CardSection = (typeof cardSections)[number];

export type CardDisplaySettings = Record<CardSection, boolean> & {
  trendStyle: "wave" | "line";
  /** null follows all current and future public targets. A list pins this visitor's choices. */
  targetIds: string[] | null;
};

export type LocalSettings = Pick<ConfigOptions, "mainWidth" | "enableWelcomeBubble" | "selectTrafficProgressStyle"> & {
  cardDisplay: CardDisplaySettings;
};

export const localDefaults: LocalSettings = {
  mainWidth: DEFAULT_CONFIG.mainWidth,
  enableWelcomeBubble: DEFAULT_CONFIG.enableWelcomeBubble,
  selectTrafficProgressStyle: DEFAULT_CONFIG.selectTrafficProgressStyle,
  cardDisplay: { tags: true, hardware: true, resources: true, network: true, load: true, time: true, latency: true, trendStyle: "wave", targetIds: null },
};

function object(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function readDisplaySettings(stored: unknown): LocalSettings {
  const input = object(stored);
  const savedCard = object(input.cardDisplay);
  const cardDisplay = { ...localDefaults.cardDisplay };
  for (const key of cardSections) {
    if (typeof savedCard[key] === "boolean") cardDisplay[key] = savedCard[key];
  }
  if (savedCard.trendStyle === "line") cardDisplay.trendStyle = "line";
  if (Array.isArray(savedCard.targetIds)) {
    const ids = [...new Set(savedCard.targetIds.filter((id): id is string => typeof id === "string" && id.length > 0))];
    cardDisplay.targetIds = ids.length ? ids : null;
  }
  return {
    mainWidth: typeof input.mainWidth === "number" && Number.isFinite(input.mainWidth)
      ? Math.min(98, Math.max(65, Math.round(input.mainWidth))) : localDefaults.mainWidth,
    enableWelcomeBubble: typeof input.enableWelcomeBubble === "boolean" ? input.enableWelcomeBubble : localDefaults.enableWelcomeBubble,
    selectTrafficProgressStyle: input.selectTrafficProgressStyle === "linear" || input.selectTrafficProgressStyle === "circular"
      ? input.selectTrafficProgressStyle : localDefaults.selectTrafficProgressStyle,
    cardDisplay,
  };
}

export function toggleCardTarget(ids: readonly string[] | null, id: string): string[] | null {
  if (!ids?.includes(id)) return [...(ids ?? []), id];
  const next = ids.filter(item => item !== id);
  return next.length ? next : null;
}
