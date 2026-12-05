const portalSections = {
  southern: {
    capabilitiesTitle: '平台能力',
    capabilitiesIntro: '从选型试用到应用接入和用量回看，按团队分工使用模型服务。',
    capabilities: [
      { id: 'experience', title: '在线体验', description: '用已授权模型试跑服务问答、摘要或文案任务，先看输出是否适用。' },
      { id: 'market', title: '模型目录', description: '查看当前空间可用的模型和使用权限，按业务需要选型。' },
      { id: 'keys', title: '应用接入', description: '在获授权项目中管理 API 密钥，供内部应用调用。' },
      { id: 'usage', title: '用量追踪', description: '查看调用次数和 Token 用量，了解试用和接入后的变化。' },
    ],
    advantages: [
      { title: '常用服务集中', description: '业务、运行与技术团队从同一入口找到适用服务。' },
      { title: '先验证再接入', description: '先用已有权限试跑任务，再在项目中配置调用。' },
      { title: '项目用量可查', description: '项目成员按权限查看调用情况，便于复盘使用。' },
    ],
    scenariosTitle: '南航业务场景',
    scenariosIntro: '从旅客服务、地面运行和内部应用开发挑一个任务开始。',
    scenarios: [
      {
        id: 'passenger-service', title: '旅客服务', description: '使用已审核的服务口径，整理面向乘客的回复草稿。',
        examples: ['整理行李与值机常见问题', '起草中英双语服务答复'], service: 'experience', icon: 'experience',
      },
      {
        id: 'ground-operations', title: '地面运行', description: '把班组掌握的资料整理成交接和复盘需要的信息。',
        examples: ['提炼班组交接要点', '整理现场服务复盘提纲'], service: 'experience', icon: 'usage',
      },
      {
        id: 'airline-development', title: '应用开发', description: '为内部应用选定已授权模型，按接入说明完成项目内验证。',
        examples: ['核对项目的模型权限', '验证客户端配置与调用'], service: 'tools', icon: 'tools',
      },
    ],
    finalTitle: '打开南航模型工作台',
    finalDescription: '选择你的项目，查看模型、密钥和用量。',
  },
  citicgroup: {
    capabilitiesTitle: '平台能力',
    capabilitiesIntro: '集团成员在各自空间查看模型授权，按项目接入和跟踪调用。',
    capabilities: [
      { id: 'market', title: '模型授权', description: '查看当前空间提供的模型及使用权限，让项目选型有据可依。' },
      { id: 'keys', title: '项目密钥', description: '在获授权项目中管理 API 密钥，为项目应用完成接入。' },
      { id: 'usage', title: '项目用量', description: '查看可访问项目的调用次数和 Token 用量，为内部复盘提供依据。' },
      { id: 'experience', title: '在线体验', description: '用已授权模型验证文档摘要、问答和研发辅助任务。' },
    ],
    advantages: [
      { title: '集团统一入口', description: '成员单位使用同一门户，在所属空间找到已开放服务。' },
      { title: '调用归属清楚', description: '模型权限和密钥按项目管理，开发团队在授权范围内接入。' },
      { title: '用量便于复盘', description: '以项目为单位查看调用情况，支持团队内部复盘。' },
    ],
    scenariosTitle: '集团应用场景',
    scenariosIntro: '从成员单位的办公、研发和项目管理任务出发。',
    scenarios: [
      {
        id: 'group-office', title: '成员单位办公', description: '从有权使用的制度和业务资料中提取要点，形成摘要或问答草稿。',
        examples: ['提炼制度变更要点', '整理内部流程常见问题'], service: 'experience', icon: 'experience',
      },
      {
        id: 'project-integration', title: '项目应用接入', description: '研发团队按所属项目使用已授权模型，将验证后的调用接入业务应用。',
        examples: ['确认项目可用模型', '管理应用调用的 API 密钥'], service: 'keys', icon: 'keys',
      },
      {
        id: 'usage-review', title: '项目用量复盘', description: '项目负责人根据可见的调用与用量数据，了解接入进展并盘点模型使用。',
        examples: ['对比不同时段的调用趋势', '梳理项目的 Token 用量'], service: 'usage', icon: 'usage',
      },
    ],
    finalTitle: '进入中信集团模型工作台',
    finalDescription: '在所属空间找到你的项目和已授权服务。',
  },
  applications: {
    capabilitiesTitle: '平台能力',
    capabilitiesIntro: '用已授权的模型验证任务，再选择接入方式。',
    capabilities: [
      { id: 'market', title: '查看模型目录', description: '了解当前空间可以使用哪些模型。' },
      { id: 'experience', title: '在线验证效果', description: '在体验中心试用模型并调整任务要求。' },
      { id: 'tools', title: '接入应用', description: '通过现有项目密钥和接入指南继续开发。' },
    ],
    scenariosTitle: '应用场景',
    scenariosIntro: '从有权使用的工作资料出发，先验证一个小任务。',
    scenarios: [
      { id: 'answers', title: '知识问答', description: '基于已有资料整理问题和答复草稿。', examples: ['梳理常见问题', '为回复标明待核实信息'], service: 'experience', icon: 'experience' },
      { id: 'documents', title: '文档整理', description: '提炼要点并整理为便于检查的交付内容。', examples: ['提取会议行动项', '将长文整理为简报'], service: 'experience', icon: 'market' },
      { id: 'development', title: '应用开发', description: '按项目选择模型并验证工具接入。', examples: ['检查 API 说明', '试用现有客户端'], service: 'tools', icon: 'tools' },
    ],
    finalTitle: '开始使用模型服务',
    finalDescription: '进入用户控制台，查看当前空间的模型和项目。',
  },
};

