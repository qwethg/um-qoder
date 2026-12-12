import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { UltimateWheelChart } from '../src/components/wheel/UltimateWheelChart';
import {
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  computeCardAssessmentMetrics,
  renderShareCardToCanvas,
} from '../src/services/cardCanvasRenderer';
import type {
  AssessmentRecord,
  RadarThemeConfig,
  ShareCardTemplate,
} from '../src/types/domain';

/** 测试用标准四维雷达配色主题 */
const MOCK_THEME: RadarThemeConfig = {
  id: 'preset_1',
  name: '古雅石庭',
  nameEn: 'Stone Courtyard',
  isCustom: false,
  isDefault: true,
  athleticismColor: '#D97B48',
  awarenessColor: '#3D7A74',
  techniqueColor: '#4A7399',
  mindColor: '#8C6B9E',
};

/** 测试用 12 项评分样本（含 7.5 半阶、10 满分与 0 空扇区） */
const MOCK_SCORES: Record<string, number> = {
  running_jumping: 7.5,
  agility: 8.0,
  endurance: 6.5,
  spatial_awareness: 9.0,
  timing: 7.0,
  game_iq: 8.5,
  throwing: 10.0,
  catching: 8.0,
  marking: 6.0,
  defending: 0,
  teamwork: 9.0,
  mentality: 8.5,
};

