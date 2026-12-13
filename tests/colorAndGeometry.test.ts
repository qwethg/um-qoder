import { describe, expect, it } from 'vitest';
import {
  computeSiblingHueOffset,
  generatePetalStepColors,
  generatePetalStepPalette,
  hexToOklch,
  hexToRgb,
  oklchToHex,
  oklchToRgba,
  shortestHueDeltaDegrees,
} from '../src/lib/colorEngine';
import {
  DEFAULT_WHEEL_ABILITIES,
  computeDodecagonRingPoints,
  computePetalTrapezoids,
  computeRadarPolygonPoints,
  computeWheelLabelAnchors,
  degToRad,
  getSectorAngles,
} from '../src/lib/wheelGeometry';
import type { Point2D } from '../src/types/domain';
import {
  DEFAULT_RADAR_THEME,
  PRESET_RADAR_THEMES,
  RADAR_THEME_SERIES_ORDER,
  getRadarThemeById,
} from '../src/constants/themes';

/** 计算二维向量叉积 (b - a) x (c - a)，用于严格检验三点共线性与线段平行性 */
function crossProduct2D(a: Point2D, b: Point2D, c: Point2D): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

/** 计算两点欧氏距离 */
function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** 从 rgba(r, g, b, a) 字符串提取 alpha 数值 */
function parseRgbaAlpha(rgbaStr: string): number {
  const match =
    /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([0-9.]+)\s*\)$/.exec(
      rgbaStr,
    );
  if (!match || !match[4]) {
    throw new Error(`非法 RGBA 字符串格式: ${rgbaStr}`);
  }
  return Number.parseFloat(match[4]);
}

describe('colorEngine - OKLCH 感知均匀色彩空间与 10 阶色带引擎', () => {
  it('Hex -> OKLCH -> Hex 往返转换在各 RGB 通道上的误差均 <= 1', () => {
    const sampleHexList = [
      '#E68E46',
      '#2F504C',
      '#58B8AC',
      '#C85A48',
      '#4A7C9D',
      '#8A6BBE',
      '#F8F6F1',
      '#0B0E14',
      '#17181A',
    ];

    for (const hex of sampleHexList) {
      const origRgb = hexToRgb(hex);
      const oklch = hexToOklch(hex);
      const roundTripHex = oklchToHex(oklch);
      const roundTripRgb = hexToRgb(roundTripHex);

      expect(Math.abs(origRgb.r - roundTripRgb.r)).toBeLessThanOrEqual(1);
      expect(Math.abs(origRgb.g - roundTripRgb.g)).toBeLessThanOrEqual(1);
      expect(Math.abs(origRgb.b - roundTripRgb.b)).toBeLessThanOrEqual(1);
    }

    // 同时验证三位简写 Hex 与 oklchToRgba 输出格式
    const shortOklch = hexToOklch('#E84');
    expect(oklchToRgba(shortOklch, 0.75)).toMatch(
      /^rgba\(\d+, \d+, \d+, 0\.75\)$/,
    );
  });

  it('同维度子项色相微调偏移严格限制在 [-4°, +4°] 内，绝不产生大幅偏色', () => {
    const baseHex = '#E68E46';
    const baseOklch = hexToOklch(baseHex);

    for (const siblingTotal of [1, 2, 3, 4]) {
      for (let idx = 0; idx < siblingTotal; idx += 1) {
        const nominalOffset = computeSiblingHueOffset(idx, siblingTotal);
        expect(nominalOffset).toBeGreaterThanOrEqual(-4);
        expect(nominalOffset).toBeLessThanOrEqual(4);

        const palette = generatePetalStepPalette(
          baseHex,
          idx,
          siblingTotal,
          false,
        );
        expect(palette).toHaveLength(10);

        for (const stop of palette) {
          // 检验理论 OKLCH 色相角偏移 <= 4°
          const oklchHueDiff = Math.abs(
            shortestHueDeltaDegrees(stop.oklch.h, baseOklch.h),
          );
          expect(oklchHueDiff).toBeLessThanOrEqual(4);

          // 检验经 8bit sRGB 量化还原后的实际色相偏移同样 <= 4°
          const quantizedOklch = hexToOklch(stop.hex);
          const quantizedHueDiff = Math.abs(
            shortestHueDeltaDegrees(quantizedOklch.h, baseOklch.h),
          );
          expect(quantizedHueDiff).toBeLessThanOrEqual(4);
        }
      }
    }
  });

  it('浅色与深色模式下生成的 10 阶色带满足明度、色度与透明度严格单调规范', () => {
    const baseHex = '#3D7A74';
    const baseOklch = hexToOklch(baseHex);

    // 1. 浅色模式 (!isDark): alpha 0.55 -> 0.90 严格递增，L 从高明度递进至 L0
    const lightRgbaList = generatePetalStepColors(baseHex, 1, 3, false);
    const lightPalette = generatePetalStepPalette(baseHex, 1, 3, false);
    expect(lightRgbaList).toHaveLength(10);

    const lightAlphas = lightRgbaList.map(parseRgbaAlpha);
    expect(lightAlphas[0]).toBeCloseTo(0.55, 3);
    expect(lightAlphas[9]).toBeCloseTo(0.9, 3);
    for (let i = 1; i < lightAlphas.length; i += 1) {
      expect(lightAlphas[i]!).toBeGreaterThan(lightAlphas[i - 1]!);
    }
    expect(lightPalette[0]!.oklch.l).toBeGreaterThan(lightPalette[9]!.oklch.l);
    expect(lightPalette[9]!.oklch.l).toBeCloseTo(baseOklch.l, 5);
    expect(lightPalette[9]!.oklch.c).toBeCloseTo(1.05 * baseOklch.c, 5);

    // 2. 深色模式 (isDark): alpha 0.50 -> 0.92 严格递增，外圈比内圈更通透明亮
    const darkRgbaList = generatePetalStepColors(baseHex, 1, 3, true);
    const darkPalette = generatePetalStepPalette(baseHex, 1, 3, true);
    expect(darkRgbaList).toHaveLength(10);

    const darkAlphas = darkRgbaList.map(parseRgbaAlpha);
    expect(darkAlphas[0]).toBeCloseTo(0.5, 3);
    expect(darkAlphas[9]).toBeCloseTo(0.92, 3);
    for (let i = 1; i < darkAlphas.length; i += 1) {
      expect(darkAlphas[i]!).toBeGreaterThan(darkAlphas[i - 1]!);
    }
    expect(darkPalette[9]!.oklch.l).toBeGreaterThan(darkPalette[0]!.oklch.l);
    expect(darkPalette[9]!.oklch.c).toBeCloseTo(1.08 * baseOklch.c, 5);
  });
});

