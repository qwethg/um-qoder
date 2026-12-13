import type {
  AbilityCategory,
  RadarThemeConfig,
  RadarThemeSeries,
} from '../types/domain';

/** 四大高定美学系列元数据描述 */
export interface RadarThemeSeriesMeta {
  /** 系列中文名称 */
  nameZh: string;
  /** 系列英文名称 */
  nameEn: string;
}

/** 雷达图四大美学系列渲染顺序 */
export const RADAR_THEME_SERIES_ORDER: readonly RadarThemeSeries[] = [
  'oriental',
  'nature',
  'editorial',
  'arena',
] as const;

/** 雷达图四大美学系列中英文名称映射 */
export const RADAR_THEME_SERIES_META: Readonly<
  Record<RadarThemeSeries, RadarThemeSeriesMeta>
> = {
  oriental: {
    nameZh: '东方矿物 · 宋韵',
    nameEn: 'Oriental Mineral',
  },
  nature: {
    nameZh: '自然赛场 · 四时',
    nameEn: 'Field & Seasons',
  },
  editorial: {
    nameZh: '现代画报 · 印记',
    nameEn: 'Art & Editorial',
  },
  arena: {
    nameZh: '夜芒竞技 · 霓光',
    nameEn: 'Night Arena',
  },
};

/**
 * 12 套经 OKLCH 感知均匀与双态对比度（宣纸浅底 + 黑曜暗底）校准的高定预设配色
 * 全部 48 个基准色严格位于 OKLCH L ∈ [0.52, 0.74] 黄金视觉窗口内
 */
export const PRESET_RADAR_THEMES: readonly RadarThemeConfig[] = [
  // 系列一 · 东方矿物 (oriental)
  // 1. 松烟玉魄（系统默认推荐）
  {
    id: 'preset_1',
    name: '松烟玉魄',
    nameEn: 'Pine & Celadon',
    series: 'oriental',
    descZh: '松烟入墨，温玉映朱砂',
    descEn: 'Celadon jade, warm amber & cinnabar',
    isCustom: false,
    isDefault: true,
    athleticismColor: '#3E8E82',
    awarenessColor: '#C8954D',
    techniqueColor: '#4E769E',
    mindColor: '#C96552',
  },
  // 2. 千里江山
  {
    id: 'preset_2',
    name: '千里江山',
    nameEn: 'Verdant Panorama',
    series: 'oriental',
    descZh: '石青石绿，泥金点胭脂',
    descEn: 'Azurite, malachite & mineral ochre',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#2F72AB',
    awarenessColor: '#2E9A74',
    techniqueColor: '#CC883E',
    mindColor: '#A65A78',
  },
  // 3. 烟雨青瓷
  {
    id: 'preset_3',
    name: '烟雨青瓷',
    nameEn: 'Misty Ru-Ware',
    series: 'oriental',
    descZh: '雨过天青，竹影伴岩茶',
    descEn: 'Song sky-celadon, bamboo & oolong',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#5896AE',
    awarenessColor: '#8E729E',
    techniqueColor: '#5D8E73',
    mindColor: '#B38362',
  },

  // 系列二 · 自然赛场 (nature)
  // 4. 秋柿晚照
  {
    id: 'preset_4',
    name: '秋柿晚照',
    nameEn: 'Persimmon Sunset',
    series: 'nature',
    descZh: '霜柿流丹，晚松映远岫',
    descEn: 'Ripe persimmon, golden dusk & pine',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#E0683B',
    awarenessColor: '#D19B38',
    techniqueColor: '#378875',
    mindColor: '#5E6EA3',
  },
  // 5. 极光峡湾
  {
    id: 'preset_5',
    name: '极光峡湾',
    nameEn: 'Nordic Aurora',
    series: 'nature',
    descZh: '冰川极夜，冷翠交星紫',
    descEn: 'Arctic emerald, glacier & amethyst',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#2FA882',
    awarenessColor: '#4297B8',
    techniqueColor: '#5868C4',
    mindColor: '#A464BA',
  },
  // 6. 樱风春野
  {
    id: 'preset_6',
    name: '樱风春野',
    nameEn: 'Sakura Meadow',
    series: 'nature',
    descZh: '山樱拂茵，晴风酿春杏',
    descEn: 'Wild sakura, spring turf & apricot',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#D86688',
    awarenessColor: '#52A074',
    techniqueColor: '#5985BA',
    mindColor: '#D6944C',
  },

  // 系列三 · 现代画报 (editorial)
  // 7. 包豪斯印
  {
    id: 'preset_7',
    name: '包豪斯印',
    nameEn: 'Bauhaus Print',
    series: 'editorial',
    descZh: '魏玛版画，三原配翠微',
    descEn: 'Archival vermilion, ochre & cobalt',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#DC4E3A',
    awarenessColor: '#D69828',
    techniqueColor: '#3268B2',
    mindColor: '#289474',
  },
  // 8. 温网草地
  {
    id: 'preset_8',
    name: '温网草地',
    nameEn: 'Grand Slam Turf',
    series: 'editorial',
    descZh: '冠军草茵，皇紫配金杯',
    descEn: 'Championship turf, violet & trophy',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#2A9260',
    awarenessColor: '#8B58A8',
    techniqueColor: '#CC8D3B',
    mindColor: '#4884B2',
  },
  // 9. 莫奈睡莲
  {
    id: 'preset_9',
    name: '莫奈睡莲',
    nameEn: 'Monet Lilypond',
    series: 'editorial',
    descZh: '吉维尼池，睡莲映鸢尾',
    descEn: 'Waterlily rose, pond aqua & iris',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#D46A80',
    awarenessColor: '#489CA8',
    techniqueColor: '#7C66B2',
    mindColor: '#749E54',
  },

  // 系列四 · 夜芒竞技 (arena)
  // 10. 紫金王朝
  {
    id: 'preset_10',
    name: '紫金王朝',
    nameEn: 'Imperial Gold',
    series: 'arena',
    descZh: '紫冕流金，冰刃破炽焰',
    descEn: 'Regal violet, trophy gold & ice cyan',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#885AC4',
    awarenessColor: '#D99E2B',
    techniqueColor: '#369EAD',
    mindColor: '#D85450',
  },
  // 11. 黑曜流金
  {
    id: 'preset_11',
    name: '黑曜流金',
    nameEn: 'Obsidian Gold',
    series: 'arena',
    descZh: '香槟拉丝，冷钛锻赤铜',
    descEn: 'Brushed champagne, titanium & copper',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#CFA042',
    awarenessColor: '#5B73A8',
    techniqueColor: '#3D8E7A',
    mindColor: '#C86A52',
  },
  // 12. 霓虹夜赛
  {
    id: 'preset_12',
    name: '霓虹夜赛',
    nameEn: 'Cyber Floodlight',
    series: 'arena',
    descZh: '夜场灯塔，电光切荧光',
    descEn: 'Laser cyan, turf volt & cyber neon',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#18A89E',
    awarenessColor: '#74AA2A',
    techniqueColor: '#6A58D6',
    mindColor: '#E24682',
  },
] as const;

