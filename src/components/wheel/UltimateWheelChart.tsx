import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import type { AbilityId, UltimateWheelChartProps } from '../../types/domain';
import {
  generatePetalStepPalette,
  getThemeCategoryHex,
  hexToOklch,
  oklchToRgba,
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
} from '../../lib/wheelGeometry';

/**
 * 数值钳制辅助：确保分值合法落在 [0, 10] 区间内
 */
function clampScore(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 0;
  }
  return Math.min(Math.max(raw, 0), 10);
}

/**
 * Ultimate Wheel v2 交互式正十二边形飞盘之轮核心矢量组件
 * 支持 10 阶等腰梯形 OKLCH 色带模式（stepped）、经典多边形模式（polygon）、
 * 历史灰阶虚线叠影对比、单瓣悬停/点击聚焦、微焦点印记与紧凑缩略态。
 */
export function UltimateWheelChart({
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
  // 生成组件实例级唯一 SVG 滤镜/渐变 ID，防止同页多轮并存时产生引用冲突
  const rawUid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const glowFilterId = `uw-petal-glow-${rawUid}`;
  const polyGradId = `uw-poly-grad-${rawUid}`;

  const [hoveredId, setHoveredId] = useState<AbilityId | null>(null);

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

  // 预计算 10 层同心正十二边形网格与外圈排版锚点
  const rings = useMemo(
    () => computeAllDodecagonRings(cx, cy, maxR, 10),
    [cx, cy, maxR],
  );
  const outerRingPoints = useMemo(
    () => rings[rings.length - 1]?.points ?? [],
    [rings],
  );
  const labelAnchors = useMemo(
    () => computeWheelLabelAnchors(cx, cy, maxR, 1.16, 0.68),
    [cx, cy, maxR],
  );

  // 预计算 12 个扇区的色阶面板、梯形路径及命中热区
  const sectorRenderItems = useMemo(() => {
    const insetConfig = compact
      ? { normalInset: 0.45, radialInset: 0.35 }
      : { normalInset: 0.8, radialInset: 0.6 };

    return resolvedAbilities.map((ability, index) => {
      const score = clampScore(scores[ability.id]);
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
      const trapezoids = computePetalTrapezoids(
        cx,
        cy,
        maxR,
        index,
        score,
        insetConfig,
      );
      const hitWedge = computeSectorWedgePoints(cx, cy, maxR * 1.03, index);

      // 最外阶高亮弦颜色：使用更高不透明度与微提亮明度突出切面锋线
      const outerStop =
        palette[Math.max(0, Math.min(9, trapezoids.length - 1))] ?? palette[9];
      const highlightColor = outerStop
        ? oklchToRgba(
            {
              l: Math.min(0.95, outerStop.oklch.l + (isDark ? 0.08 : 0.03)),
              c: outerStop.oklch.c * 1.05,
              h: outerStop.oklch.h,
            },
            isDark ? 0.98 : 0.95,
          )
        : baseHex;

      const focusTint = oklchToRgba(
        hexToOklch(baseHex),
        isDark ? 0.14 : 0.1,
      );

      return {
        ability,
        index,
        score,
        baseHex,
        palette,
        trapezoids,
        hitWedgePoints: pointsToSvgString(hitWedge),
        highlightColor,
        focusTint,
      };
    });
  }, [compact, cx, cy, isDark, maxR, resolvedAbilities, scores, theme]);

  // 经典多边形模式坐标与顶点
  const radarPolygonPoints = useMemo(
    () => computeRadarPolygonPoints(cx, cy, maxR, scores, resolvedAbilities),
    [cx, cy, maxR, resolvedAbilities, scores],
  );
  const radarPolygonSvgString = useMemo(
    () => pointsToSvgString(radarPolygonPoints),
    [radarPolygonPoints],
  );

  // 可选历史对比评估灰阶虚线轮廓坐标
  const comparisonPolygonPoints = useMemo(() => {
    if (!comparisonScores) {
      return null;
    }
    return computeRadarPolygonPoints(
      cx,
      cy,
      maxR,
      comparisonScores,
      resolvedAbilities,
    );
  }, [comparisonScores, cx, cy, maxR, resolvedAbilities]);

  const focusedId = hoveredId ?? selectedAbilityId ?? null;
  const isInteractive = typeof onSelectAbility === 'function';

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
    ? 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
    : undefined;

  const handleSectorActivate = (abilityId: AbilityId): void => {
    if (onSelectAbility) {
      onSelectAbility(abilityId);
    }
  };

  const handleKeyDown = (
    event: KeyboardEvent<SVGGElement>,
    abilityId: AbilityId,
  ): void => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      handleSectorActivate(abilityId);
    }
  };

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
      <defs>
        {/* 暗夜主题最外阶锋线柔和发光滤镜 */}
        <filter
          id={glowFilterId}
          x="-25%"
          y="-25%"
          width="150%"
          height="150%"
        >
          <feDropShadow
            dx="0"
            dy="0"
            stdDeviation={compact ? '1.6' : '2.8'}
            floodColor="#58B8AC"
            floodOpacity="0.48"
          />
        </filter>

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

      {/* 1. 十层同心正十二边形直线蛛网与十二条辐射轴线 */}
      <g data-testid="wheel-grid">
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
      </g>

      {/* 2. 扇区聚焦底衬层（当选中或悬停某扇区时浮现温润扇形光晕） */}
      <g data-testid="wheel-focus-underlay">
        {sectorRenderItems.map((item) => {
          const isFocused = focusedId === item.ability.id;
          if (!isFocused) {
            return null;
          }
          return (
            <polygon
              key={item.ability.id}
              data-testid={`sector-focus-highlight-${item.ability.id}`}
              points={item.hitWedgePoints}
              fill={item.focusTint}
              stroke={brandAccentColor}
              strokeOpacity={0.35}
              strokeWidth={1}
              style={{ transition: transitionStyle }}
            />
          );
        })}
      </g>

      {/* 3. 可选历史评估对比层（底层灰阶虚线十二边形轮廓） */}
      {comparisonPolygonPoints && (
        <g data-testid="wheel-comparison-layer" pointerEvents="none">
          <polygon
            data-testid="wheel-comparison-polygon"
            points={pointsToSvgString(comparisonPolygonPoints)}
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
            comparisonPolygonPoints.map((pt, idx) => {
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
          {sectorRenderItems.map((item) => {
            const isDimmed =
              focusedId !== null && focusedId !== item.ability.id;
            const lastTrapIndex = item.trapezoids.length - 1;

            return (
              <g
                key={item.ability.id}
                data-testid={`petal-group-${item.ability.id}`}
                opacity={isDimmed ? 0.64 : 1}
                style={{ transition: transitionStyle }}
              >
                {item.trapezoids.map((trap, trapIdx) => {
                  const colorStop =
                    item.palette[trap.step - 1] ?? item.palette[9];
                  const fillRgba = colorStop ? colorStop.rgba : item.baseHex;
                  const isOutermost = trapIdx === lastTrapIndex;

                  return (
                    <g key={trap.step}>
                      <polygon
                        data-testid={`petal-step-${item.ability.id}-${trap.step}`}
                        points={trap.svgPoints}
                        fill={fillRgba}
                        style={{ transition: transitionStyle }}
                      />
                      {isOutermost && (
                        <line
                          data-testid={`petal-outer-chord-${item.ability.id}`}
                          x1={trap.outerChord[0].x}
                          y1={trap.outerChord[0].y}
                          x2={trap.outerChord[1].x}
                          y2={trap.outerChord[1].y}
                          stroke={item.highlightColor}
                          strokeWidth={compact ? 1.15 : 1.55}
                          strokeLinecap="round"
                          filter={
                            isDark ? `url(#${glowFilterId})` : undefined
                          }
                        />
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </g>
      )}

      {/* 4B. 经典闭合多边形连线渲染模式 */}
      {styleMode === 'polygon' && (
        <g data-testid="wheel-polygon-layer">
          <polygon
            data-testid="wheel-radar-polygon"
            points={radarPolygonSvgString}
            fill={`url(#${polyGradId})`}
            stroke={brandAccentColor}
            strokeWidth={compact ? 1.5 : 2.1}
            strokeLinejoin="round"
            filter={isDark ? `url(#${glowFilterId})` : undefined}
            style={{ transition: transitionStyle }}
          />
          {radarPolygonPoints.map((pt, idx) => {
            const item = sectorRenderItems[idx];
            if (!item) {
              return null;
            }
            const isFocused = focusedId === item.ability.id;
            const vertexHex = item.palette[8]?.hex ?? item.baseHex;
            return (
              <circle
                key={item.ability.id}
                data-testid={`polygon-vertex-${item.ability.id}`}
                cx={pt.x}
                cy={pt.y}
                r={compact ? 2.4 : isFocused ? 5.2 : 3.8}
                fill={vertexHex}
                stroke={isDark ? '#121722' : '#FFFFFF'}
                strokeWidth={compact ? 1 : 1.5}
                style={{ transition: transitionStyle }}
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

      {/* 6. 全扇区透明交互热区层（即使某项为 0 分也能顺畅悬停与点击选中） */}
      <g data-testid="wheel-hit-layer">
        {sectorRenderItems.map((item) => {
          const displayName =
            language === 'zh' ? item.ability.nameZh : item.ability.nameEn;
          const isSelected = selectedAbilityId === item.ability.id;

          return (
            <g
              key={item.ability.id}
              data-testid={`wheel-sector-${item.ability.id}`}
              role={isInteractive ? 'button' : undefined}
              tabIndex={isInteractive && !compact ? 0 : undefined}
              aria-label={`${displayName} ${item.score.toFixed(1)}`}
              aria-pressed={isInteractive ? isSelected : undefined}
              onMouseEnter={() => setHoveredId(item.ability.id)}
              onMouseLeave={() =>
                setHoveredId((prev) => (prev === item.ability.id ? null : prev))
              }
              onClick={() => handleSectorActivate(item.ability.id)}
              onKeyDown={(e) => handleKeyDown(e, item.ability.id)}
              style={{ cursor: isInteractive ? 'pointer' : 'default' }}
            >
              <polygon points={item.hitWedgePoints} fill="transparent" />
            </g>
          );
        })}
      </g>

      {/* 7. 外圈 1.16 * R 无遮挡能力标签、等宽分值与微焦点印记（非紧凑态展示） */}
      {!compact && (
        <g data-testid="wheel-labels-layer">
          {sectorRenderItems.map((item, idx) => {
            const anchor = labelAnchors[idx];
            if (!anchor) {
              return null;
            }

            const displayName =
              language === 'zh' ? item.ability.nameZh : item.ability.nameEn;
            const isFocused = focusedId === item.ability.id;
            const isMicroFocus = microFocusSet.has(item.ability.id);

            // 根据垂直对齐语义微调双行文本起始 Y 偏移，彻底避免与外圈第 10 环碰撞
            let nameOffsetY = -5;
            let scoreOffsetY = 11;
            if (anchor.verticalAlign === 'bottom') {
              nameOffsetY = -17;
              scoreOffsetY = -1;
            } else if (anchor.verticalAlign === 'top') {
              nameOffsetY = 9;
              scoreOffsetY = 25;
            }

            const pillStrokeColor =
              item.palette[7]?.hex ?? item.baseHex;

            return (
              <g
                key={item.ability.id}
                data-testid={`wheel-label-${item.ability.id}`}
                transform={`translate(${Number(anchor.x.toFixed(2))}, ${Number(anchor.y.toFixed(2))})`}
                onMouseEnter={() => setHoveredId(item.ability.id)}
                onMouseLeave={() =>
                  setHoveredId((prev) =>
                    prev === item.ability.id ? null : prev,
                  )
                }
                onClick={() => handleSectorActivate(item.ability.id)}
                style={{
                  cursor: isInteractive ? 'pointer' : 'default',
                  transition: transitionStyle,
                }}
              >
                {/* 第一行：能力名称 + 可选本周期微焦点印记 */}
                <text
                  y={nameOffsetY}
                  textAnchor={anchor.textAnchor}
                  fill={isFocused ? brandAccentColor : labelPrimaryColor}
                  fontSize={language === 'en' ? 11 : 12.5}
                  fontWeight={isFocused || isMicroFocus ? 600 : 500}
                  style={{
                    fontFamily:
                      "var(--font-sans, 'Plus Jakarta Sans', 'PingFang SC', sans-serif)",
                  }}
                >
                  {isMicroFocus && anchor.textAnchor !== 'end' && (
                    <tspan
                      data-testid={`micro-focus-badge-${item.ability.id}`}
                      fill={brandAccentColor}
                    >
                      {'◆ '}
                    </tspan>
                  )}
                  {displayName}
                  {isMicroFocus && anchor.textAnchor === 'end' && (
                    <tspan
                      data-testid={`micro-focus-badge-${item.ability.id}`}
                      fill={brandAccentColor}
                    >
                      {' ◆'}
                    </tspan>
                  )}
                </text>

                {/* 第二行：几何等宽 tabular-nums 分值 */}
                <text
                  y={scoreOffsetY}
                  textAnchor={anchor.textAnchor}
                  fill={isFocused ? pillStrokeColor : labelSecondaryColor}
                  fontSize={11.5}
                  fontWeight={isFocused ? 700 : 600}
                  style={{
                    fontFamily:
                      "var(--font-mono, 'JetBrains Mono', ui-monospace, monospace)",
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {item.score.toFixed(1)}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </svg>
  );
}

export default UltimateWheelChart;
