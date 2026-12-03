import deepSeekIcon from '@/assets/img/experience/DeepSeek.svg'
import qwenIcon from '@/assets/img/experience/Qwen.svg'
import llamaIcon from '@/assets/img/experience/Meta3x.png'
import glmIcon from '@/assets/img/experience/zhipuqingyan.svg'
import internlmIcon from '@/assets/img/experience/internlm.svg'
import jiutianIcon from '@/assets/img/experience/jiutian.svg'
import defaultIcon from '@/assets/img/agent/agentModelDefault.svg'
import { computed } from 'vue'
import { iconList } from '@/utils/common'
import useUserStore from '@/store/modules/user'
import { t } from '@/i18n/translate'

// 使用 import.meta.glob 动态导入所有 agentIcon_*.svg 文件
const iconModules = import.meta.glob('@/assets/img/agent/agentIcon_*.svg', { eager: true })
const randomIconModules = import.meta.glob('@/assets/img/agent/randomIcon_*.png', { eager: true })

// 生成 agentIconList 数组
export const agentIconList = Object.entries(iconModules).map(([path, module], index) => {
  const iconNumber = index + 1
  return {
    name: `agentIcon_${iconNumber}`,
    label: `${t('workspace.agentApp.constants.defaultIcon')}${iconNumber}`,
    status: 'inactive',
    img: module.default
  }
})

// 生成 agentIconList 数组
export const randomIconList = Object.entries(randomIconModules).map(([path, module], index) => {
  const iconNumber = index + 1
  return {
    name: `randomIcon_${iconNumber}`,
    label: `${t('workspace.agentApp.constants.randomIcon')}${iconNumber}`,
    status: 'inactive',
    img: module.default
  }
})

export const agentProcessMap = {
  AGENT_START: t('workspace.agentApp.constants.agentStart'),
  PROMPT_GENERATE: t('workspace.agentApp.constants.promptGenerate'),
  RAG_GENERATE: t('workspace.agentApp.constants.ragGenerate'),
  DATABASE_GENERATE: t('workspace.agentApp.constants.databaseGenerate'),
  MCP_GENERATE: t('workspace.agentApp.constants.mcpGenerate'),
  ICON_GENERATE: t('workspace.agentApp.constants.iconGenerate'),
  PROLOGUE_GENERATE: t('workspace.agentApp.constants.prologueGenerate'),
  OPTPROMPT_GENERATE: t('workspace.agentApp.constants.optPromptGenerate'),
  QUESTION_GENERATE: t('workspace.agentApp.constants.questionGenerate'),
  TOOLS_GENERATE: t('workspace.agentApp.constants.toolsGenerate')
}

const MODEL_ICON_MAP = {
  deepseek: deepSeekIcon,
  qwen: qwenIcon,
  llama3: llamaIcon,
  glm: glmIcon,
  internlm: internlmIcon,
  jiutian: jiutianIcon
}

// 2. 取值函数
export const getModelIcon = (modelName = '') => {
  // 统一转小写
  const key = Object.keys(MODEL_ICON_MAP).find((k) => modelName.toLowerCase().includes(k))
  return key ? MODEL_ICON_MAP[key] : defaultIcon
}

// 按标点切分文本
export const splitTextByPunctuation = (text) => {
  const regex = /[。！？；\n]+/g
  const parts = text.split(regex).filter(Boolean)
  const matches = text.match(regex) || []
  const result = []

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim()
    if (!part) continue

    const punctuation = matches[i] || ''
    const sentence = part + punctuation

    // 兜底：如果一句话超过100字且无标点，强制切分
    if (sentence.length > 100) {
      const chunks = sentence.match(new RegExp(`.{1,30}`, 'g')) || []
      result.push(...chunks)
    } else {
      result.push(sentence)
    }
  }

  return result
}

