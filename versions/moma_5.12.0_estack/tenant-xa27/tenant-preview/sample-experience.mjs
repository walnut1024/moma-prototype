import { limitTextOutput } from '../../src/project-call.mjs'

export const isLocalSession = id => typeof id === 'string' && id.startsWith('local-chat-')

export function newLocalSession(parent) {
  const sessionId = 'local-chat-' + crypto.randomUUID()
  return { sessionId, compareId: isLocalSession(parent) ? parent : sessionId }
}

// Only the visible chat owns the messages. Never forward a local session to the market.
function reply(question, systemPrompt, variant) {
  const exact = systemPrompt.match(/只(?:需)?(?:回复|输出|回答)[：:\s“「"]*([\p{L}\p{N} ，。！？.!?-]{1,80})/u)
  if (exact) return exact[1]
  if (/初稿|邮件/.test(question)) {
    const subject = variant % 2 ? '初稿请审阅，烦请反馈修改意见' : '请协助确认初稿内容'
    return '主题：' + subject + '\n\n____，你好！\n\n初稿已整理好，接下来准备根据大家的意见定稿。\n\n方便的话，请在 ____ 月 ____ 日 17:00 前把意见发给我，以便我统一修改。\n\n你只需确认内容是否准确、有无遗漏。需要调整的地方直接批注即可，若没有修改意见，回复“确认”就好。谢谢！'
  }
  if (/周报/.test(question)) {
    return (variant % 2 ? 'AI 平台迭代进展' : 'AI 平台项目周报') + '\n\n- 本周成果：待补充本轮交付的功能、解决的问题及用户反馈。\n- 项目进展：待补充已验收的功能和仍需验证的场景。\n- 风险与协调：待补充当前阻碍、协调人及预计解决时间。\n- 下周计划：复核遗留问题，确认下一轮迭代范围和验收标准。'
  }
  if (/推广|智能体/.test(question)) {
    const scene = variant % 2 ? '新员工入职咨询' : '差旅制度查询'
    return '建议先在一个部门试点' + scene + '，减少重复答疑和查找资料的时间。\n\n1. 汇总高频问题，标明权威文档、维护人和可见范围。\n2. 让智能体检索原文，给出带出处的回答，并生成可编辑的文档初稿。\n3. 邀请一线同事试用，记录答错、找不到依据和节省时间的场景。\n4. 按周比较处理耗时和回答准确率，再决定是否推广。\n\n沿用原文档权限。找不到可靠依据时转交负责人，重要内容由人工复核。'
  }
  if (/通知|交材料/.test(question)) {
    return '正式通知版\n\n请各位于下周提交相关材料，方便统一汇总，确保后续工作按计划进行。感谢配合。\n\n友好提醒版\n\n' +
      (variant % 2 ? '辛苦大家下周把材料发来，留出时间一起核对。谢谢！' : '提醒一下，材料下周要汇总啦。还没交的同事请记得提交，谢谢大家！') +
      '\n\n简洁群消息版\n\n材料请在下周提交，已交的同事可忽略，谢谢！'
  }
  if (/^(hi|hello)\b/i.test(question)) return 'Hello! What would you like to work on today?'
  if (/^(你好|您好|在吗|嗨)/.test(question)) {
    return ['你好！今天想一起解决什么问题？','你好！我可以帮你起草邮件、整理周报或梳理方案。','你好！把你的想法发给我，我们可以一起整理。','你好！今天想从哪件事开始？'][variant]
  }
  return ['你希望得到一份简短结论，还是一套可以照着做的步骤？','可以补充一下使用场景和目标读者吗？这样更容易确定内容的重点。','建议先明确目标、已有条件和期望结果。你最希望先解决哪个问题？','请提供一段相关材料，或举一个具体的例子，我可以帮你梳理要点。'][variant]
}

export async function streamLocalReply(index, {prompt, systemPrompt = '', temperature = 0.7, topP = 0.9, maxTokens}, messageId, callbacks) {
  if (callbacks.signal.aborted) return
  const variant = (index + Math.round(temperature * 10) + Math.round(topP * 10)) % 4
  const answer = reply(prompt.trim(), systemPrompt, variant)
  const text = /一句话|简短回答/.test(systemPrompt) ? answer.split(/(?<=[。？！])|\n/)[0] : answer
  const chars = Array.from(limitTextOutput(text, maxTokens))
  const step = Math.ceil(chars.length / 20)
  callbacks.onopen({ok:true})
  for (let start = 0; start < chars.length; start += step) {
    if (callbacks.signal.aborted) return
    await callbacks.onmessage({event:'',data:JSON.stringify({
      messageId, content:chars.slice(0,start + step).join(''),
      finishReason:start + step >= chars.length ? 'STOP' : undefined
    })})
    if (start + step < chars.length) await new Promise(resolve => setTimeout(resolve, 45))
  }
}
