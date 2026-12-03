/**
 * opLinks 运营链接解析：opLink(key) 返回可直接跳转的最终地址。
 * - 优先取 config.json 顶层 opLinks[key]（全站运营/帮助链接表，底座层配置）；未配置的键兜底
 *   helpView（帮助类链接默认值），避免 config 里为几十个帮助键重复铺同一个地址
 * - 值统一经 originUrl 解析（站点绝对路径挂底座源、完整地址原样）——opLinks 全部是
 *   底座侧/外链页面，不存在 moma 产品相对路径
 */
import { originUrl } from '@moma/shared'
import { useAppConfig } from '@/utils/appConfig'

export const opLink = (key) => {
  const opLinks = useAppConfig()?.opLinks || {}
  return originUrl(opLinks[key] || opLinks.helpView)
}
