// ===== 划分图（G-03/04/05）：本体 → 类型 → 实例 的层级面积编码 =====
const MARK_PALETTE = [
  'var(--g-entity)',
  'var(--accent)',
  'var(--g-relation)',
  'var(--text-secondary)',
  'color-mix(in srgb, var(--g-entity) 60%, var(--accent))',
  'color-mix(in srgb, var(--accent) 60%, var(--g-relation))',
  'color-mix(in srgb, var(--g-relation) 60%, var(--text-secondary))',
  'color-mix(in srgb, var(--g-entity) 60%, var(--text-secondary))',
  'color-mix(in srgb, var(--accent) 60%, var(--text-secondary))',
  'color-mix(in srgb, var(--g-relation) 60%, var(--g-entity))',
]

/** 类型 → 调色板色的确定性映射（同一图谱内同名同色）。 */
export function typeColor(type: string, types: string[]): string {
  const index = types.indexOf(type)
  return MARK_PALETTE[(index < 0 ? 0 : index) % MARK_PALETTE.length]
}

export function clip(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
