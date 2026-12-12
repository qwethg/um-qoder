import type { AbilityCategory, RadarThemeConfig } from '../types/domain';

/**
 * 完整继承自旧版 Flutter 的 13 套经典预设雷达图配色主题
 * 保留原预设 ID（preset_1 ~ preset_16）、中英文名称与精准四维 Hex 基准色值
 */
export const PRESET_RADAR_THEMES: readonly RadarThemeConfig[] = [
  // 1. 古雅石庭（系统默认推荐）
  {
    id: 'preset_1',
    name: '古雅石庭',
    nameEn: 'Zen Rock Garden',
    isCustom: false,
    isDefault: true,
    athleticismColor: '#867468',
    awarenessColor: '#D9D6CC',
    techniqueColor: '#77796F',
    mindColor: '#B45253',
  },
  // 2. 烟雨江南
  {
    id: 'preset_2',
    name: '烟雨江南',
    nameEn: 'Misty Jiangnan',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#877A51',
    awarenessColor: '#AEC5BF',
    techniqueColor: '#669890',
    mindColor: '#9F81AA',
  },
  // 3. 桃花春酿
  {
    id: 'preset_3',
    name: '桃花春酿',
    nameEn: 'Peach Blossom Spring',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#9E6582',
    awarenessColor: '#D07C94',
    techniqueColor: '#E4B3C0',
    mindColor: '#F3D4E3',
  },
  // 5. 暮夜星辰
  {
    id: 'preset_5',
    name: '暮夜星辰',
    nameEn: 'Midnight Starlight',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#2C2E3A',
    awarenessColor: '#45455B',
    techniqueColor: '#6D798C',
    mindColor: '#9CA7AF',
  },
  // 6. 秋柿晚照
  {
    id: 'preset_6',
    name: '秋柿晚照',
    nameEn: 'Autumn Persimmon Sunset',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#E68E46',
    awarenessColor: '#2F504C',
    techniqueColor: '#563437',
    mindColor: '#E7BEBE',
  },
  // 8. 碧海青山
  {
    id: 'preset_8',
    name: '碧海青山',
    nameEn: 'Azure Sea & Verdant Mountains',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#3C9A7F',
    awarenessColor: '#2E89B6',
    techniqueColor: '#A0A495',
    mindColor: '#CDB39A',
  },
  // 9. 蒙德里安·绿野
  {
    id: 'preset_9',
    name: '蒙德里安·绿野',
    nameEn: 'Mondrian · Green Field',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#019E51',
    awarenessColor: '#F38E00',
    techniqueColor: '#E93F28',
    mindColor: '#007EC8',
  },
  // 10. 蒙德里安·晴空
  {
    id: 'preset_10',
    name: '蒙德里安·晴空',
    nameEn: 'Mondrian · Clear Sky',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#00CDF7',
    awarenessColor: '#194790',
    techniqueColor: '#FFDB00',
    mindColor: '#FF5231',
  },
  // 12. 马蒂斯·紫韵
  {
    id: 'preset_12',
    name: '马蒂斯·紫韵',
    nameEn: 'Matisse · Purple Rhyme',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#B982BD',
    awarenessColor: '#26AC55',
    techniqueColor: '#2896BD',
    mindColor: '#444AB1',
  },
  // 13. 马蒂斯·深海
  {
    id: 'preset_13',
    name: '马蒂斯·深海',
    nameEn: 'Matisse · Deep Sea',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#198F9B',
    awarenessColor: '#F1521A',
    techniqueColor: '#1D36AC',
    mindColor: '#690813',
  },
  // 14. 马蒂斯·活力
  {
    id: 'preset_14',
    name: '马蒂斯·活力',
    nameEn: 'Matisse · Vitality',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#7AB206',
    awarenessColor: '#F68703',
    techniqueColor: '#1E59D0',
    mindColor: '#BF1413',
  },
  // 15. 暮色霞光
  {
    id: 'preset_15',
    name: '暮色霞光',
    nameEn: 'Twilight Glow',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#5B2C37',
    awarenessColor: '#AD6C29',
    techniqueColor: '#495D34',
    mindColor: '#6C559B',
  },
  // 16. 律动霓虹
  {
    id: 'preset_16',
    name: '律动霓虹',
    nameEn: 'Dynamic Neon',
    isCustom: false,
    isDefault: false,
    athleticismColor: '#4100F5',
    awarenessColor: '#CDF564',
    techniqueColor: '#9BF0E1',
    mindColor: '#F037A5',
  },
] as const;

/**
 * 默认系统雷达图主题（古雅石庭 preset_1）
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
 * 根据主题 ID 获取主题配置（支持在预设和用户自定义列表中检索，回退为默认主题）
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
  return DEFAULT_RADAR_THEME;
}
