/**
 * 【底座全局请求头·duoyun(ECSC) 实现】多云形态下所有后端请求需携带的固定请求头。
 * sid 为平台侧产品标识（与 estack draco 的 SID 同值），后端按此识别产品来源。
 */
export const DUOYUN_REQUEST_HEADERS = { sid: 'bf5eadddf8eb496bb7788474f8322c6e' }