export const encodeWAV = (pcmBuffer, sampleRate = 24000, numChannels = 1, bitsPerSample = 16) => {
  const length = pcmBuffer.byteLength
  const buffer = new ArrayBuffer(44 + length)
  const view = new DataView(buffer)

  const writeString = (offset, str) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i))
    }
  }

  writeString(0, 'RIFF')
  view.setUint32(4, 36 + length, true)
  writeString(8, 'WAVE')
  writeString(12, 'fmt ')
  view.setUint32(16, 16, true) // fmt chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, (sampleRate * numChannels * bitsPerSample) / 8, true)
  view.setUint16(32, (numChannels * bitsPerSample) / 8, true)
  view.setUint16(34, bitsPerSample, true)
  writeString(36, 'data')
  view.setUint32(40, length, true)

  new Uint8Array(buffer, 44).set(new Uint8Array(pcmBuffer))

  return buffer
}

export const voiceToolTipContent = {
  /* ---------- ① 都已订购 ---------- */
  subscribed_subscribed: () => t('workspace.agentApp.voiceModel.voiceToolTip.subscribed_subscribed'),

  /* ---------- ② 只订了 ASR ---------- */
  subscribed_remain: () => t('workspace.agentApp.voiceModel.voiceToolTip.subscribed_remain'),

  subscribed_empty: () => t('workspace.agentApp.voiceModel.voiceToolTip.subscribed_empty'),

  subscribed_exp: () => t('workspace.agentApp.voiceModel.voiceToolTip.subscribed_exp'),

  /* ---------- ③ 只订了 TTS ---------- */
  remain_subscribed: () => t('workspace.agentApp.voiceModel.voiceToolTip.remain_subscribed'),

  empty_subscribed: () => t('workspace.agentApp.voiceModel.voiceToolTip.empty_subscribed'),

  exp_subscribed: () => t('workspace.agentApp.voiceModel.voiceToolTip.exp_subscribed'),

  /* ---------- ④ 都未订购 ---------- */
  remain_remain: () => t('workspace.agentApp.voiceModel.voiceToolTip.remain_remain'),

  notInit_notInit: () => t('workspace.agentApp.voiceModel.voiceToolTip.notInit_notInit'),

  empty_empty: () => t('workspace.agentApp.voiceModel.voiceToolTip.empty_empty'),

  exp_exp: () => t('workspace.agentApp.voiceModel.voiceToolTip.exp_exp'),

  /* --- 混合剩余（部分有、部分无）--- */
  remain_empty: () => t('workspace.agentApp.voiceModel.voiceToolTip.remain_empty'),

  empty_remain: () => t('workspace.agentApp.voiceModel.voiceToolTip.empty_remain'),

  remain_exp: () => t('workspace.agentApp.voiceModel.voiceToolTip.remain_exp'),

  exp_remain: () => t('workspace.agentApp.voiceModel.voiceToolTip.exp_remain'),

  /* --- 内循环账号--- */

  inner_notSubscribed_notSubscribed: () => t('workspace.agentApp.voiceModel.voiceToolTip.inner_notSubscribed_notSubscribed'),

  inner_subscribed_notSubscribed: () => t('workspace.agentApp.voiceModel.voiceToolTip.inner_subscribed_notSubscribed'),

  inner_notSubscribed_subscribed: () => t('workspace.agentApp.voiceModel.voiceToolTip.inner_notSubscribed_subscribed'),

  /* 特殊：未领取 */
  notInit: () => t('workspace.agentApp.voiceModel.voiceToolTip.notInit')
}

export const asrToolTipContent = {
  /* ---------- ① ASR已订购 ---------- */
  subscribed: () => t('workspace.agentApp.voiceModel.asrToolTip.subscribed'),

  /* ---------- ② ASR未订购 ---------- */
  remain: () => t('workspace.agentApp.voiceModel.asrToolTip.remain'),

  notInit: () => t('workspace.agentApp.voiceModel.asrToolTip.notInit'),

  empty: () => t('workspace.agentApp.voiceModel.asrToolTip.empty'),

  exp: () => t('workspace.agentApp.voiceModel.asrToolTip.exp'),

  inner_notSubscribed: () => t('workspace.agentApp.voiceModel.asrToolTip.inner_notSubscribed')
}