describe('UltimateWheelChart - 正十二边形交互式 SVG 飞盘之轮组件', () => {
  it('默认 stepped 模式下正确渲染 10 层十二边形网格、阶梯等腰梯形与外圈 12 项标签', () => {
    render(<UltimateWheelChart scores={MOCK_SCORES} theme={MOCK_THEME} />);

    // 10 层同心正十二边形环 + 12 条辐射轴线全部就位
    for (let step = 1; step <= 10; step += 1) {
      expect(screen.getByTestId(`dodecagon-ring-${step}`)).toBeInTheDocument();
    }
    for (let spoke = 0; spoke < 12; spoke += 1) {
      expect(screen.getByTestId(`wheel-spoke-${spoke}`)).toBeInTheDocument();
    }

    // 跑跳 7.5 分应精确渲染 8 阶梯形（1..8）与最外阶高亮弦，不渲染第 9 阶
    for (let step = 1; step <= 8; step += 1) {
      expect(
        screen.getByTestId(`petal-step-running_jumping-${step}`),
      ).toBeInTheDocument();
    }
    expect(
      screen.queryByTestId('petal-step-running_jumping-9'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId('petal-outer-chord-running_jumping'),
    ).toBeInTheDocument();

    // 跟防 0 分不渲染任何彩色梯形
    expect(
      screen.queryByTestId('petal-step-defending-1'),
    ).not.toBeInTheDocument();

    // 外圈中文能力名与等宽分值均正常渲染
    expect(screen.getByText('跑跳')).toBeInTheDocument();
    expect(screen.getByText('接盘与读盘')).toBeInTheDocument();
    expect(screen.getByText('7.5')).toBeInTheDocument();
    expect(screen.getByText('10.0')).toBeInTheDocument();
  });

  it('切换至 styleMode="polygon" 时渲染闭合十二边形路径与 12 个顶点圆点', () => {
    render(
      <UltimateWheelChart
        scores={MOCK_SCORES}
        theme={MOCK_THEME}
        styleMode="polygon"
        isDark
      />,
    );

    expect(screen.getByTestId('wheel-polygon-layer')).toBeInTheDocument();
    expect(screen.getByTestId('wheel-radar-polygon')).toBeInTheDocument();
    expect(
      screen.queryByTestId('wheel-stepped-layer'),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId('polygon-vertex-running_jumping'),
    ).toBeInTheDocument();
    expect(screen.getByTestId('polygon-vertex-mentality')).toBeInTheDocument();
  });

  it('传入 comparisonScores 时叠加底层灰阶虚线历史轮廓层', () => {
    const baselineScores: Record<string, number> = {
      ...MOCK_SCORES,
      running_jumping: 5.5,
      defending: 4.5,
    };

    render(
      <UltimateWheelChart
        scores={MOCK_SCORES}
        comparisonScores={baselineScores}
        theme={MOCK_THEME}
      />,
    );

    const compLayer = screen.getByTestId('wheel-comparison-layer');
    const compPoly = screen.getByTestId('wheel-comparison-polygon');
    expect(compLayer).toBeInTheDocument();
    expect(compPoly).toHaveAttribute('stroke-dasharray');
  });

  it('点击扇区（含 0 分空扇区）或外圈标签均触发 onSelectAbility 并呈现选中聚焦态', () => {
    const handleSelect = vi.fn();

    render(
      <UltimateWheelChart
        scores={MOCK_SCORES}
        theme={MOCK_THEME}
        selectedAbilityId="throwing"
        onSelectAbility={handleSelect}
      />,
    );

    // 初始已选中传盘，应存在聚焦高亮底衬
    expect(
      screen.getByTestId('sector-focus-highlight-throwing'),
    ).toBeInTheDocument();

    // 点击 0 分空扇区（跟防 defending）依然能精准触发回调
    fireEvent.click(screen.getByTestId('wheel-sector-defending'));
    expect(handleSelect).toHaveBeenCalledWith('defending');

    // 点击外圈文字标签（跑跳）同样触发回调
    fireEvent.click(screen.getByText('跑跳'));
    expect(handleSelect).toHaveBeenCalledWith('running_jumping');
  });

  it('正确展示微焦点印记、英文双语标签以及 compact 紧凑无字缩略模式', () => {
    const { rerender } = render(
      <UltimateWheelChart
        scores={MOCK_SCORES}
        theme={MOCK_THEME}
        microFocusIds={['running_jumping', 'mentality']}
        language="en"
      />,
    );

    expect(screen.getByText('Running & Jumping')).toBeInTheDocument();
    expect(
      screen.getByTestId('micro-focus-badge-running_jumping'),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId('micro-focus-badge-mentality'),
    ).toBeInTheDocument();

    // 切换为 compact 紧凑模式时隐藏外圈文字标签，保持缩略轮干净清爽
    rerender(
      <UltimateWheelChart
        scores={MOCK_SCORES}
        theme={MOCK_THEME}
        compact
      />,
    );
    expect(screen.queryByTestId('wheel-labels-layer')).not.toBeInTheDocument();
  });
});

describe('cardCanvasRenderer - 1080×1440 球员卡指标计算与三大海报模板绘制', () => {
  it('自包含指标计算严格符合 Spec §4.2 总评 OVR 与圆融度 Balance % 公式', () => {
    const emptyMetrics = computeCardAssessmentMetrics({});
    expect(emptyMetrics.totalScore).toBe(0);
    expect(emptyMetrics.averageScore).toBe(0);
    expect(emptyMetrics.ovrScore).toBe(0);
    expect(emptyMetrics.balanceScore).toBe(0);

    const uniformScores: Record<string, number> = {
      running_jumping: 8.5,
      agility: 8.5,
      endurance: 8.5,
      spatial_awareness: 8.5,
      timing: 8.5,
      game_iq: 8.5,
      throwing: 8.5,
      catching: 8.5,
      marking: 8.5,
      defending: 8.5,
      teamwork: 8.5,
      mentality: 8.5,
    };
    const uniformMetrics = computeCardAssessmentMetrics(uniformScores);
    expect(uniformMetrics.totalScore).toBe(102);
    expect(uniformMetrics.averageScore).toBe(8.5);
    expect(uniformMetrics.ovrScore).toBe(85);
    expect(uniformMetrics.balanceScore).toBe(100);
    expect(uniformMetrics.pillarRatings.ATH).toBe(85);
  });

  it('三大高定海报模板均可在 1080×1440 Canvas 2D 上确定性完成绘制', async () => {
    const canvas = document.createElement('canvas');

    // 为 jsdom 构造最小完备的 CanvasRenderingContext2D 桩对象以验证全部绘制指令链路
    const mockGradient: CanvasGradient = {
      addColorStop: vi.fn(),
    };
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      strokeRect: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      arcTo: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      clip: vi.fn(),
      setLineDash: vi.fn(),
      fillText: vi.fn(),
      drawImage: vi.fn(),
      measureText: (text: string) => ({ width: text.length * 14 }) as TextMetrics,
      createLinearGradient: () => mockGradient,
      createRadialGradient: () => mockGradient,
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'butt',
      lineJoin: 'miter',
      shadowColor: '',
      shadowBlur: 0,
      font: '',
      textAlign: 'left',
      textBaseline: 'alphabetic',
    } as unknown as CanvasRenderingContext2D;

    vi.spyOn(canvas, 'getContext').mockReturnValue(mockCtx);

    const mockAssessment: AssessmentRecord = {
      id: 'assess-2026-01',
      createdAt: '2026-12-12T08:00:00.000Z',
      type: 'deep',
      scores: MOCK_SCORES,
      notes: {},
      aiVerdict: '稳健的出盘与开阔的视野，正在让你的场上节奏愈发从容。',
      microFocusIds: ['defending', 'marking'],
    };

    const baselineAssessment: AssessmentRecord = {
      id: 'assess-2026-00',
      createdAt: '2026-10-01T08:00:00.000Z',
      type: 'quick',
      scores: { ...MOCK_SCORES, throwing: 8.0, running_jumping: 6.0 },
      notes: {},
    };

    const templates: ShareCardTemplate[] = [
      'obsidian-pro',
      'editorial-paper',
      'growth-overlay',
    ];

    for (const template of templates) {
      await renderShareCardToCanvas(canvas, {
        template,
        assessment: mockAssessment,
        comparisonAssessment: baselineAssessment,
        playerProfile: {
          nickname: 'YY',
          jerseyNumber: '25',
          role: 'Handler',
          teamName: 'Off-Beat',
        },
        theme: MOCK_THEME,
        scoreScale: 'ovr-100',
        language: 'zh',
      });

      expect(canvas.width).toBe(SHARE_CARD_WIDTH);
      expect(canvas.height).toBe(SHARE_CARD_HEIGHT);
    }

    expect(mockCtx.fillText).toHaveBeenCalled();
  });
});
