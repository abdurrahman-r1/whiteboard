import { type MediaItem, type Timeline, type RationalFrameRate } from './types';

export interface EffectPlugin {
  id: string;
  name: string;
  category: 'blur' | 'colour' | 'light' | 'stylise' | 'warp' | 'texture';
  applyPixel: (r: number, g: number, b: number) => [number, number, number];
}

export interface ExporterPlugin {
  id: string;
  name: string;
  extension: string;
  exportTimeline: (timeline: Timeline, rate: RationalFrameRate) => string;
}

class OpenReelPluginRegistry {
  private effects = new Map<string, EffectPlugin>();
  private exporters = new Map<string, ExporterPlugin>();

  registerEffect(plugin: EffectPlugin): void {
    this.effects.set(plugin.id, plugin);
  }

  registerExporter(plugin: ExporterPlugin): void {
    this.exporters.set(plugin.id, plugin);
  }

  getEffects(): EffectPlugin[] {
    return Array.from(this.effects.values());
  }

  getExporters(): ExporterPlugin[] {
    return Array.from(this.exporters.values());
  }
}

export const pluginRegistry = new OpenReelPluginRegistry();

pluginRegistry.registerEffect({
  id: 'builtin-warm-film',
  name: 'Warm Stock Curve',
  category: 'colour',
  applyPixel: (r, g, b) => [Math.min(1, r * 1.04), g, Math.max(0, b * 0.95)],
});

export interface SmartRule {
  field: 'rating' | 'type' | 'colorLabel' | 'tag';
  op: 'eq' | 'gte' | 'includes';
  value: string | number;
}

export function filterMediaBySmartRules(
  media: MediaItem[],
  rules: SmartRule[],
  join: 'AND' | 'OR'
): MediaItem[] {
  if (!rules.length) return media;
  return media.filter((m) => {
    const checks = rules.map((r) => {
      if (r.field === 'rating') {
        return r.op === 'gte' ? m.rating >= Number(r.value) : m.rating === Number(r.value);
      }
      if (r.field === 'type') return m.type === String(r.value);
      if (r.field === 'colorLabel') return m.colorLabel === String(r.value);
      if (r.field === 'tag') return m.tags.includes(String(r.value));
      return true;
    });
    return join === 'AND' ? checks.every(Boolean) : checks.some(Boolean);
  });
}
