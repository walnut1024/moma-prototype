/**
 * 深合并（用于 shared 公共 locale 与各包 locale 的组合：shared 为底、包内同域扩展键为覆盖层）。
 * 仅处理纯对象；数组与非对象值直接以后者替换。共享域叶子键与包内不得重复（pnpm check 强校验），
 * 因此实际不会发生值覆盖，覆盖分支仅为 deepMerge 语义完备性保留。
 * @param {object} base - 底对象（shared locale）
 * @param {object} override - 覆盖对象（包内 locale）
 * @returns {object} 合并后的新对象（不改写入参）
 */
export function deepMerge(base, override) {
  const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v)
  if (!isPlainObject(base) || !isPlainObject(override)) {
    return override === undefined ? base : override
  }
  const result = { ...base }
  for (const key of Object.keys(override)) {
    if (isPlainObject(base[key]) && isPlainObject(override[key])) {
      result[key] = deepMerge(base[key], override[key])
    } else {
      result[key] = override[key]
    }
  }
  return result
}
