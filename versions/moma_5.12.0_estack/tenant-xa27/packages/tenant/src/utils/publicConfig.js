// 底座 env 经平台抽象选取（duoyun=/ecsc/web/moma、estack=/estack/web/moma 等）。
// 历史实现 re-export 写死 estack/env——duoyun 构建下合入 config store 的地址原语
// 全是 estack 值（订购跳转错底座的根因），此处改为委托 getPlatform().env() 修正。
// 现仅暴露 3 原语（ORIGIN/PAGE_BASE/API_BASE），页面跳转请用
// @moma/shared 的 originUrl/pageUrl/apiUrl，不要再手动拼原语。
import { getPlatform } from '@moma/shared'

export default function getPublicConfigs() {
  return getPlatform().env()
}