/** 旧版遗留预设 ID（preset_13 ~ preset_16）向新版同系高定主题的无损兼容映射表 */
const LEGACY_PRESET_ID_FALLBACK: Readonly<Record<string, string>> = {
  preset_13: 'preset_8',
  preset_14: 'preset_7',
  preset_15: 'preset_11',
  preset_16: 'preset_12',
};

/**
 * 默认系统雷达图主题（松烟玉魄 preset_1）
 */
export const DEFAULT_RADAR_THEME: RadarThemeConfig = PRESET_RADAR_THEMES[0]!;

/**
 * 根据维度从主题配置中提取对应的基准 Hex 颜色
 */
export function getCategoryColorFromTheme(
  theme: RadarThemeConfig,
  category: AbilityCategory,
): string {
  switch (category) {
    case 'athleticism':
      return theme.athleticismColor;
    case 'awareness':
      return theme.awarenessColor;
    case 'technique':
      return theme.techniqueColor;
    case 'mind':
      return theme.mindColor;
    default:
      return theme.athleticismColor;
  }
}

/**
 * 根据主题 ID 获取主题配置（支持在自定义列表、新版 12 套预设与旧版遗留 ID 中检索，最终回退为默认主题）
 */
export function getRadarThemeById(
  id: string,
  customThemes: readonly RadarThemeConfig[] = [],
): RadarThemeConfig {
  const custom = customThemes.find((t) => t.id === id);
  if (custom) {
    return custom;
  }
  const preset = PRESET_RADAR_THEMES.find((t) => t.id === id);
  if (preset) {
    return preset;
  }
  const fallbackId = LEGACY_PRESET_ID_FALLBACK[id];
  if (fallbackId) {
    const mapped = PRESET_RADAR_THEMES.find((t) => t.id === fallbackId);
    if (mapped) {
      return mapped;
    }
  }
  return DEFAULT_RADAR_THEME;
}
