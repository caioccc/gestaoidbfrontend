import { describe, expect, it } from 'vitest';
import { normalizeDesign } from './folderDesign';
import { computeFolderLayout } from './folderLayout';

describe('computeFolderLayout', () => {
  it('keeps new cover branding and backgrounds disabled by default', () => {
    const design = normalizeDesign();

    expect(design.classicCover.showLogo).toBe(false);
    expect(design.classicCover.background.enabled).toBe(false);
    expect(design.classicCover.showHeader).toBe(true);
    expect(design.classicCover.showFooter).toBe(true);
    expect(design.classicCover.titleX).toBe(50);
    expect(design.classicCover.titleY).toBe(48);
    expect(design.classicCover.titleWidth).toBe(80);
    expect(design.classicCover.subtitleX).toBe(50);
    expect(design.classicCover.subtitleY).toBe(56);
    expect(design.classicCover.subtitleWidth).toBe(80);
    expect(design.page.background.enabled).toBe(false);
  });

  it('clamps the title position and width', () => {
    const design = normalizeDesign({
      classicCover: { titleX: -10, titleY: 140, titleWidth: 4 },
    });

    expect(design.classicCover.titleX).toBe(0);
    expect(design.classicCover.titleY).toBe(100);
    expect(design.classicCover.titleWidth).toBe(10);
  });

  it('clamps subtitle position and width', () => {
    const design = normalizeDesign({
      classicCover: { subtitleX: 140, subtitleY: -10, subtitleWidth: 4 },
    });

    expect(design.classicCover.subtitleX).toBe(100);
    expect(design.classicCover.subtitleY).toBe(0);
    expect(design.classicCover.subtitleWidth).toBe(10);
  });

  it('continues split blocks onto additional sheets without dropping items', () => {
    const itemCount = 12;
    const result = computeFolderLayout(
      {
        avisos: {
          splittable: true,
          whole: 0,
          header: 0,
          items: Array.from({ length: itemCount }, () => 6),
        },
      },
      { empty: true, header: 0, items: [] },
      ['avisos'],
      10,
      0,
    );

    const fragments = [
      ...result.assignment.article,
      ...result.assignment.inner1,
      ...result.assignment.inner2,
      ...result.assignment.outer1,
      ...result.assignment.outer0,
      ...result.assignment.continuation.flat(2),
    ];
    const placedItems = fragments
      .filter((fragment) => fragment.key === 'avisos')
      .reduce(
        (count, fragment) =>
          count + (fragment.itemEnd ?? 0) - (fragment.itemStart ?? 0),
        0,
      );

    expect(placedItems).toBe(itemCount);
    expect(result.assignment.continuation.length).toBeGreaterThan(0);
    expect(result.overflow).toBe(false);
  });

  it('continues article paragraphs beyond the original five columns', () => {
    const itemCount = 8;
    const result = computeFolderLayout(
      {},
      {
        empty: false,
        header: 0,
        items: Array.from({ length: itemCount }, () => 6),
      },
      [],
      10,
      0,
    );
    const fragments = [
      ...result.assignment.article,
      ...result.assignment.inner1,
      ...result.assignment.inner2,
      ...result.assignment.outer1,
      ...result.assignment.outer0,
      ...result.assignment.continuation.flat(2),
    ];

    expect(fragments).toHaveLength(itemCount);
    expect(fragments.every((fragment) => fragment.key === '__article__')).toBe(true);
    expect(result.overflow).toBe(false);
  });

  it('reflows later blocks when article measurements shrink', () => {
    const article = (paragraphHeight: number) => ({
      empty: false,
      header: 0,
      items: Array.from({ length: 4 }, () => paragraphHeight),
    });
    const avisoMeasurement = {
      splittable: true,
      whole: 0,
      header: 0,
      items: [10],
    };
    const largeText = computeFolderLayout(
      { avisos: avisoMeasurement },
      article(50),
      ['avisos'],
      100,
      0,
    );
    const smallerText = computeFolderLayout(
      { avisos: avisoMeasurement },
      article(20),
      ['avisos'],
      100,
      0,
    );

    expect(largeText.assignment.inner2[0]?.key).toBe('avisos');
    expect(smallerText.assignment.inner1[0]?.key).toBe('avisos');
    expect(smallerText.assignment.continuation).toHaveLength(0);
  });
});
