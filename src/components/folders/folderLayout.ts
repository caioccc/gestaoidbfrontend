import type { FolderBlockKey } from '../../types';

export const FLOW_SLOTS = ['article', 'inner1', 'inner2', 'outer1', 'outer0'] as const;
export type FlowSlot = (typeof FLOW_SLOTS)[number];
export const ARTICLE_KEY = '__article__' as const;
export type FlowKey = FolderBlockKey | typeof ARTICLE_KEY;

export interface SequenceMeasurement {
  header: number;
  items: number[];
}

export interface BlockMeasurement extends SequenceMeasurement {
  splittable: boolean;
  whole: number;
}

export interface ArticleMeasurement extends SequenceMeasurement {
  empty: boolean;
}

export interface FlowFragment {
  key: FlowKey;
  whole?: boolean;
  itemStart?: number;
  itemEnd?: number;
  part?: number;
  continued?: boolean;
}

export interface FlowAssignment {
  article: FlowFragment[];
  inner1: FlowFragment[];
  inner2: FlowFragment[];
  outer1: FlowFragment[];
  outer0: FlowFragment[];
  continuation: FlowFragment[][][];
}

export interface LayoutResult {
  assignment: FlowAssignment;
  fill: Partial<Record<FolderBlockKey, number>>;
  overflow: boolean;
}

export function emptyAssignment(): FlowAssignment {
  return {
    article: [],
    inner1: [],
    inner2: [],
    outer1: [],
    outer0: [],
    continuation: [],
  };
}

function slotFragments(assignment: FlowAssignment, index: number): FlowFragment[] {
  if (index < FLOW_SLOTS.length) return assignment[FLOW_SLOTS[index]];
  const continuationIndex = index - FLOW_SLOTS.length;
  const pageIndex = Math.floor(continuationIndex / 3);
  const columnIndex = continuationIndex % 3;
  while (assignment.continuation.length <= pageIndex) {
    assignment.continuation.push([[], [], []]);
  }
  return assignment.continuation[pageIndex][columnIndex];
}

export function computeFolderLayout(
  measurements: Partial<Record<FolderBlockKey, BlockMeasurement>>,
  article: ArticleMeasurement,
  activeKeys: FolderBlockKey[],
  capacity: number,
  sectionGap: number,
): LayoutResult {
  const assignment = emptyAssignment();
  const used: number[] = [];
  let overflow = false;

  let dynamicStart = 1;

  if (!article.empty && article.items.length > 0) {
    const header = article.header + sectionGap;
    let slotIndex = 0;
    let part = 0;
    let itemIndex = 0;

    while (itemIndex < article.items.length) {
      const slotUsed = used[slotIndex] ?? 0;
      const available = capacity - slotUsed;
      if (header + article.items[itemIndex] > available && slotUsed > 0) {
        slotIndex += 1;
        continue;
      }

      const start = itemIndex;
      let height = header;
      while (itemIndex < article.items.length) {
        const itemHeight = article.items[itemIndex];
        if (height + itemHeight > capacity - slotUsed && itemIndex > start) break;
        height += itemHeight;
        itemIndex += 1;
      }
      if (itemIndex === start) {
        height += article.items[itemIndex];
        itemIndex += 1;
        if (height > capacity) overflow = true;
      }

      slotFragments(assignment, slotIndex).push({
        key: ARTICLE_KEY,
        itemStart: start,
        itemEnd: itemIndex,
        part,
        continued: part > 0,
      });
      used[slotIndex] = slotUsed + height;
      part += 1;

      if (itemIndex < article.items.length) {
        slotIndex += 1;
      }
    }

    const lastUsed = used.length - 1;
    dynamicStart = lastUsed <= 0 ? 1 : lastUsed;
  }

  let slotIndex = dynamicStart;

  for (const key of activeKeys) {
    const measurement = measurements[key];
    if (!measurement) continue;

    if (!measurement.splittable || measurement.items.length === 0) {
      const height = measurement.whole;
      let targetIndex = Math.max(slotIndex, 0);
      while (
        (used[targetIndex] ?? 0) > 0 &&
        (used[targetIndex] ?? 0) + height > capacity
      ) {
        targetIndex += 1;
      }
      if (height > capacity) overflow = true;
      slotFragments(assignment, targetIndex).push({ key, whole: true });
      used[targetIndex] = (used[targetIndex] ?? 0) + height;
      slotIndex = targetIndex;
      continue;
    }

    const header = measurement.header + sectionGap;
    let itemIndex = 0;
    let part = 0;

    while (itemIndex < measurement.items.length) {
      const slotUsed = used[slotIndex] ?? 0;
      const available = capacity - slotUsed;
      if (header + measurement.items[itemIndex] > available && slotUsed > 0) {
        slotIndex += 1;
        continue;
      }

      const start = itemIndex;
      let height = header;
      while (itemIndex < measurement.items.length) {
        const itemHeight = measurement.items[itemIndex];
        if (height + itemHeight > capacity - slotUsed && itemIndex > start) break;
        height += itemHeight;
        itemIndex += 1;
      }
      if (itemIndex === start) {
        height += measurement.items[itemIndex];
        itemIndex += 1;
        if (height > capacity) overflow = true;
      }

      slotFragments(assignment, slotIndex).push({
        key,
        itemStart: start,
        itemEnd: itemIndex,
        part,
        continued: part > 0,
      });
      used[slotIndex] = slotUsed + height;
      part += 1;

      if (itemIndex < measurement.items.length) {
        slotIndex += 1;
      }
    }
  }

  const fill: Partial<Record<FolderBlockKey, number>> = {};
  for (let i = 0; i < used.length; i += 1) {
    const fragments = slotFragments(assignment, i);
    if (fragments.length === 0) continue;
    const last = fragments[fragments.length - 1];
    if (last.key === ARTICLE_KEY || !last.whole) continue;
    if (last.key !== 'anotacoes' && last.key !== 'oracao') continue;
    const measurement = measurements[last.key];
    if (!measurement) continue;
    const remaining = capacity - used[i];
    if (remaining > 0) {
      fill[last.key] = measurement.whole + remaining;
      used[i] = capacity;
    }
  }

  return { assignment, fill, overflow };
}
