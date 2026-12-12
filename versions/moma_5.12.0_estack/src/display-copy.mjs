// Format fixture implementation notes for product display without changing stored records.
const phrases = [
  ['生成的示例结果。', '生成的示例内容。'],
  ['示例科技有限公司', '云启科技有限公司'],
  ['产品演示、迁移建议或专属报价', '产品咨询、迁移建议或专属报价'],
  ['识别结果为演示内容。', '此识别结果为示例。'],
  ['本页面为本地原型演示，不代表真实模型输出。', '此回复为示例，使用前请核验内容。'],
  ['这是一段语音转写的示例结果。正式接入模型后，这里将显示所录音频的实际识别内容。', '（语音转写示例）大家好，今天我们讨论项目进度。请各位先介绍当前任务的完成情况，再确认下一阶段的工作安排。'],
  ['演示环境', '运营中心'],
  ['多供应商接入与计价示例。映射和价格用于原型演示。', '各服务商的模型映射和价格仅作示例。'],
  ['能力及价格为演示配置。', '能力和价格仅作示例。'],
  ['（演示配置）', '（示例）'],
  ['演示供应商', '示例服务商'],
  ['演示：账号异常，暂停个人空间访问', '账号异常，暂停个人空间访问'],
  ['演示接入验证', '接入验证示例'],
  ['模拟验证供应服务', '供应服务验证示例'],
  ['模拟连接测试', '连接测试示例'],
  ['模拟地址、凭证和协议检查通过', '服务地址、凭证和协议检查通过（示例）'],
  ['模拟上游连接超时', '上游连接超时（示例）'],
  ['模拟鉴权失败', '鉴权失败（示例）'],
  ['模拟协议不兼容', '接口格式不兼容（示例）'],
  ['模拟失败：连接超时', '连接超时（示例）'],
  ['模拟成功', '检查通过（示例）'],
  ['邀请成员（模拟）', '邀请成员'],
  ['模拟接受邀请', '确认加入'],
  ['重新邀请（模拟）', '重新邀请'],
];

export function displaySmartRouteName(route) {
  return route?.id === 'route-demo-001' && route.name === 'demo-route' ? 'primary-route' : route?.name || '';
}

// Only format an unchanged preset value. The form keeps the original text until the user edits it.
export function displayPresetDescription(record, description = record?.description ?? '') {
  if (description !== record?.description) return description;
  if (record?.id?.toLowerCase() === 'supplier-template-' + record?.modelId &&
      description === record.name + ' 的模型资料演示记录，具体能力规格待核对。') return '具体能力规格待核对。';
  if (description === '用于原型模拟') {
    if (record.modelId === 'deepseek-v4-pro' && ['model-1', 'preset-deepseek-v4-pro'].includes(record.id)) return '对话、文本生成';
    if (record.modelId === 'seedance-2.5' && record.id === 'preset-seedance-2.5') return '文生视频';
  }
  if (description === '原型模拟服务商' && record.onboardingPresetId === 'prototype-linkage' &&
      ['provider-self', 'preset-supplier-aliyun', 'preset-supplier-deepseek', 'provider-zhipu-direct'].includes(record.id)) return '预置服务商';
  return description;
}

// Never replace a fragment inside a department name, custom note or audit record.
const sampleText = new Map(phrases);
export function displayBusinessCopy(value) {
  return sampleText.get(value) ?? value;
}

export function displayAdminBusinessCopy(value) {
  const text = displayBusinessCopy(value);
  return text === '供应商' ? '服务商' : text;
}
