import { useCallback, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  Compass,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { I18N } from '../constants/i18n';
import { ABILITY_MAP } from '../constants/abilities';
import { UltimateWheelChart } from '../components/wheel/UltimateWheelChart';
import {
  SAMPLE_TEAM_CAPSULES,
  computeTeamConstellation,
  decodeWheelCapsule,
  encodeWheelCapsule,
  extractCapsulesFromText,
} from '../lib/wheelCapsule';
import type { TeamMemberCapsule } from '../types/domain';

type RoleFilter = 'All' | 'Handler' | 'Cutter' | 'Hybrid';

/** 互补镜像搭档每页默认展示上限，防止百人球队一次性挂载数千张卡片 */
const SYNERGY_PAGE_SIZE = 20;

/**
 * 纯本地零后端『球队星盘（Team Constellation）』合盘工坊（Spec §4.5）
 * 支持微信群接龙整段粘贴批量解析、全队十二边形生态轮、位置子群对比、冬训靶点诊断与无排行榜互补镜像搭档推荐
 */
export function TeamStudioPage() {
  const {
    teamCapsuleCodes,
    saveTeamCapsuleCodes,
    latestAssessment,
    playerProfile,
    currentChapter,
    activeMicroFocusIds,
    currentRadarTheme,
    resolvedTheme,
    preferences,
  } = useApp();

  const t = I18N[preferences.language] ?? I18N.zh;
  const isZh = preferences.language === 'zh';
  const isDark = resolvedTheme === 'dark';

  // 微信群接龙粘贴输入框状态
  const [chatInput, setChatInput] = useState('');
  // 选中的位置对比筛选标签
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('All');
  // 互补搭档按队员名检索与分页展示上限
  const [synergyQuery, setSynergyQuery] = useState('');
  const [visiblePairLimit, setVisiblePairLimit] = useState(SYNERGY_PAGE_SIZE);
  // 解析结果反馈提示
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'info' | 'warning';
    message: string;
  } | null>(null);
  // 清空确认对话框状态
  const [isConfirmingClear, setIsConfirmingClear] = useState(false);

  // 解析当前保存的所有胶囊码，自动过滤失效码并按 nickname#jersey 去重
  const { members, validCodes } = useMemo(() => {
    const map = new Map<string, { member: TeamMemberCapsule; code: string }>();
    for (const code of teamCapsuleCodes) {
      try {
        const member = decodeWheelCapsule(code);
        map.set(member.id, { member, code });
      } catch {
        // 跳过损坏胶囊码
      }
    }
    const list = Array.from(map.values());
    return {
      members: list.map((item) => item.member),
      validCodes: list.map((item) => item.code),
    };
  }, [teamCapsuleCodes]);

  // 计算全队合盘报告
  const report = useMemo(() => computeTeamConstellation(members), [members]);

  // 预计算双向互助搭档数量，避免渲染期间重复遍历
  const mutualPairCount = useMemo(
    () => report.synergyPairs.reduce((acc, p) => acc + (p.isMutual ? 1 : 0), 0),
    [report.synergyPairs],
  );

  // 按队员昵称筛选后的互补搭档列表与当前分页切片
  const filteredSynergyPairs = useMemo(() => {
    const q = synergyQuery.trim().toLowerCase();
    if (!q) {
      return report.synergyPairs;
    }
    return report.synergyPairs.filter(
      (pair) =>
        pair.memberA.toLowerCase().includes(q) ||
        pair.memberB.toLowerCase().includes(q),
    );
  }, [report.synergyPairs, synergyQuery]);

  const visibleSynergyPairs = useMemo(
    () => filteredSynergyPairs.slice(0, visiblePairLimit),
    [filteredSynergyPairs, visiblePairLimit],
  );

  const remainingSynergyCount = Math.max(
    0,
    filteredSynergyPairs.length - visibleSynergyPairs.length,
  );

  // 处理微信群接龙整段文本粘贴与解析
  const handleParseAndAdd = () => {
    if (!chatInput.trim()) {
      return;
    }

    const { members: extracted, invalidCount } = extractCapsulesFromText(chatInput);
    if (extracted.length === 0 && invalidCount === 0) {
      setFeedback({
        type: 'warning',
        message: isZh
          ? '未在粘贴文本中检测到任何以 UW3. 开头的有效飞盘之轮胶囊码。'
          : 'No valid UW3. wheel capsules detected in the pasted text.',
      });
      return;
    }

    // 将解析出的胶囊与已有胶囊合并
    const newCodes = extracted.map((m) => m.rawCode);
    const mergedCodeSet = new Set([...validCodes, ...newCodes]);
    const mergedCodes = Array.from(mergedCodeSet);

    void saveTeamCapsuleCodes(mergedCodes);
    setChatInput('');
    setVisiblePairLimit(SYNERGY_PAGE_SIZE);

    setFeedback({
      type: 'success',
      message: isZh
        ? `已成功导入 ${extracted.length} 名队员胶囊${
            invalidCount > 0 ? `（跳过 ${invalidCount} 条损坏码）` : ''
          }！`
        : `Successfully imported ${extracted.length} player capsule(s)${
            invalidCount > 0 ? ` (skipped ${invalidCount} invalid)` : ''
          }!`,
    });
  };

  // 一键将当前玩家的最新飞盘之轮加入星盘（直接复用已解码 members 过滤，零重复解码）
  const handleAddMyWheel = () => {
    if (!latestAssessment) {
      setFeedback({
        type: 'info',
        message: isZh
          ? '当前设备尚未完成任何飞盘之轮评估，请先在「互动评估台」完成一次自省打分。'
          : 'No local assessment found. Please complete an assessment first.',
      });
      return;
    }

    const myCode = encodeWheelCapsule({
      assessment: latestAssessment,
      playerProfile,
      chapterNumber: currentChapter.chapterNumber,
      activeMicroFocusIds,
    });

    const myNickname = (playerProfile.nickname || '').trim() || '匿名盘友';
    const myJersey = (playerProfile.jerseyNumber || '').trim();
    const myId = `${myNickname}#${myJersey}`;

    const nextCodes = members
      .filter((m) => m.id !== myId)
      .map((m) => m.rawCode);
    nextCodes.push(myCode);

    void saveTeamCapsuleCodes(nextCodes);
    setVisiblePairLimit(SYNERGY_PAGE_SIZE);
    setFeedback({
      type: 'success',
      message: isZh
        ? `已将你的最新飞盘之轮（${playerProfile.nickname || '匿名盘友'}）同步入队！`
        : `Synced your latest wheel (${playerProfile.nickname || 'Player'}) to the team!`,
    });
  };

  // 载入 6 人预设示例球队
  const handleLoadSampleTeam = () => {
    void saveTeamCapsuleCodes([...SAMPLE_TEAM_CAPSULES]);
    setVisiblePairLimit(SYNERGY_PAGE_SIZE);
    setFeedback({
      type: 'success',
      message: isZh
        ? '已载入 6 人示例球队（含 2 名 Handler、3 名 Cutter 与 1 名 Hybrid）！'
        : 'Loaded 6-player demo team (2 Handlers, 3 Cutters, 1 Hybrid)!',
    });
  };

  // 单人移出星盘（直接复用已解码 members 过滤，零重复解码）
  const handleRemoveMember = useCallback(
    (id: string) => {
      const nextCodes = members
        .filter((m) => m.id !== id)
        .map((m) => m.rawCode);
      void saveTeamCapsuleCodes(nextCodes);
    },
    [members, saveTeamCapsuleCodes],
  );

  // 清空星盘沙盒
  const handleClearAll = () => {
    void saveTeamCapsuleCodes([]);
    setIsConfirmingClear(false);
    setSynergyQuery('');
    setVisiblePairLimit(SYNERGY_PAGE_SIZE);
    setFeedback({
      type: 'info',
      message: isZh
        ? '已清空球队星盘沙盒。'
        : 'Team constellation sandbox cleared.',
    });
  };

  // 根据当前位置筛选决定图表得分映射
  const { chartScores, chartComparisonScores } = useMemo(() => {
    if (roleFilter === 'All') {
      return {
        chartScores: report.teamMeanScores,
        chartComparisonScores: undefined,
      };
    }
    const roleScores = report.roleMeanScores[roleFilter];
    if (roleScores) {
      return {
        chartScores: roleScores,
        chartComparisonScores: report.teamMeanScores,
      };
    }
    return {
      chartScores: report.teamMeanScores,
      chartComparisonScores: undefined,
    };
  }, [report, roleFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-12">
      {/* 顶栏标题与哲学宣言 */}
      <header className="mb-8 md:mb-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--brand-accent)]/10 text-[var(--brand-accent)]">
                <Compass className="h-4.5 w-4.5" />
              </span>
              <h1 className="font-heading text-2xl font-bold tracking-tight text-[var(--text-primary)] md:text-3xl">
                {t.teamStudioTitle}
              </h1>
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-[var(--text-secondary)] md:text-base">
              {t.teamStudioSubtitle}
            </p>
          </div>

          {/* 快捷操作群 */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleAddMyWheel}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] shadow-xs transition hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] active:scale-98"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.teamAddMyWheelButton}</span>
            </button>

            <button
              type="button"
              onClick={handleLoadSampleTeam}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] shadow-xs transition hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)] active:scale-98"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              <span>{t.teamLoadSampleButton}</span>
            </button>

            {members.length > 0 && (
              <>
                {isConfirmingClear ? (
                  <div className="flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-1 text-xs">
                    <span className="px-1 text-rose-600 dark:text-rose-400">
                      {isZh ? '确认清空？' : 'Confirm?'}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="rounded bg-rose-600 px-2 py-1 font-semibold text-white transition hover:bg-rose-700"
                    >
                      {isZh ? '确定' : 'Yes'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsConfirmingClear(false)}
                      className="rounded bg-gray-200 px-2 py-1 text-gray-700 dark:bg-neutral-800 dark:text-neutral-300"
                    >
                      {isZh ? '取消' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsConfirmingClear(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:border-rose-400 hover:text-rose-500 active:scale-98"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t.teamClearSandboxButton}</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {/* 动态通知横幅 */}
        {feedback && (
          <div
            className={`mt-4 flex items-center justify-between rounded-lg px-4 py-2.5 text-xs font-medium transition ${
              feedback.type === 'success'
                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : feedback.type === 'warning'
                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                : 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {feedback.type === 'success' ? (
                <Check className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-current opacity-70 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </header>

      {/* 微信群接龙整段粘贴解析舱 */}
      <section className="mb-8 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs md:p-6">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <ClipboardPaste className="h-4 w-4 text-[var(--brand-accent)]" />
            <span>{t.teamImportSectionTitle}</span>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            {isZh
              ? '支持任意混杂聊天记录，自动按「昵称+背号」去重'
              : 'Auto-deduplicates by nickname & jersey'}
          </span>
        </div>

        <div className="flex flex-col gap-3 md:flex-row">
          <textarea
            rows={2}
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder={t.teamImportPlaceholder}
            className="flex-1 resize-none rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs leading-relaxed text-[var(--text-primary)] placeholder-[var(--text-muted)] transition focus:border-[var(--brand-accent)] focus:outline-hidden"
          />
          <button
            type="button"
            onClick={handleParseAndAdd}
            disabled={!chatInput.trim()}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[var(--brand-accent)] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:opacity-90 active:scale-98 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{t.teamParseAndAddButton}</span>
          </button>
        </div>
      </section>

      {members.length === 0 ? (
        /* 空状态占位引导卡 */
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-accent)]/10 text-[var(--brand-accent)]">
            <Users className="h-7 w-7" />
          </div>
          <h2 className="mb-2 text-lg font-bold text-[var(--text-primary)]">
            {t.teamEmptyTitle}
          </h2>
          <p className="mb-6 max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            {t.teamEmptyDesc}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={handleLoadSampleTeam}
              className="inline-flex items-center gap-2 rounded-lg bg-[var(--brand-accent)] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{t.teamLoadSampleButton}</span>
            </button>
            <button
              type="button"
              onClick={handleAddMyWheel}
              className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--brand-accent)]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t.teamAddMyWheelButton}</span>
            </button>
          </div>
        </div>
      ) : (
        /* 核心合盘 Bento 网格 */
        <div className="space-y-8">
          {/* 第一板块：全队十二边形生态轮 + 结构统计 */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* 左侧大尺寸正十二边形全队生态轮 */}
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs lg:col-span-7">
              {/* 位置筛选胶囊群 */}
              <div className="mb-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setRoleFilter('All')}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    roleFilter === 'All'
                      ? 'bg-[var(--brand-accent)] text-white shadow-xs'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.teamFilterAll} ({members.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRoleFilter('Handler')}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    roleFilter === 'Handler'
                      ? 'bg-[var(--brand-accent)] text-white shadow-xs'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.teamFilterHandlers} ({report.roleCounts.Handler})
                </button>
                <button
                  type="button"
                  onClick={() => setRoleFilter('Cutter')}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    roleFilter === 'Cutter'
                      ? 'bg-[var(--brand-accent)] text-white shadow-xs'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.teamFilterCutters} ({report.roleCounts.Cutter})
                </button>
                <button
                  type="button"
                  onClick={() => setRoleFilter('Hybrid')}
                  className={`rounded-full px-3.5 py-1 text-xs font-medium transition ${
                    roleFilter === 'Hybrid'
                      ? 'bg-[var(--brand-accent)] text-white shadow-xs'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {t.teamFilterHybrids} ({report.roleCounts.Hybrid})
                </button>
              </div>

              {/* 飞盘之轮 SVG 渲染 */}
              <div className="w-full max-w-[420px]">
                <UltimateWheelChart
                  scores={chartScores}
                  comparisonScores={chartComparisonScores}
                  theme={currentRadarTheme}
                  styleMode={preferences.radarStyle}
                  isDark={isDark}
                  language={preferences.language}
                  size={420}
                  animated
                />
              </div>

              {roleFilter !== 'All' && (
                <div className="mt-3 flex items-center gap-3 text-xs text-[var(--text-muted)]">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2 w-3 rounded-xs bg-[var(--brand-accent)]" />
                    <span>
                      {roleFilter === 'Handler'
                        ? t.teamFilterHandlers
                        : roleFilter === 'Cutter'
                        ? t.teamFilterCutters
                        : t.teamFilterHybrids}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block h-2 w-3 border border-dashed border-gray-400 bg-gray-200 dark:border-neutral-500 dark:bg-neutral-700" />
                    <span>{t.teamFilterAll}</span>
                  </span>
                </div>
              )}
            </div>

            {/* 右侧团队四大核心指标与冬训靶点 Bento 卡 */}
            <div className="flex flex-col justify-between gap-6 lg:col-span-5">
              {/* 四大关键均分指标卡 */}
              <div className="grid grid-cols-2 gap-3.5">
                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    {t.teamMemberCountLabel}
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[var(--text-primary)]">
                    {report.memberCount}
                  </div>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                    <span>H: {report.roleCounts.Handler}</span>
                    <span>·</span>
                    <span>C: {report.roleCounts.Cutter}</span>
                    <span>·</span>
                    <span>Hy: {report.roleCounts.Hybrid}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    {t.teamAvgSyncLabel}
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="font-mono text-2xl font-bold text-[var(--text-primary)]">
                      {report.teamMetrics.ovrScore}
                    </span>
                    <span className="text-[10px] font-semibold tracking-wider text-[var(--brand-accent)]">
                      SYNC
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    {isZh
                      ? `均分 ${report.teamMetrics.averageScore} / 10`
                      : `Mean ${report.teamMetrics.averageScore} / 10`}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    {t.teamHarmonyLabel}
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-[var(--brand-accent)]">
                    {report.teamMetrics.balanceScore}%
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    {isZh
                      ? `中位数 ${report.teamMetrics.medianScore}`
                      : `Median ${report.teamMetrics.medianScore}`}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
                  <div className="text-xs font-medium text-[var(--text-muted)]">
                    {isZh ? '互补结对数' : 'Synergy Pairs'}
                  </div>
                  <div className="mt-1 font-mono text-2xl font-bold text-amber-500">
                    {report.synergyPairs.length}
                  </div>
                  <div className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    {isZh
                      ? `双向互助 ${mutualPairCount} 对`
                      : `${mutualPairCount} mutual pairs`}
                  </div>
                </div>
              </div>

              {/* 集体长板与冬训补强靶点并列卡 */}
              <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 shadow-xs">
                {/* 团队集体优势长板 Top 3 */}
                <div>
                  <div className="mb-2 text-xs font-semibold tracking-wider text-emerald-600 uppercase dark:text-emerald-400">
                    {t.teamCollectiveStrengthsTitle}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {report.collectiveStrengths.map((abilityId) => {
                      const ability = ABILITY_MAP[abilityId];
                      const score = report.teamMeanScores[abilityId] ?? 0;
                      return (
                        <div
                          key={abilityId}
                          className="flex items-center gap-1.5 rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs"
                        >
                          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                            {isZh ? ability?.nameZh : ability?.nameEn}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            {score.toFixed(1)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 全队共性补强靶点 Top 3 */}
                <div>
                  <div className="mb-2 text-xs font-semibold tracking-wider text-amber-600 uppercase dark:text-amber-400">
                    {t.teamTrainingPrioritiesTitle}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {report.trainingPriorities.map((abilityId) => {
                      const ability = ABILITY_MAP[abilityId];
                      const score = report.teamMeanScores[abilityId] ?? 0;
                      return (
                        <div
                          key={abilityId}
                          className="flex items-center gap-1.5 rounded-lg border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs"
                        >
                          <span className="font-semibold text-amber-700 dark:text-amber-300">
                            {isZh ? ability?.nameZh : ability?.nameEn}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-400">
                            {score.toFixed(1)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 第二板块：无排行榜 · 互补镜像训练搭档推荐 (Synergy Pairs，默认上限 Top 20 + 按名筛选与渐进展开) */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
            <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <h2 className="font-heading text-lg font-bold text-[var(--text-primary)]">
                    {t.teamSynergyTitle}
                  </h2>
                  {report.synergyPairs.length > 0 && (
                    <span className="font-mono text-xs text-[var(--text-muted)]">
                      ({visibleSynergyPairs.length}/{filteredSynergyPairs.length})
                    </span>
                  )}
                </div>
                <p className="font-editorial text-xs leading-relaxed text-[var(--text-secondary)] italic">
                  {t.teamSynergyManifesto}
                </p>
              </div>

              {/* 队员姓名快捷检索框（搭档数较多时迅速定位本人或特定队友） */}
              {report.synergyPairs.length > SYNERGY_PAGE_SIZE && (
                <div className="relative w-full sm:w-56 shrink-0">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                  <input
                    type="text"
                    value={synergyQuery}
                    onChange={(e) => {
                      setSynergyQuery(e.target.value);
                      setVisiblePairLimit(SYNERGY_PAGE_SIZE);
                    }}
                    placeholder={isZh ? '按队员姓名筛选搭档…' : 'Filter by player name…'}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-1.5 pl-8 pr-7 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--brand-accent)] focus:outline-hidden"
                  />
                  {synergyQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSynergyQuery('');
                        setVisiblePairLimit(SYNERGY_PAGE_SIZE);
                      }}
                      aria-label={isZh ? '清空筛选' : 'Clear filter'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {filteredSynergyPairs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-secondary)]">
                {synergyQuery.trim()
                  ? isZh
                    ? '未找到匹配该队员名称的互补搭档。'
                    : 'No synergy pairs match that player name.'
                  : t.teamSynergyEmpty}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {visibleSynergyPairs.map((pair) => (
                    <div
                      key={pair.id}
                      data-testid="synergy-pair-card"
                      className={`rounded-xl border p-4 transition ${
                        pair.isMutual
                          ? 'border-amber-500/30 bg-amber-500/5 shadow-xs'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]'
                      }`}
                    >
                      <div className="mb-2 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-sm font-bold text-[var(--text-primary)]">
                          <span>{pair.memberA}</span>
                          <span className="text-[var(--text-muted)]">
                            {pair.isMutual ? '⇄' : '→'}
                          </span>
                          <span>{pair.memberB}</span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            pair.isMutual
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-blue-500/10 text-blue-700 dark:text-blue-300'
                          }`}
                        >
                          {pair.isMutual
                            ? t.teamSynergyMutualBadge
                            : t.teamSynergyOneWayBadge}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                        {isZh ? pair.summaryZh : pair.summaryEn}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {pair.aHelpsBOn.map((id) => (
                          <span
                            key={`a-helps-${id}`}
                            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-secondary)]"
                          >
                            {pair.memberA} 赋能:{' '}
                            {isZh ? ABILITY_MAP[id]?.nameZh : ABILITY_MAP[id]?.nameEn}
                          </span>
                        ))}
                        {pair.bHelpsAOn.map((id) => (
                          <span
                            key={`b-helps-${id}`}
                            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--text-secondary)]"
                          >
                            {pair.memberB} 赋能:{' '}
                            {isZh ? ABILITY_MAP[id]?.nameZh : ABILITY_MAP[id]?.nameEn}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {remainingSynergyCount > 0 && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setVisiblePairLimit((prev) => prev + SYNERGY_PAGE_SIZE)
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--brand-accent)] hover:text-[var(--brand-accent)]"
                    >
                      <span>
                        {isZh
                          ? `展开更多 (+${Math.min(SYNERGY_PAGE_SIZE, remainingSynergyCount)})`
                          : `Show more (+${Math.min(SYNERGY_PAGE_SIZE, remainingSynergyCount)})`}
                      </span>
                      <span className="font-mono text-[11px] text-[var(--text-muted)]">
                        ({isZh ? `剩余 ${remainingSynergyCount}` : `${remainingSynergyCount} left`})
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 第三板块：已入池队员名牌列表（不设总分排行榜，只展示微契约与移除按钮） */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                {t.teamRosterTitle}
              </h3>
              <span className="text-xs text-[var(--text-muted)]">
                {isZh
                  ? '每个成员都是不可或缺的拼图'
                  : 'Every player is an essential puzzle piece'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[var(--text-primary)]">
                        {member.nickname}
                      </span>
                      {member.jerseyNumber && (
                        <span className="font-mono text-[11px] text-[var(--text-muted)]">
                          #{member.jerseyNumber}
                        </span>
                      )}
                      {member.role && (
                        <span className="rounded bg-[var(--brand-accent)]/10 px-1.5 py-0.5 text-[10px] font-semibold text-[var(--brand-accent)]">
                          {member.role}
                        </span>
                      )}
                    </div>
                    {member.microFocusIds.length > 0 && (
                      <div className="flex flex-wrap gap-1 text-[10.5px] text-[var(--text-muted)]">
                        <span>契约:</span>
                        {member.microFocusIds.map((id) => (
                          <span
                            key={id}
                            className="font-medium text-[var(--text-secondary)]"
                          >
                            {isZh ? ABILITY_MAP[id]?.nameZh : ABILITY_MAP[id]?.nameEn}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveMember(member.id)}
                    title={t.teamRemoveMember}
                    className="rounded p-1.5 text-[var(--text-muted)] transition hover:bg-rose-500/10 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
