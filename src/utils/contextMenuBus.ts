export interface ContextMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  danger?: boolean;
  dividerBefore?: boolean;
  action: () => void;
}

export interface ContextMenuPayload {
  x: number;
  y: number;
  title: string;
  items: ContextMenuItem[];
}

export type ContextZoneResolver = (zone: string, targetId: string | null, el: HTMLElement) => ContextMenuPayload | null;

const resolvers = new Set<ContextZoneResolver>();

export function registerContextMenuResolver(fn: ContextZoneResolver): () => void {
  resolvers.add(fn);
  return () => {
    resolvers.delete(fn);
  };
}

export function resolveContextMenu(zone: string, targetId: string | null, el: HTMLElement): ContextMenuPayload | null {
  for (const fn of resolvers) {
    const res = fn(zone, targetId, el);
    if (res && res.items.length > 0) return res;
  }
  return null;
}
