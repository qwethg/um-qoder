import {
  memo,
  useCallback,
  useId,
  useMemo,
  useState,
  type KeyboardEvent,
} from 'react';
import type {
  AbilityDefinition,
  AbilityId,
  Point2D,
  UltimateWheelChartProps,
} from '../../types/domain';
import {
  generatePetalStepPalette,
  getThemeCategoryHex,
  hexToOklch,
  oklchToRgba,
  type PetalStepColorStop,
} from '../../lib/colorEngine';
import {
  DEFAULT_WHEEL_ABILITIES,
  computeAllDodecagonRings,
  computePetalTrapezoids,
  computeRadarPolygonPoints,
  computeSectorWedgePoints,
  computeWheelLabelAnchors,
  getAbilitySiblingPosition,
  pointsToSvgString,
  type PetalInsetOptions,
} from '../../lib/wheelGeometry';

/** 标准态与紧凑缩略态微缝内缩静态常量（保持引用恒定） */
const DEFAULT_INSETS: Readonly<PetalInsetOptions> = Object.freeze({
  normalInset: 0.8,
  radialInset: 0.6,
});
const COMPACT_INSETS: Readonly<PetalInsetOptions> = Object.freeze({
  normalInset: 0.45,
  radialInset: 0.35,
});

/** 预冻结 SVG 过渡样式常量对象，避免每次重绘为每个多边形分配新 style 对象触发 DOM 样式比对 */
const ANIMATED_TRANSITION_STYLE = Object.freeze({
  transition:
    'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
});

/** 与单个扇区静态主题/几何绑定、不随分值或悬停变化的预计算元数据 */
interface SectorStaticMeta {
  readonly ability: AbilityDefinition;
  readonly index: number;
  readonly baseHex: string;
  readonly palette: readonly PetalStepColorStop[];
  /** 预计算第 1..10 阶作为最外弦时的锋线高亮色，拖拽滑轨时 O(1) 索引零色彩运算 */
  readonly highlightColors: readonly string[];
  readonly focusTint: string;
  readonly hitWedgePoints: string;
  readonly pillStrokeColor: string;
}

/** 单个扇区花瓣子组件入参（仅依赖标量分值与布尔聚焦态，单瓣更新时其余 11 瓣零重绘） */
interface PetalSectorProps {
  readonly abilityId: AbilityId;
  readonly sectorIndex: number;
  readonly score: number;
  readonly cx: number;
  readonly cy: number;
  readonly maxR: number;
  readonly compact: boolean;
  readonly isReadOnlyCompact: boolean;
  readonly isDark: boolean;
  readonly baseHex: string;
  readonly palette: readonly PetalStepColorStop[];
  readonly highlightColors: readonly string[];
  readonly isDimmed: boolean;
  readonly transitionStyleObj: { readonly transition: string } | undefined;
}

/** 单个透明交互扇区热区子组件入参 */
interface SectorHitWedgeProps {
  readonly abilityId: AbilityId;
  readonly displayName: string;
  readonly score: number;
  readonly hitWedgePoints: string;
  readonly isInteractive: boolean;
  readonly compact: boolean;
  readonly isSelected: boolean;
  readonly onHoverEnter: (abilityId: AbilityId) => void;
  readonly onHoverLeave: (abilityId: AbilityId) => void;
  readonly onActivate: (abilityId: AbilityId) => void;
  readonly onKeyDown: (
    event: KeyboardEvent<SVGGElement>,
    abilityId: AbilityId,
  ) => void;
}