export const ttsToolTipContent = {
  /* ---------- ① TTS已订购 ---------- */
  subscribed: () => t('workspace.agentApp.voiceModel.ttsToolTip.subscribed'),

  /* ---------- ② TTS未订购 ---------- */
  remain: () => t('workspace.agentApp.voiceModel.ttsToolTip.remain'),

  notInit: () => t('workspace.agentApp.voiceModel.ttsToolTip.notInit'),

  empty: () => t('workspace.agentApp.voiceModel.ttsToolTip.empty'),

  exp: () => t('workspace.agentApp.voiceModel.ttsToolTip.exp'),

  inner_notSubscribed: () => t('workspace.agentApp.voiceModel.ttsToolTip.inner_notSubscribed')
}

export const getVoiceTextKey = (v) => {
  const { isAsrSubscribed, isTtsSubscribed, init, asrRemain, ttsRemain, expEnd } = v

  const asr = isAsrSubscribed ? 'subscribed' : !init ? 'notInit' : expEnd ? 'exp' : asrRemain ? 'remain' : 'empty'
  const tts = isTtsSubscribed ? 'subscribed' : !init ? 'notInit' : expEnd ? 'exp' : ttsRemain ? 'remain' : 'empty'
  const useUser = useUserStore()
  // 内循环账号没有免费额度，只能订购
  if (useUser.userInfo.isInnerUser) {
    if (isAsrSubscribed && isTtsSubscribed) return 'subscribed_subscribed'
    if (isAsrSubscribed && !isTtsSubscribed) return 'inner_subscribed_notSubscribed'
    if (!isAsrSubscribed && isTtsSubscribed) return 'inner_notSubscribed_subscribed'
    return 'inner_notSubscribed_notSubscribed'
  }

  // 都未订购且已领取，但部分有剩余的情况
  if (!isAsrSubscribed && !isTtsSubscribed) {
    if (!init) return 'notInit_notInit'
    if (expEnd) return 'exp_exp'
    if (!asrRemain && !ttsRemain) return 'empty_empty'
    if (asrRemain && !ttsRemain) return 'remain_empty'
    if (!asrRemain && ttsRemain) return 'empty_remain'
    return 'remain_remain' // 都有剩余
  }

  // 其他组合直接拼
  return `${asr}_${tts}`
}

export const getAsrTextKey = (v) => {
  const { isAsrSubscribed, init, asrRemain, expEnd } = v

  const asr = isAsrSubscribed ? 'subscribed' : !init ? 'notInit' : expEnd ? 'exp' : asrRemain ? 'remain' : 'empty'

  const useUser = useUserStore()
  // 内循环账号没有免费额度，只能订购
  if (useUser.userInfo.isInnerUser) {
    if (isAsrSubscribed) return 'subscribed'
    if (!isAsrSubscribed) return 'inner_notSubscribed'
    return 'inner_notSubscribed'
  }

  return `${asr}`
}

export const getTtsTextKey = (v) => {
  const { isTtsSubscribed, init, ttsRemain, expEnd } = v

  const asr = isTtsSubscribed ? 'subscribed' : !init ? 'notInit' : expEnd ? 'exp' : ttsRemain ? 'remain' : 'empty'

  const useUser = useUserStore()
  // 内循环账号没有免费额度，只能订购
  if (useUser.userInfo.isInnerUser) {
    if (isTtsSubscribed) return 'subscribed'
    if (!isTtsSubscribed) return 'inner_notSubscribed'
    return 'inner_notSubscribed'
  }

  return `${asr}`
}

export function useTooltipHtml(voiceStatus, contentMap, keyFn) {
  return computed(() => {
    const key = keyFn(voiceStatus)
    const rawValue = contentMap[key]
    let txt = typeof rawValue === 'function' ? rawValue() : rawValue || ''

    // 替换占位符为可点击元素
    txt = txt
      .replace(/{helpDoc}/g, `<span class=”click-item” data-action=”helpCenter”> ${t('common.helpDoc')} </span>`)
      .replace(/{subscribe}/g, '<span class=”click-item” data-action=”subscribe”> 订购 </span>')
      .replace(/{receive}/g, '<span class=”click-item” data-action=”receive”> 领取 </span>')

    return txt
  })
}

export const getIcon = (iconName) => {
  const iconTypeList = [...iconList].map((item) => item.name)
  if (iconTypeList.includes(iconName)) {
    return iconList.find((s) => s.name === iconName)?.img
  } else {
    return iconName
  }
}
