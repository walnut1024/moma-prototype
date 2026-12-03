/**
 * 静态订购页面 Demo — Mock 数据
 * 数据来自真实 API（111.63.69.80:9443），共 22 个按量计费规格。
 * 字段结构与真实组件期望完全一致（含 _disabled/_checked 运行时字段）。
 */

// ECSC 项目列表（真实数据，字段：id/name）
export const projectList = [
  { id: '048924d9a5f14beab3030afcf5c66bdd', name: '需方部门_defaultProject' },
  { id: '1544009725791555584', name: 'default' }
]

// 按量计费规格列表（真实 API 返回的 bill 数组，22 个）
// 额外添加 _disabled(=isOrdered) 和 _checked(=false) 运行时字段
const rawBill = [
  {
    chaGroupId: '26080412310002',
    chaGroupName: 'DeepSeek-R1',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's1', sceneName: '输出tokens', fee: '16', unit: '百万tokens' },
      { sceneId: 's2', sceneName: '输入tokens', fee: '4', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's2',
    chaGroupName: 'DeepSeek-R1-0528',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's3', sceneName: '输出tokens', fee: '16', unit: '百万tokens' },
      { sceneId: 's4', sceneName: '输入tokens', fee: '4', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's3',
    chaGroupName: 'DeepSeek-R1-Distill-Llama-70B',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's5', sceneName: '输出tokens', fee: '4.13', unit: '百万tokens' },
      { sceneId: 's6', sceneName: 'tokens资费', fee: '4.13', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's4',
    chaGroupName: 'DeepSeek-R1-Distill-Llama-8B',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's7', sceneName: '输出tokens', fee: '0.42', unit: '百万tokens' },
      { sceneId: 's8', sceneName: 'tokens资费', fee: '0.42', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's5',
    chaGroupName: 'DeepSeek-R1-Distill-Qwen-14B',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's9', sceneName: '输出tokens', fee: '0.7', unit: '百万tokens' },
      { sceneId: 's10', sceneName: 'tokens资费', fee: '0.7', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's6',
    chaGroupName: 'DeepSeek-R1-Distill-Qwen-32B',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's11', sceneName: 'tokens资费', fee: '1.26', unit: '百万tokens' },
      { sceneId: 's12', sceneName: '输出tokens', fee: '1.26', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's7',
    chaGroupName: 'DeepSeek-V2-Lite-Chat',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's13', sceneName: 'tokens资费', fee: '1.33', unit: '百万tokens' },
      { sceneId: 's14', sceneName: '输出tokens', fee: '1.33', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's8',
    chaGroupName: 'DeepSeek-V3',
    domainType: 'TEXT',
    isOrdered: true,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's15', sceneName: '输入tokens', fee: '2', unit: '百万tokens' },
      { sceneId: 's16', sceneName: '输出tokens', fee: '8', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's9',
    chaGroupName: 'DeepSeek-V3-0324',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's17', sceneName: '输入tokens', fee: '2', unit: '百万tokens' },
      { sceneId: 's18', sceneName: '输出tokens', fee: '8', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's10',
    chaGroupName: 'DeepSeek-V3.1',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'CMSS',
    scenes: [
      { sceneId: 's19', sceneName: '输入tokens', fee: '2', unit: '百万tokens' },
      { sceneId: 's20', sceneName: '输出tokens', fee: '8', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's11',
    chaGroupName: 'DeepSeek-V3.2',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's21', sceneName: '输入tokens', fee: '2', unit: '百万tokens' },
      { sceneId: 's22', sceneName: '输出tokens', fee: '8', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's12',
    chaGroupName: 'DeepSeek-V4-Flash',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's23', sceneName: '输出tokens', fee: '2', unit: '百万tokens' },
      { sceneId: 's24', sceneName: '输入tokens', fee: '1', unit: '百万tokens' },
      { sceneId: 's25', sceneName: '输入tokens（夜间）', fee: '0.5', unit: '百万tokens' },
      { sceneId: 's26', sceneName: '输出tokens（夜间）', fee: '1', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's13',
    chaGroupName: 'GLM-5.1',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's27', sceneName: '输出tokens', fee: '28', unit: '百万tokens' },
      { sceneId: 's28', sceneName: '输入tokens', fee: '8', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's14',
    chaGroupName: 'MiniMax-M2.5',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's29', sceneName: '输出tokens', fee: '8.4', unit: '百万tokens' },
      { sceneId: 's30', sceneName: '输入tokens', fee: '2.1', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's15',
    chaGroupName: 'QwQ-32B',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's31', sceneName: '输出tokens', fee: '6', unit: '百万tokens' },
      { sceneId: 's32', sceneName: '输入tokens', fee: '2', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's16',
    chaGroupName: 'Qwen2.5-14B-Instruct',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's33', sceneName: '输出tokens', fee: '3', unit: '百万tokens' },
      { sceneId: 's34', sceneName: '输入tokens', fee: '1', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's17',
    chaGroupName: 'Qwen2.5-14B-Instruct-1M',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's35', sceneName: '输入tokens', fee: '1', unit: '百万tokens' },
      { sceneId: 's36', sceneName: '输出tokens', fee: '3', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's18',
    chaGroupName: 'Qwen2.5-32B-Instruct',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's37', sceneName: '输出tokens', fee: '6', unit: '百万tokens' },
      { sceneId: 's38', sceneName: '输入tokens', fee: '2', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's19',
    chaGroupName: 'Qwen2.5-72B-Instruct',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's39', sceneName: '输出tokens', fee: '12', unit: '百万tokens' },
      { sceneId: 's40', sceneName: '输入tokens', fee: '4', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's20',
    chaGroupName: 'Qwen2.5-72B-Instruct-64K',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's41', sceneName: '输出tokens', fee: '12', unit: '百万tokens' },
      { sceneId: 's42', sceneName: '输入tokens', fee: '4', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's21',
    chaGroupName: 'Qwen2.5-7B-Instruct',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's43', sceneName: '输入tokens', fee: '0.5', unit: '百万tokens' },
      { sceneId: 's44', sceneName: '输出tokens', fee: '1', unit: '百万tokens' }
    ]
  },
  {
    chaGroupId: 's22',
    chaGroupName: 'Qwen3-32B',
    domainType: 'TEXT',
    isOrdered: false,
    providerName: 'ZHENZE',
    scenes: [
      { sceneId: 's45', sceneName: '输入tokens', fee: '2', unit: '百万tokens' },
      { sceneId: 's46', sceneName: '输出tokens（思考模式）', fee: '20', unit: '百万tokens' },
      { sceneId: 's47', sceneName: '输出tokens（非思考模式）', fee: '8', unit: '百万tokens' }
    ]
  }
]

// 添加 _disabled 和 _checked 运行时字段
export const specGroupList = rawBill.map((item) => ({
  ...item,
  _disabled: item.isOrdered,
  _checked: false
}))

// Token Plan 团队版规格（真实 API 返回的 month 数组）
export const monthSpecList = [
  {
    chaGroupId: '26070317300001',
    chaGroupName: 'Token Plan 团队版',
    domainType: 'UNKNOWN',
    isOrdered: false,
    providerName: 'CMSS',
    scenes: [{ sceneId: '26070317300001', sceneName: 'Token Plan 团队版', fee: '5000', unit: '个' }]
  }
]
// 筛选项与模型类别中文映射已单点收敛至 @moma/shared modelDomain 注册表（index.vue 经 helper 引用），本地副本删除