/** 单个外圈能力文字与分值标签子组件入参 */
interface SectorLabelItemProps {
  readonly abilityId: AbilityId;
  readonly displayName: string;
  readonly score: number;
  readonly transform: string;
  readonly textAnchor: 'start' | 'middle' | 'end';
  readonly nameOffsetY: number;
  readonly scoreOffsetY: number;
  readonly isFocused: boolean;
  readonly isMicroFocus: boolean;
  readonly isInteractive: boolean;
  readonly language: 'zh' | 'en';
  readonly brandAccentColor: string;
  readonly labelPrimaryColor: string;
  readonly labelSecondaryColor: string;
  readonly pillStrokeColor: string;
  readonly transitionStyle: string | undefined;
  readonly onHoverEnter: (abilityId: AbilityId) => void;
  readonly onHoverLeave: (abilityId: AbilityId) => void;
  readonly onActivate: (abilityId: AbilityId) => void;
}

/**
 * 数值钳制辅助：确保分值合法落在 [0, 10] 区间内
 */
function clampScore(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 0;
  }
  return Math.min(Math.max(raw, 0), 10);
}

/** 将闭合多边形顶点序列编码为 SVG <path> 子路径指令 M x0,y0 L x1,y1 ... Z */
function ringPointsToPathD(points: readonly Point2D[]): string {
  const len = points.length;
  if (len === 0) {
    return '';
  }
  let d = '';
  for (let i = 0; i < len; i += 1) {
    const pt = points[i]!;
    const rx = Math.round(pt.x * 1000) / 1000;
    const ry = Math.round(pt.y * 1000) / 1000;
    d += i === 0 ? `M${rx},${ry}` : `L${rx},${ry}`;
  }
  return `${d}Z`;
}

/**
 * 单扇区等腰梯形色阶渲染子组件（React.memo 隔离）
 * 移除内层冗余 <g> 包装并采用纯矢量双描边锋线替代高开销 SVG 高斯模糊滤镜
 */
const PetalSector = memo(function PetalSector({
  abilityId,
  sectorIndex,
  score,
  cx,
  cy,
  maxR,
  compact,
  isReadOnlyCompact,
  isDark,
  baseHex,
  palette,
  highlightColors,
  isDimmed,
  transitionStyleObj,
}: PetalSectorProps) {
  const trapezoids = useMemo(
    () =>
      computePetalTrapezoids(
        cx,
        cy,
        maxR,
        sectorIndex,
        score,
        compact ? COMPACT_INSETS : DEFAULT_INSETS,
      ),
    [compact, cx, cy, maxR, score, sectorIndex],
  );

  if (trapezoids.length === 0) {
    if (isReadOnlyCompact && !isDimmed) {
      return null;
    }
    return (
      <g
        data-testid={`petal-group-${abilityId}`}
        opacity={isDimmed ? 0.64 : 1}
        style={transitionStyleObj}
      />
    );
  }

  const outermostTrap = trapezoids[trapezoids.length - 1]!;
  const highlightIdx = Math.max(0, Math.min(9, trapezoids.length - 1));
  const highlightColor = highlightColors[highlightIdx] ?? baseHex;

  const content = (
    <>
      {trapezoids.map((trap) => {
        const colorStop = palette[trap.step - 1] ?? palette[9];
        const fillRgba = colorStop ? colorStop.rgba : baseHex;
        return (
          <polygon
            key={trap.step}
            data-testid={`petal-step-${abilityId}-${trap.step}`}
            points={trap.svgPoints}
            fill={fillRgba}
            style={transitionStyleObj}
          />
        );
      })}
      {/* 暗夜主题纯矢量双描边柔光底衬线（零 SVG 高斯滤镜光栅化开销） */}
      {isDark && !isReadOnlyCompact && (
        <line
          x1={outermostTrap.outerChord[0].x}
          y1={outermostTrap.outerChord[0].y}
          x2={outermostTrap.outerChord[1].x}
          y2={outermostTrap.outerChord[1].y}
          stroke={highlightColor}
          strokeOpacity={0.32}
          strokeWidth={compact ? 3.2 : 4.6}
          strokeLinecap="round"
          pointerEvents="none"
        />
      )}
      {/* 最外阶清晰切面高亮弦 */}
      <line
        data-testid={`petal-outer-chord-${abilityId}`}
        x1={outermostTrap.outerChord[0].x}
        y1={outermostTrap.outerChord[0].y}
        x2={outermostTrap.outerChord[1].x}
        y2={outermostTrap.outerChord[1].y}
        stroke={highlightColor}
        strokeWidth={compact ? 1.15 : 1.55}
        strokeLinecap="round"
      />
    </>
  );

  // 只读紧凑缩略轮在无聚焦变暗时采用扁平片段输出，进一步压降缩略图 SVG 节点数
  if (isReadOnlyCompact && !isDimmed) {
    return content;
  }

  return (
    <g
      data-testid={`petal-group-${abilityId}`}
      opacity={isDimmed ? 0.64 : 1}
      style={transitionStyleObj}
    >
      {content}
    </g>
  );
});