const servicesTitles = {
  catalog: '模型与服务目录',
  playground: '开发服务',
};

const trialTasks = [
  { title: '内容提炼', prompt: '请把工作记录整理为三点摘要，并单独列出需要核实的信息。' },
  { title: '文案起草', prompt: '请给项目组起草一封简短通知，说明变更、时间和下一步。' },
  { title: '开发辅助', prompt: '请为这段接口说明整理请求字段，并列出需要验证的边界条件。' },
];

const planGuide = [
  { title: '可用额度', description: '查看计量单位、额度和扣减规则。' },
  { title: '使用周期', description: '确认有效期和额度结转规则。' },
  { title: '模型范围', description: '核对所需模型是否在套餐范围内。' },
];

function storyDefaults(templateId, layout) {
  return Object.hasOwn(portalSections, templateId) ? portalSections[templateId]
    : layout === 'panorama' ? portalSections.applications : {};
}

export function portalRegionIcons(templateId, layout) {
  const { capabilities = [], scenarios = [] } = storyDefaults(templateId, layout);
  return {
    capabilities: capabilities.map(({ id }) => id),
    scenarios: scenarios.map(({ icon }) => icon),
  };
}

export function resolvePortalRegions(templateId, layout, overrides = {}, portal) {
  const story = storyDefaults(templateId, layout);
  const defaults = {
    primaryLabel: portal?.actions.find(({ id }) => id === portal.lead)?.label || '进入用户控制台',
    servicesTitle: servicesTitles[layout] || '常用服务',
    capabilitiesTitle: story.capabilitiesTitle || '平台能力',
    capabilitiesIntro: story.capabilitiesIntro || '',
    capabilities: (story.capabilities || []).map(({ title, description }) => ({ title, description })),
    advantagesTitle: '平台优势',
    advantages: story.advantages || [],
    scenariosTitle: story.scenariosTitle || '应用场景',
    scenariosIntro: story.scenariosIntro || '',
    scenarios: (story.scenarios || []).map(({ title, description, examples, service }) => ({ title, description, examples, service })),
    finalTitle: story.finalTitle || '',
    finalDescription: story.finalDescription || '',
    searchPlaceholder: '搜索模型目录、API 密钥或用量',
    modelsCategory: '模型与体验',
    accessCategory: '开发接入',
    accountCategory: '用量与订购',
    trials: trialTasks,
    plansTitle: '比较套餐',
    planItems: !portal || portal.services.includes('plans') ? planGuide : [],
  };
  const content = { ...defaults, ...overrides };
  for (const field of ['primaryLabel', 'servicesTitle', 'capabilitiesTitle', 'advantagesTitle', 'scenariosTitle',
    'modelsCategory', 'accessCategory', 'accountCategory', 'plansTitle']) {
    if (!content[field]?.trim()) content[field] = defaults[field];
  }
  return content;
}