describe('wheelGeometry - 正十二边形蛛网与等腰梯形花瓣几何引擎', () => {
  it('内置 12 项飞盘能力顺序与扇区角度严格从 12 点钟 -90° 顺时针每 30° 递增', () => {
    expect(DEFAULT_WHEEL_ABILITIES).toHaveLength(12);
    expect(DEFAULT_WHEEL_ABILITIES[0]?.id).toBe('running_jumping');
    expect(DEFAULT_WHEEL_ABILITIES[6]?.id).toBe('throwing');
    expect(DEFAULT_WHEEL_ABILITIES[11]?.id).toBe('mentality');

    for (let i = 0; i < 12; i += 1) {
      const angles = getSectorAngles(i);
      expect(angles.centerDeg).toBe(-90 + i * 30);
      expect(angles.leftDeg).toBe(angles.centerDeg - 15);
      expect(angles.rightDeg).toBe(angles.centerDeg + 15);
    }
  });

  it('分值 0 产出 0 个梯形，分值 7.5 精确产出 8 个梯形（7 全阶 + 1 停在 0.75*R 的半高阶）', () => {
    const cx = 260;
    const cy = 260;
    const maxR = 200;

    expect(computePetalTrapezoids(cx, cy, maxR, 0, 0)).toHaveLength(0);
    expect(computePetalTrapezoids(cx, cy, maxR, 0, -2)).toHaveLength(0);

    const halfOnly = computePetalTrapezoids(cx, cy, maxR, 2, 0.5);
    expect(halfOnly).toHaveLength(1);
    expect(halfOnly[0]?.isHalf).toBe(true);
    expect(halfOnly[0]?.step).toBe(1);

    const traps75 = computePetalTrapezoids(cx, cy, maxR, 0, 7.5);
    expect(traps75).toHaveLength(8);

    for (let k = 0; k < 7; k += 1) {
      expect(traps75[k]?.step).toBe(k + 1);
      expect(traps75[k]?.isHalf).toBe(false);
    }

    const eighth = traps75[7]!;
    expect(eighth.step).toBe(8);
    expect(eighth.isHalf).toBe(true);

    // 第 0 扇区 (-90° 正上方)：0.75 * R 对应的正十二边形水平弦高度应严格位于 cy - (0.75 * maxR) * cos(15°)
    const expectedApothem75 = 0.75 * maxR * Math.cos(degToRad(15));
    expect(eighth.outerChord[0].y).toBeCloseTo(cy - expectedApothem75, 6);
    expect(eighth.outerChord[1].y).toBeCloseTo(cy - expectedApothem75, 6);
  });

  it('所有扇区每一阶梯形的外底边严格共线于正十二边形直线弦（非圆弧），且四顶点构成对称等腰梯形', () => {
    const cx = 300;
    const cy = 320;
    const maxR = 240;
    const cos15 = Math.cos(degToRad(15));

    // 遍历全部 12 个方向扇区进行严苛欧氏几何断言
    for (let sectorIdx = 0; sectorIdx < 12; sectorIdx += 1) {
      const { leftDeg, rightDeg } = getSectorAngles(sectorIdx);
      const leftRad = degToRad(leftDeg);
      const rightRad = degToRad(rightDeg);
      const traps = computePetalTrapezoids(cx, cy, maxR, sectorIdx, 7.5, {
        normalInset: 0.8,
        radialInset: 0.6,
      });

      expect(traps).toHaveLength(8);

      traps.forEach((trap, idx) => {
        const outerLevel = trap.isHalf ? idx + 0.5 : idx + 1;
        const rOuter = (maxR * outerLevel) / 10;

        // 该层正十二边形在当前扇区的真实直线弦两端点 A, B
        const chordA: Point2D = {
          x: cx + rOuter * Math.cos(leftRad),
          y: cy + rOuter * Math.sin(leftRad),
        };
        const chordB: Point2D = {
          x: cx + rOuter * Math.cos(rightRad),
          y: cy + rOuter * Math.sin(rightRad),
        };

        const [innerLeft, outerLeft, outerRight, innerRight] = trap.vertices;

        // 1. 断言梯形外底边两端点严格落在正十二边形直线弦 AB 上（叉积为 0）
        expect(
          Math.abs(crossProduct2D(chordA, chordB, outerLeft)),
        ).toBeLessThan(1e-8);
        expect(
          Math.abs(crossProduct2D(chordA, chordB, outerRight)),
        ).toBeLessThan(1e-8);

        // 2. 断言外弦中点到圆心距离等于弦心距 rOuter * cos(15°) < rOuter，证明绝非圆弧
        const midOuter: Point2D = {
          x: (outerLeft.x + outerRight.x) / 2,
          y: (outerLeft.y + outerRight.y) / 2,
        };
        expect(distance2D({ x: cx, y: cy }, midOuter)).toBeCloseTo(
          rOuter * cos15,
          6,
        );

        // 3. 断言内底边与外底边严格平行
        const innerDx = innerRight.x - innerLeft.x;
        const innerDy = innerRight.y - innerLeft.y;
        const outerDx = outerRight.x - outerLeft.x;
        const outerDy = outerRight.y - outerLeft.y;
        expect(Math.abs(innerDx * outerDy - innerDy * outerDx)).toBeLessThan(
          1e-8,
        );

        // 4. 断言左右两腰长度严格相等（等腰梯形对称性）
        const leftLegLen = distance2D(innerLeft, outerLeft);
        const rightLegLen = distance2D(innerRight, outerRight);
        expect(leftLegLen).toBeCloseTo(rightLegLen, 6);

        // 5. 断言相邻阶之间存在精确 0.6px 的径向刻痕间隙
        if (idx > 0) {
          const prevTrap = traps[idx - 1]!;
          const prevMidOuter: Point2D = {
            x: (prevTrap.outerChord[0].x + prevTrap.outerChord[1].x) / 2,
            y: (prevTrap.outerChord[0].y + prevTrap.outerChord[1].y) / 2,
          };
          const currMidInner: Point2D = {
            x: (innerLeft.x + innerRight.x) / 2,
            y: (innerLeft.y + innerRight.y) / 2,
          };
          expect(distance2D(prevMidOuter, currMidInner)).toBeCloseTo(0.6, 5);
        }
      });
    }
  });

  it('同心正十二边形顶点与经典多边形坐标计算精确', () => {
    const ringPts = computeDodecagonRingPoints(100, 100, 80);
    expect(ringPts).toHaveLength(12);
    // 所有 12 个顶点到圆心的外接半径均为 80，且相邻顶点弦长全部相等
    const expectedSideLen = 2 * 80 * Math.sin(degToRad(15));
    for (let i = 0; i < 12; i += 1) {
      const curr = ringPts[i]!;
      const next = ringPts[(i + 1) % 12]!;
      expect(distance2D({ x: 100, y: 100 }, curr)).toBeCloseTo(80, 6);
      expect(distance2D(curr, next)).toBeCloseTo(expectedSideLen, 6);
    }

    const polyPts = computeRadarPolygonPoints(100, 100, 100, {
      running_jumping: 8,
      spatial_awareness: 6,
      throwing: 10,
      defending: 5,
    });
    expect(polyPts).toHaveLength(12);
    // index 0 (-90°): (100, 100 - 80)
    expect(polyPts[0]?.x).toBeCloseTo(100, 5);
    expect(polyPts[0]?.y).toBeCloseTo(20, 5);
    // index 3 (0°): (100 + 60, 100)
    expect(polyPts[3]?.x).toBeCloseTo(160, 5);
    expect(polyPts[3]?.y).toBeCloseTo(100, 5);
  });

  it('外圈 1.16 * R 标签锚点与 0.68 * R 内嵌分值锚点对齐属性无碰撞', () => {
    const anchors = computeWheelLabelAnchors(250, 250, 150);
    expect(anchors).toHaveLength(12);

    // 顶部 (0) 与底部 (6) 居中对齐
    expect(anchors[0]?.textAnchor).toBe('middle');
    expect(anchors[6]?.textAnchor).toBe('middle');

    // 右半圈 (1..5) 左对齐 start，左半圈 (7..11) 右对齐 end
    for (let i = 1; i <= 5; i += 1) {
      expect(anchors[i]?.textAnchor).toBe('start');
    }
    for (let i = 7; i <= 11; i += 1) {
      expect(anchors[i]?.textAnchor).toBe('end');
    }

    for (const anchor of anchors) {
      expect(
        distance2D({ x: 250, y: 250 }, { x: anchor.x, y: anchor.y }),
      ).toBeCloseTo(150 * 1.16, 5);
      expect(
        distance2D({ x: 250, y: 250 }, anchor.innerBadgePoint),
      ).toBeCloseTo(150 * 0.68, 5);
    }
  });
});