/**
 * 单扇区透明交互热区子组件（React.memo 隔离，单瓣分值变动时其余 11 个热区零重绘）
 */
const SectorHitWedge = memo(function SectorHitWedge({
  abilityId,
  displayName,
  score,
  hitWedgePoints,
  isInteractive,
  compact,
  isSelected,
  onHoverEnter,
  onHoverLeave,
  onActivate,
  onKeyDown,
}: SectorHitWedgeProps) {
  return (
    <g
      data-testid={`wheel-sector-${abilityId}`}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive && !compact ? 0 : undefined}
      aria-label={`${displayName} ${score.toFixed(1)}`}
      aria-pressed={isInteractive ? isSelected : undefined}
      onMouseEnter={() => onHoverEnter(abilityId)}
      onMouseLeave={() => onHoverLeave(abilityId)}
      onClick={() => onActivate(abilityId)}
      onKeyDown={(e) => onKeyDown(e, abilityId)}
      style={{ cursor: isInteractive ? 'pointer' : 'default' }}
    >
      <polygon points={hitWedgePoints} fill="transparent" />
    </g>
  );
});

/**
 * 单扇区外圈文字标签与等宽分值子组件（React.memo 隔离，单瓣拖拽时其余 11 项文字标签零重绘）
 */
const SectorLabelItem = memo(function SectorLabelItem({
  abilityId,
  displayName,
  score,
  transform,
  textAnchor,
  nameOffsetY,
  scoreOffsetY,
  isFocused,
  isMicroFocus,
  isInteractive,
  language,
  brandAccentColor,
  labelPrimaryColor,
  labelSecondaryColor,
  pillStrokeColor,
  transitionStyle,
  onHoverEnter,
  onHoverLeave,
  onActivate,
}: SectorLabelItemProps) {
  return (
    <g
      data-testid={`wheel-label-${abilityId}`}
      transform={transform}
      onMouseEnter={() => onHoverEnter(abilityId)}
      onMouseLeave={() => onHoverLeave(abilityId)}
      onClick={() => onActivate(abilityId)}
      style={{
        cursor: isInteractive ? 'pointer' : 'default',
        transition: transitionStyle,
      }}
    >
      {/* 第一行：能力名称 + 可选本周期微焦点印记 */}
      <text
        y={nameOffsetY}
        textAnchor={textAnchor}
        fill={isFocused ? brandAccentColor : labelPrimaryColor}
        fontSize={language === 'en' ? 11 : 12.5}
        fontWeight={isFocused || isMicroFocus ? 600 : 500}
        style={{
          fontFamily:
            "var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', sans-serif)",
        }}
      >
        {isMicroFocus && textAnchor !== 'end' && (
          <tspan
            data-testid={`micro-focus-badge-${abilityId}`}
            fill={brandAccentColor}
          >
            {'◆ '}
          </tspan>
        )}
        {displayName}
        {isMicroFocus && textAnchor === 'end' && (
          <tspan
            data-testid={`micro-focus-badge-${abilityId}`}
            fill={brandAccentColor}
          >
            {' ◆'}
          </tspan>
        )}
      </text>

      {/* 第二行：几何等宽 tabular-nums 分值 */}
      <text
        y={scoreOffsetY}
        textAnchor={textAnchor}
        fill={isFocused ? pillStrokeColor : labelSecondaryColor}
        fontSize={11.5}
        fontWeight={isFocused ? 700 : 600}
        style={{
          fontFamily:
            "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)",
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {score.toFixed(1)}
      </text>
    </g>
  );
});

/**
 * Ultimate Wheel v2 交互式正十二边形飞盘之轮核心矢量组件（React.memo）
 * 支持 10 阶等腰梯形 OKLCH 色带模式（stepped）、经典多边形模式（polygon）、
 * 历史灰阶虚线叠影对比、单瓣悬停/点击聚焦、微焦点印记与超轻量紧凑缩略态。
 */
export const UltimateWheelChart = memo(function UltimateWheelChart({
  scores,
  comparisonScores,
  theme,
  styleMode = 'stepped',
  isDark = false,
  selectedAbilityId = null,
  onSelectAbility,
  microFocusIds,
  compact = false,
  animated = true,
  language = 'zh',
  abilities,
  size,
  className = '',
}: UltimateWheelChartProps) {
  // 生成组件实例级唯一 SVG 渐变 ID，防止同页多轮并存时产生引用冲突
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const polyGradId = `uw-poly-grad-${rawUid}`;

  const [hoveredId, setHoveredId] = useState<AbilityId | null>(null);

  const isInteractive = typeof onSelectAbility === 'function';
  const isReadOnlyCompact = compact && !isInteractive;

  // 优先使用外部注入的 12 项能力定义，否则使用内置标准顺时针定义
  const resolvedAbilities = useMemo(
    () =>
      abilities && abilities.length === 12 ? abilities : DEFAULT_WHEEL_ABILITIES,
    [abilities],
  );

  const microFocusSet = useMemo(
    () => new Set<string>(microFocusIds ?? []),
    [microFocusIds],
  );

  // 画布基准几何参数：紧凑态放大轮体占比并隐藏外圈文字，标准态预留充裕外圈排版呼吸带
  const viewSize = size ?? (compact ? 220 : 520);
  const cx = viewSize / 2;
  const cy = viewSize / 2;
  const maxR = compact
    ? viewSize * 0.43
    : viewSize * (language === 'en' ? 0.295 : 0.315);

  // 预计算 10 层同心正十二边形网格与外圈排版锚点（完全独立于 scores 与 hoveredId）
  const rings = useMemo(
    () => computeAllDodecagonRings(cx, cy, maxR, 10),
    [cx, cy, maxR],
  );
  const outerRingPoints = useMemo(
    () => rings[rings.length - 1]?.points ?? [],
    [rings],
  );
  const labelLayoutList = useMemo(() => {
    if (compact) {
      return [];
    }
    const anchors = computeWheelLabelAnchors(cx, cy, maxR, 1.16, 0.68);
    return anchors.map((anchor) => {
      let nameOffsetY = -5;
      let scoreOffsetY = 11;
      if (anchor.verticalAlign === 'bottom') {
        nameOffsetY = -17;
        scoreOffsetY = -1;
      } else if (anchor.verticalAlign === 'top') {
        nameOffsetY = 9;
        scoreOffsetY = 25;
      }
      return {
        textAnchor: anchor.textAnchor,
        nameOffsetY,
        scoreOffsetY,
        transform: `translate(${Math.round(anchor.x * 100) / 100}, ${Math.round(anchor.y * 100) / 100})`,
      };
    });
  }, [compact, cx, cy, maxR]);

  // 只读紧凑缩略态合并蛛网双 <path> 数据（将 10 层同心环 + 12 条轴线压缩为 2 个 <path> 节点）
  const compactGridPaths = useMemo(() => {
    if (!isReadOnlyCompact || rings.length === 0) {
      return null;
    }
    const outerRing = rings[rings.length - 1]!;
    const outerPathD = ringPointsToPathD(outerRing.points);

    let innerAndSpokesD = '';
    for (let i = 0; i < rings.length - 1; i += 1) {
      innerAndSpokesD += ringPointsToPathD(rings[i]!.points);
    }
    const rCx = Math.round(cx * 1000) / 1000;
    const rCy = Math.round(cy * 1000) / 1000;
    for (let s = 0; s < outerRing.points.length; s += 1) {
      const pt = outerRing.points[s]!;
      const rx = Math.round(pt.x * 1000) / 1000;
      const ry = Math.round(pt.y * 1000) / 1000;
      innerAndSpokesD += `M${rCx},${rCy}L${rx},${ry}`;
    }

    return { outerPathD, innerAndSpokesD };
  }, [cx, cy, isReadOnlyCompact, rings]);

  // 预计算与分值无关的 12 扇区静态色带、每阶锋线高亮色与热区几何（修改单个分值或悬停时零重算）
  const sectorStaticList = useMemo<readonly SectorStaticMeta[]>(() => {
    return resolvedAbilities.map((ability, index) => {
      const baseHex = getThemeCategoryHex(theme, ability.category);
      const { siblingIndex, siblingTotal } = getAbilitySiblingPosition(
        resolvedAbilities,
        ability,
      );
      const palette = generatePetalStepPalette(
        baseHex,
        siblingIndex,
        siblingTotal,
        isDark,
      );
      const highlightColors = palette.map((stop) =>
        oklchToRgba(
          {
            l: Math.min(0.95, stop.oklch.l + (isDark ? 0.08 : 0.03)),
            c: stop.oklch.c * 1.05,
            h: stop.oklch.h,
          },
          isDark ? 0.98 : 0.95,
        ),
      );
      const hitWedge = computeSectorWedgePoints(cx, cy, maxR * 1.03, index);
      const focusTint = oklchToRgba(
        hexToOklch(baseHex),
        isDark ? 0.14 : 0.1,
      );

      return {
        ability,
        index,
        baseHex,
        palette,
        highlightColors,
        focusTint,
        hitWedgePoints: pointsToSvgString(hitWedge),
        pillStrokeColor: palette[7]?.hex ?? baseHex,
      };
    });
  }, [cx, cy, isDark, maxR, resolvedAbilities, theme]);

  // 经典多边形模式坐标与顶点（仅在 polygon 模式下按需计算）
  const radarPolygonPoints = useMemo(
    () =>
      styleMode === 'polygon'
        ? computeRadarPolygonPoints(cx, cy, maxR, scores, resolvedAbilities)
        : [],
    [cx, cy, maxR, resolvedAbilities, scores, styleMode],
  );
  const radarPolygonSvgString = useMemo(
    () =>
      styleMode === 'polygon' ? pointsToSvgString(radarPolygonPoints) : '',
    [radarPolygonPoints, styleMode],
  );

  // 可选历史对比评估灰阶虚线轮廓坐标
  const comparisonPolygonData = useMemo(() => {
    if (!comparisonScores) {
      return null;
    }
    const pts = computeRadarPolygonPoints(
      cx,
      cy,
      maxR,
      comparisonScores,
      resolvedAbilities,
    );
    return {
      points: pts,
      svgPoints: pointsToSvgString(pts),
    };
  }, [comparisonScores, cx, cy, maxR, resolvedAbilities]);

  const focusedId = hoveredId ?? selectedAbilityId ?? null;
  const focusedMeta = useMemo(
    () =>
      focusedId !== null
        ? (sectorStaticList.find((item) => item.ability.id === focusedId) ??
          null)
        : null,
    [focusedId, sectorStaticList],
  );

  // 网格与文字配色语义（严格避开纯黑 #000000 与高饱和蓝紫，契合昼省·夜芒设计系统）
  const gridBaseStroke = isDark
    ? 'rgba(237, 241, 247, 0.075)'
    : 'rgba(23, 24, 26, 0.075)';
  const gridAccentStroke = isDark
    ? 'rgba(237, 241, 247, 0.20)'
    : 'rgba(23, 24, 26, 0.17)';
  const spokeStroke = isDark
    ? 'rgba(237, 241, 247, 0.09)'
    : 'rgba(23, 24, 26, 0.085)';
  const labelPrimaryColor = isDark ? '#EDF1F7' : '#17181A';
  const labelSecondaryColor = isDark ? '#93A0B8' : '#5A5E66';
  const brandAccentColor = isDark ? '#58B8AC' : '#2F504C';

  const transitionStyle = animated
    ? ANIMATED_TRANSITION_STYLE.transition
    : undefined;
  const transitionStyleObj = animated ? ANIMATED_TRANSITION_STYLE : undefined;

  const handleHoverEnter = useCallback((abilityId: AbilityId): void => {
    setHoveredId(abilityId);
  }, []);

  const handleHoverLeave = useCallback((abilityId: AbilityId): void => {
    setHoveredId((prev) => (prev === abilityId ? null : prev));
  }, []);

  const handleSectorActivate = useCallback(
    (abilityId: AbilityId): void => {
      if (onSelectAbility) {
        onSelectAbility(abilityId);
      }
    },
    [onSelectAbility],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<SVGGElement>, abilityId: AbilityId): void => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (onSelectAbility) {
          onSelectAbility(abilityId);
        }
      }
    },
    [onSelectAbility],
  );

  return (
    <svg
      data-testid="ultimate-wheel-chart"
      data-style-mode={styleMode}
      data-compact={compact ? 'true' : 'false'}
      viewBox={`0 0 ${viewSize} ${viewSize}`}
      width="100%"
      height="100%"
      role="img"
      aria-label={
        language === 'zh'
          ? 'Ultimate Wheel 正十二边形飞盘能力之轮'
          : 'Ultimate Wheel Dodecagon Capability Chart'
      }
      className={`select-none overflow-visible ${className}`.trim()}
      style={{ maxWidth: size ? `${size}px` : undefined }}
    >
      {styleMode === 'polygon' && (
        <defs>
          {/* 经典多边形模式径向半透明填充渐变 */}
          <radialGradient id={polyGradId} cx="50%" cy="50%" r="55%">
            <stop
              offset="0%"
              stopColor={theme.awarenessColor}
              stopOpacity={isDark ? '0.18' : '0.16'}
            />
            <stop
              offset="65%"
              stopColor={theme.athleticismColor}
              stopOpacity={isDark ? '0.34' : '0.28'}
            />
            <stop
              offset="100%"
              stopColor={theme.techniqueColor}
              stopOpacity={isDark ? '0.48' : '0.40'}
            />
          </radialGradient>
        </defs>
      )}

      {/* 1. 十层同心正十二边形直线蛛网与十二条辐射轴线 */}
      <g data-testid="wheel-grid">
        {compactGridPaths ? (
          <>
            <path
              d={compactGridPaths.outerPathD}
              fill={
                isDark
                  ? 'rgba(18, 23, 34, 0.36)'
                  : 'rgba(255, 255, 255, 0.42)'
              }
              stroke={gridAccentStroke}
              strokeWidth={1.25}
            />
            <path
              d={compactGridPaths.innerAndSpokesD}
              fill="none"
              stroke={gridBaseStroke}
              strokeWidth={0.75}
            />
          </>
        ) : (
          <>
            {rings.map((ring) => {
              const isMajorRing = ring.step === 5 || ring.step === 10;
              return (
                <polygon
                  key={ring.step}
                  data-testid={`dodecagon-ring-${ring.step}`}
                  points={ring.svgPoints}
                  fill={
                    ring.step === 10
                      ? isDark
                        ? 'rgba(18, 23, 34, 0.36)'
                        : 'rgba(255, 255, 255, 0.42)'
                      : 'none'
                  }
                  stroke={isMajorRing ? gridAccentStroke : gridBaseStroke}
                  strokeWidth={
                    ring.step === 10 ? 1.25 : ring.step === 5 ? 1.05 : 0.75
                  }
                  strokeDasharray={ring.step === 5 ? '3 2.5' : undefined}
                />
              );
            })}

            {outerRingPoints.map((pt, spokeIdx) => (
              <line
                key={spokeIdx}
                data-testid={`wheel-spoke-${spokeIdx}`}
                x1={cx}
                y1={cy}
                x2={pt.x}
                y2={pt.y}
                stroke={spokeStroke}
                strokeWidth={0.75}
              />
            ))}
          </>
        )}
      </g>

      {/* 2. 扇区聚焦底衬层（当选中或悬停某扇区时浮现温润扇形光晕） */}
      {(!isReadOnlyCompact || focusedMeta !== null) && (
        <g data-testid="wheel-focus-underlay">
          {focusedMeta && (
            <polygon
              key={focusedMeta.ability.id}
              data-testid={`sector-focus-highlight-${focusedMeta.ability.id}`}
              points={focusedMeta.hitWedgePoints}
              fill={focusedMeta.focusTint}
              stroke={brandAccentColor}
              strokeOpacity={0.35}
              strokeWidth={1}
              style={transitionStyleObj}
            />
          )}
        </g>
      )}

      {/* 3. 可选历史评估对比层（底层灰阶虚线十二边形轮廓） */}
      {comparisonPolygonData && (
        <g data-testid="wheel-comparison-layer" pointerEvents="none">
          <polygon
            data-testid="wheel-comparison-polygon"
            points={comparisonPolygonData.svgPoints}
            fill={
              isDark
                ? 'rgba(147, 160, 184, 0.09)'
                : 'rgba(90, 94, 102, 0.07)'
            }
            stroke={
              isDark
                ? 'rgba(182, 194, 214, 0.64)'
                : 'rgba(90, 94, 102, 0.56)'
            }
            strokeWidth={compact ? 1.2 : 1.65}
            strokeDasharray={compact ? '3.5 2.5' : '5.5 4'}
            strokeLinejoin="round"
          />
          {!compact &&
            comparisonPolygonData.points.map((pt, idx) => {
              const ability = resolvedAbilities[idx];
              const compScore = ability
                ? clampScore(comparisonScores?.[ability.id])
                : 0;
              if (compScore <= 0) {
                return null;
              }
              return (
                <circle
                  key={ability?.id ?? idx}
                  cx={pt.x}
                  cy={pt.y}
                  r={2.2}
                  fill={isDark ? '#93A0B8' : '#5A5E66'}
                  fillOpacity={0.75}
                />
              );
            })}
        </g>
      )}

      {/* 4A. 等腰梯形 10 阶色带渲染模式（默认） */}
      {styleMode === 'stepped' && (
        <g data-testid="wheel-stepped-layer">
          {sectorStaticList.map((meta) => {
            const score = clampScore(scores[meta.ability.id]);
            const isDimmed =
              focusedId !== null && focusedId !== meta.ability.id;
            return (
              <PetalSector
                key={meta.ability.id}
                abilityId={meta.ability.id}
                sectorIndex={meta.index}
                score={score}
                cx={cx}
                cy={cy}
                maxR={maxR}
                compact={compact}
                isReadOnlyCompact={isReadOnlyCompact}
                isDark={isDark}
                baseHex={meta.baseHex}
                palette={meta.palette}
                highlightColors={meta.highlightColors}
                isDimmed={isDimmed}
                transitionStyleObj={transitionStyleObj}
              />
            );
          })}
        </g>
      )}

      {/* 4B. 经典闭合多边形连线渲染模式（纯矢量双描边柔光，零 SVG 滤镜） */}
      {styleMode === 'polygon' && (
        <g data-testid="wheel-polygon-layer">
          {isDark && (
            <polygon
              points={radarPolygonSvgString}
              fill="none"
              stroke={brandAccentColor}
              strokeOpacity={0.28}
              strokeWidth={compact ? 3.8 : 5.4}
              strokeLinejoin="round"
              pointerEvents="none"
            />
          )}
          <polygon
            data-testid="wheel-radar-polygon"
            points={radarPolygonSvgString}
            fill={`url(#${polyGradId})`}
            stroke={brandAccentColor}
            strokeWidth={compact ? 1.5 : 2.1}
            strokeLinejoin="round"
            style={transitionStyleObj}
          />
          {radarPolygonPoints.map((pt, idx) => {
            const meta = sectorStaticList[idx];
            if (!meta) {
              return null;
            }
            const isFocused = focusedId === meta.ability.id;
            const vertexHex = meta.palette[8]?.hex ?? meta.baseHex;
            return (
              <circle
                key={meta.ability.id}
                data-testid={`polygon-vertex-${meta.ability.id}`}
                cx={pt.x}
                cy={pt.y}
                r={compact ? 2.4 : isFocused ? 5.2 : 3.8}
                fill={vertexHex}
                stroke={isDark ? '#121722' : '#FFFFFF'}
                strokeWidth={compact ? 1 : 1.5}
                style={transitionStyleObj}
              />
            );
          })}
        </g>
      )}

      {/* 5. 中心正十二边形精密轴心印记 */}
      <circle
        cx={cx}
        cy={cy}
        r={compact ? 2 : 3}
        fill={isDark ? '#182030' : '#F0EDE6'}
        stroke={gridAccentStroke}
        strokeWidth={1}
        pointerEvents="none"
      />

      {/* 6. 全扇区透明交互热区层（只读紧凑缩略态跳过，省去 25 个无交互 SVG 节点） */}
      {!isReadOnlyCompact && (
        <g data-testid="wheel-hit-layer">
          {sectorStaticList.map((meta) => (
            <SectorHitWedge
              key={meta.ability.id}
              abilityId={meta.ability.id}
              displayName={
                language === 'zh' ? meta.ability.nameZh : meta.ability.nameEn
              }
              score={clampScore(scores[meta.ability.id])}
              hitWedgePoints={meta.hitWedgePoints}
              isInteractive={isInteractive}
              compact={compact}
              isSelected={selectedAbilityId === meta.ability.id}
              onHoverEnter={handleHoverEnter}
              onHoverLeave={handleHoverLeave}
              onActivate={handleSectorActivate}
              onKeyDown={handleKeyDown}
            />
          ))}
        </g>
      )}

      {/* 7. 外圈 1.16 * R 无遮挡能力标签、等宽分值与微焦点印记（非紧凑态展示） */}
      {!compact && (
        <g data-testid="wheel-labels-layer">
          {sectorStaticList.map((meta, idx) => {
            const layout = labelLayoutList[idx];
            if (!layout) {
              return null;
            }
            return (
              <SectorLabelItem
                key={meta.ability.id}
                abilityId={meta.ability.id}
                displayName={
                  language === 'zh' ? meta.ability.nameZh : meta.ability.nameEn
                }
                score={clampScore(scores[meta.ability.id])}
                transform={layout.transform}
                textAnchor={layout.textAnchor}
                nameOffsetY={layout.nameOffsetY}
                scoreOffsetY={layout.scoreOffsetY}
                isFocused={focusedId === meta.ability.id}
                isMicroFocus={microFocusSet.has(meta.ability.id)}
                isInteractive={isInteractive}
                language={language}
                brandAccentColor={brandAccentColor}
                labelPrimaryColor={labelPrimaryColor}
                labelSecondaryColor={labelSecondaryColor}
                pillStrokeColor={meta.pillStrokeColor}
                transitionStyle={transitionStyle}
                onHoverEnter={handleHoverEnter}
                onHoverLeave={handleHoverLeave}
                onActivate={handleSectorActivate}
              />
            );
          })}
        </g>
      )}
    </svg>
  );
});

export default UltimateWheelChart;