describe('PRESET_RADAR_THEMES - 12 套高定双态色谱感知均匀与对比度门禁', () => {
  it('严格包含 12 套唯一 ID 的预设主题，且四大美学系列各占 3 套', () => {
    expect(PRESET_RADAR_THEMES).toHaveLength(12);
    expect(DEFAULT_RADAR_THEME.id).toBe('preset_1');
    expect(DEFAULT_RADAR_THEME.isDefault).toBe(true);

    const ids = PRESET_RADAR_THEMES.map((t) => t.id);
    expect(new Set(ids).size).toBe(12);
    for (let i = 1; i <= 12; i += 1) {
      expect(ids).toContain(`preset_${i}`);
    }

    for (const seriesKey of RADAR_THEME_SERIES_ORDER) {
      const count = PRESET_RADAR_THEMES.filter(
        (t) => t.series === seriesKey,
      ).length;
      expect(count).toBe(3);
    }
  });

  it('全部 48 个基准色位于 OKLCH 黄金明度/色度窗口且四维两两感知色差 >= 0.08', () => {
    for (const theme of PRESET_RADAR_THEMES) {
      const hexList = [
        theme.athleticismColor,
        theme.awarenessColor,
        theme.techniqueColor,
        theme.mindColor,
      ];

      const labs = hexList.map((hex) => {
        const lch = hexToOklch(hex);
        // 验证双态黄金明度与色度窗口，避免暗底死黑与浅底泛白隐形
        expect(lch.l).toBeGreaterThanOrEqual(0.5);
        expect(lch.l).toBeLessThanOrEqual(0.76);
        expect(lch.c).toBeGreaterThanOrEqual(0.05);

        const rad = (lch.h * Math.PI) / 180;
        return {
          l: lch.l,
          a: lch.c * Math.cos(rad),
          b: lch.c * Math.sin(rad),
        };
      });

      for (let i = 0; i < labs.length; i += 1) {
        for (let j = i + 1; j < labs.length; j += 1) {
          const c1 = labs[i]!;
          const c2 = labs[j]!;
          const deltaE = Math.hypot(c1.l - c2.l, c1.a - c2.a, c1.b - c2.b);
          expect(deltaE).toBeGreaterThanOrEqual(0.08);
        }
      }
    }
  });

  it('getRadarThemeById 兼容旧版遗留 preset_13..16 与未知 ID 回退', () => {
    expect(getRadarThemeById('preset_13').id).toBe('preset_8');
    expect(getRadarThemeById('preset_14').id).toBe('preset_7');
    expect(getRadarThemeById('preset_15').id).toBe('preset_11');
    expect(getRadarThemeById('preset_16').id).toBe('preset_12');
    expect(getRadarThemeById('non_existent_theme_id').id).toBe(
      DEFAULT_RADAR_THEME.id,
    );
  });
});
