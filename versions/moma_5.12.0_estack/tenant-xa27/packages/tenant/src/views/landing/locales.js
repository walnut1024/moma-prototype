export const LOCALES = {
  landing: {
    zh: {
      brandName: '雄安国际大模型服务平台',
      brandEn: 'XA International Token Hub',
      navConsole: '管理控制台',
      heroTitle: '雄安国际大模型服务平台',
      heroTitleEn: 'XA INTERNATIONAL TOKEN HUB',
      heroDesc:
        '提供统一认证访问、统一模型调度、统一服务等级、统一运维运营、统一计量计费，内置的路由引擎支持"成本优先""效果优先""均衡优先"三种策略，根据请求特征自动匹配当前最适合的模型，避免项目陷入"烧钱式"试错，大幅降低从"技术尝鲜"到"规模应用"的门槛。',
      btnOrder: '立即订购',
      btnConsole: '立即使用',
      heroStatsLabel: '平台能力数据',
      heroStats: [
        { value: '30T', label: '月度Token调用总量' },
        { value: '100K', label: '全球用户' },
        { value: '20+', label: '模型服务商' },
        { value: '300+', label: '可用大模型' }
      ],
      sectionOpc: 'OPC专区',
      opcSubtitle: '精选AI产品，助力一人公司',
      opcTabs: [
        { key: 'personal', label: 'Token Plan个人版' },
        { key: 'team', label: 'Token Plan团队版' }
      ],
      opcPlans: {
        personal: [
          { badge: '新手尝鲜', badgeColor: 'orange', title: 'Token套餐-10元-月包', desc: '新手尝鲜，入门首选', price: '¥10/月 1000万tokens' },
          { badge: '性能升级', badgeColor: 'green', title: 'Token套餐-40元-月包', desc: '高频办公，性能升级', price: '¥40/月 4000万tokens' },
          { badge: '高频开发', badgeColor: 'purple', title: 'Token套餐-100元-月包', desc: '高频AI开发，配额大幅提升', price: '¥100/月 1亿tokens' }
        ],
        team: [
          { badge: 'Lite版', badgeColor: 'orange', title: '团队版-Lite', desc: '团队协作，商用稳定保障', price: '¥200/月 2亿tokens' },
          { badge: 'Pro版', badgeColor: 'green', title: '团队版-Pro', desc: '高频首选，配额可调', price: '¥1000/月 10亿tokens' },
          { badge: 'Max版', badgeColor: 'purple', title: '团队版-Max', desc: '极致额度加持，重度开发首选', price: '¥5000/月 50亿tokens' }
        ]
      },
      sectionCompare: '套餐功能对比',
      compareSubtitle: '个人版 / 团队版 两档套餐在各项服务指标上的差异一目了然，辅助您做出最优购买决策',
      compareMetricLabel: '服务指标',
      compareNote: '以上指标仅供参考，具体以平台实际售卖规则为准',
      comparePlans: [
        { key: 'personal', name: '个人版', price: '¥10 – ¥100/月' },
        { key: 'team', name: '团队版', price: '¥200 – ¥5000/月' }
      ],
      compareRows: [
        { label: '适用对象', personal: '个人开发者 / 尝鲜用户', team: '小型团队 / 初创企业' },
        { label: '月度 Token 额度', personal: '1,000万 ~ 1亿 tokens', team: '2亿 ~ 50亿 tokens' },
        {
          label: '可调用模型范围',
          personal: 'CMSS/GLM-5.1、ZHENZE/GLM-5.1、CMSS/GLM-5.2、CMSS/Kimi-K3',
          team: 'CMSS/GLM-5.1、ZHENZE/GLM-5.1、CMSS/GLM-5.2、CMSS/Kimi-K3'
        }
      ],
      sectionFeatures: '平台功能',
      featureSubtitle: '四大核心能力，构建可信、可管、可运营的 AI 服务底座',
      features: [
        { title: '多模型聚合', desc: '汇聚各类优质AI模型，打破模型孤岛，实现能力的集中管理与全面展示' },
        {
          title: '智能路由调度',
          desc: '根据用户请求的特征，自动选择最优的模型进行处理，优势在于动态感知与智能调度、策略灵活可控以及实现AI资源的最优配置。'
        },
        { title: '全链路可观测', desc: '实时采集Token消耗、模型调用次数等各链路数据，精准统计各模型资源使用情况，为成本分析提供数据支撑。' },
        { title: '安全管控', desc: '覆盖身份认证、数据处理、模型准入、输出内容与审计全流程，全方位保障用户数据安全与合规，构建可信 AI 服务环境' }
      ],
      sectionAdvantages: '平台优势',
      advantageSubtitle: '以统一入口、统一调度和统一治理释放 AI 规模化价值',
      advantages: [
        { subtitle: '更开放', title: '生态繁荣', desc: '汇聚开源/自研/三方主流模型，覆盖多行业多场景需求。' },
        { subtitle: '更高效', title: '算力价值最大化', desc: '智能匹配适配模型，避免资源冗余浪费，让AI算力输出精准对接需求场景。' },
        { subtitle: '更全面', title: '能力边界无盲区', desc: '整合各类AI模型能力，不再受单一模型局限，一站式满足多样业务需求。' },
        { subtitle: '更可靠', title: '全链路安全护航', desc: '从身份核验到输出审计全流程管控，保障数据安全合规，让AI使用无忧。' }
      ],
      sectionScenarios: '应用场景',
      scenarioSubtitle: '覆盖客服、创作、研发与分析等高频业务，加速模型能力落地见效',
      scenarios: [
        {
          key: 'customer-service',
          label: '智能客服',
          title: '智能客服',
          intro: '为企业提供智能客服解决方案，通过自动选择最优模型，实现更智能、高效的客户服务，7x24小时响应，提升客户满意度与服务效率。',
          scenarios: [
            { label: '在线客服支持', text: '自动回答常见问题，如订单状态查询、退换货流程、产品使用指南等，减少人工介入，提升响应速度。' },
            { label: '客户投诉处理', text: '快速响应和处理客户的投诉，提供解决方案，提升客户满意度。' },
            { label: '售后服务支持', text: '提供产品使用指导、故障排查等服务，延长产品生命周期，增加客户黏性。' }
          ],
          value: '提升客户满意度：7x24小时全天候服务，快速响应客户需求，提供准确、一致的信息，增强客户信任度和忠诚度。'
        },
        {
          key: 'content-creation',
          label: '内容创作',
          title: '内容创作',
          intro: '面向内容创作者及营销从业者，提供覆盖文案、图像、视频的全品类智能内容生成能力，一站式满足多元创作需求。',
          scenarios: [
            { label: '营销文案生成', text: '自动生成广告语、产品描述、社交媒体帖子等，提高创作效率。' },
            { label: '创意图像生成', text: '根据描述生成高质量的创意图像，用于海报、封面设计等。' },
            { label: '视频脚本创作', text: '自动生成视频脚本，包括对话、场景描述等，简化视频制作流程。' }
          ],
          value:
            '提升创作效率：依托模型广场的丰富优质模型库，实现高质量内容的快速产出，大幅压缩创作周期，让创作者从重复性工作中解放，专注于创意打磨与价值提升。'
        },
        {
          key: 'code-development',
          label: '代码开发',
          title: '代码开发',
          intro:
            '为开发者提供强大的代码生成与辅助能力，根据不同的开发需求，智能推荐并选择最适合的代码生成模型，自动补全、调试代码，大幅提升开发效率与代码质量。',
          scenarios: [
            { label: '代码自动生成', text: '根据需求描述自动生成代码框架和核心逻辑，减少手动编写代码的时间。' },
            { label: '代码补全与提示', text: '在编写代码过程中提供智能补全和实时语法提示，提高编码速度和准确性。' },
            { label: '代码调试与优化', text: '自动检测代码中的错误和性能瓶颈，提供优化建议，提升代码质量。' }
          ],
          value: '提升开发效率：通过智能推荐和自动补全功能，显著缩短开发周期，提高开发效率。'
        },
        {
          key: 'data-analysis',
          label: '数据分析',
          title: '数据分析',
          intro: '赋能企业深度数据分析，利用多模型的协同能力，对复杂数据进行更深度、更全面的挖掘与分析，洞察数据价值。',
          scenarios: [
            { label: '业务趋势分析', text: '通过多模型协同分析销售数据、用户行为等，预测未来趋势，制定战略决策。' },
            { label: '客户细分与画像', text: '对客户数据进行深度挖掘，形成详细的客户细分和画像，优化市场营销策略。' },
            { label: '风险评估与管理', text: '分析历史数据，识别潜在风险点，提供预警和管理建议，降低业务风险。' }
          ],
          value: '决策辅助：通过多模型协同分析，提供更全面、更深入的数据洞察，帮助企业做出更明智的决策。'
        }
      ],
      detailTitle: '典型场景',
      valueTitle: '优势/价值',
      finalTitle: '一站式大模型统一服务',
      finalSubtitle: '开启企业 AI 规模化落地',
      finalCta: '进入管理控制台',
      copyright: '© 2026 雄安国际大模型服务平台. 保留所有权利.',
      langToggle: 'EN'
    },
    en: {
      brandName: 'XA International Token Hub',
      brandEn: 'XA International Token Hub',
      navConsole: 'Console',
      heroTitle: 'XA INTERNATIONAL TOKEN HUB',
      heroTitleEn: 'XA INTERNATIONAL TOKEN HUB',
      heroDesc:
        'Provides unified authentication access, unified model scheduling, unified service levels, unified operations and maintenance, and unified metering and billing. The built-in routing engine supports three strategies—"Cost First", "Effect First", and "Balanced"—automatically matching the most suitable model based on request characteristics, avoiding costly trial-and-error and significantly lowering the barrier from prototyping to large-scale deployment.',
      btnOrder: 'Order Now',
      btnConsole: 'Use Now',
      heroStatsLabel: 'Platform metrics',
      heroStats: [
        { value: '30T', label: 'Monthly Token Calls' },
        { value: '100K', label: 'Global Users' },
        { value: '20+', label: 'Model Providers' },
        { value: '300+', label: 'Available Models' }
      ],
      sectionOpc: 'OPC Zone',
      opcSubtitle: 'Curated AI products for one-person companies',
      opcTabs: [
        { key: 'personal', label: 'Token Plan Personal' },
        { key: 'team', label: 'Token Plan Team' }
      ],
      opcPlans: {
        personal: [
          {
            badge: 'Starter',
            badgeColor: 'orange',
            title: 'Token Plan ¥10/mo',
            desc: 'Starter pack, entry-level choice',
            price: '¥10/mo 10M tokens'
          },
          {
            badge: 'Plus',
            badgeColor: 'green',
            title: 'Token Plan ¥40/mo',
            desc: 'Frequent office use, performance upgrade',
            price: '¥40/mo 40M tokens'
          },
          { badge: 'Pro', badgeColor: 'purple', title: 'Token Plan ¥100/mo', desc: 'Heavy AI dev, larger quota', price: '¥100/mo 100M tokens' }
        ],
        team: [
          {
            badge: 'Lite',
            badgeColor: 'orange',
            title: 'Team Lite',
            desc: 'Team collaboration, stable commercial support',
            price: '¥200/mo 200M tokens'
          },
          { badge: 'Pro', badgeColor: 'green', title: 'Team Pro', desc: 'Frequent use, adjustable quota', price: '¥1000/mo 1B tokens' },
          { badge: 'Max', badgeColor: 'purple', title: 'Team Max', desc: 'Maximum quota, heavy dev首选', price: '¥5000/mo 5B tokens' }
        ]
      },
      sectionCompare: 'Plan Comparison',
      compareSubtitle: 'Compare Personal and Team plans across key service metrics to make the best purchase decision',
      compareMetricLabel: 'Metric',
      compareNote: 'The above metrics are for reference only. Please refer to the actual sales rules on the platform.',
      comparePlans: [
        { key: 'personal', name: 'Personal', price: '¥10 – ¥100/mo' },
        { key: 'team', name: 'Team', price: '¥200 – ¥5000/mo' }
      ],
      compareRows: [
        { label: 'Target Users', personal: 'Individual developers / early adopters', team: 'Small teams / startups' },
        { label: 'Monthly Token Quota', personal: '10M – 100M tokens', team: '200M – 5B tokens' },
        {
          label: 'Available Models',
          personal: 'CMSS/GLM-5.1, ZHENZE/GLM-5.1, CMSS/GLM-5.2, CMSS/Kimi-K3',
          team: 'CMSS/GLM-5.1, ZHENZE/GLM-5.1, CMSS/GLM-5.2, CMSS/Kimi-K3'
        }
      ],
      sectionFeatures: 'Product Features',
      featureSubtitle: 'Four core capabilities for a trusted, governable, and operable AI service foundation',
      features: [
        {
          title: 'Multi-Model Aggregation',
          desc: 'Aggregates high-quality AI models from diverse sources, breaking model silos for centralized management and comprehensive showcase.'
        },
        {
          title: 'Intelligent Routing',
          desc: 'Automatically selects the optimal model based on request characteristics, featuring dynamic awareness, flexible strategy control, and optimal AI resource allocation.'
        },
        {
          title: 'Full-Chain Observability',
          desc: 'Real-time collection of Token consumption, model invocation counts, and other link data to precisely track resource usage and support cost analysis.'
        },
        {
          title: 'Security & Compliance',
          desc: 'Covers identity authentication, data processing, model onboarding, output content, and audit processes to ensure data security and build a trustworthy AI service environment.'
        }
      ],
      sectionAdvantages: 'Advantages',
      advantageSubtitle: 'Unify access, scheduling, and governance to unlock AI value at scale',
      advantages: [
        {
          subtitle: 'More Open',
          title: 'Ecosystem Prosperity',
          desc: 'Brings together open-source, self-developed, and third-party mainstream models, covering diverse industry and scenario needs.'
        },
        {
          subtitle: 'More Efficient',
          title: 'Maximize Compute Value',
          desc: 'Intelligently matches suitable models to avoid resource waste and precisely align AI compute with demand scenarios.'
        },
        {
          subtitle: 'More Comprehensive',
          title: 'No Capability Blind Spots',
          desc: 'Integrates diverse AI model capabilities to meet varied business needs in a one-stop approach, beyond single-model limitations.'
        },
        {
          subtitle: 'More Reliable',
          title: 'Full-Chain Security',
          desc: 'End-to-end control from identity verification to output auditing, ensuring data security and compliance for worry-free AI usage.'
        }
      ],
      sectionScenarios: 'Application Scenarios',
      scenarioSubtitle: 'Cover customer service, creation, development, and analytics to accelerate AI delivery',
      scenarios: [
        {
          key: 'customer-service',
          label: 'Smart Customer Service',
          title: 'Smart Customer Service',
          intro:
            'Provides intelligent customer service solutions by automatically selecting the optimal model, enabling smarter and more efficient service with 24/7 response, improving customer satisfaction and service efficiency.',
          scenarios: [
            {
              label: 'Online Support',
              text: 'Automatically answers common questions such as order status, return policies, and user guides, reducing manual intervention and improving response speed.'
            },
            {
              label: 'Complaint Handling',
              text: 'Quickly responds to and resolves customer complaints with actionable solutions, boosting satisfaction.'
            },
            {
              label: 'After-Sales Support',
              text: 'Provides product guidance and troubleshooting services, extending product lifecycle and increasing customer retention.'
            }
          ],
          value: 'Boost satisfaction: 24/7 service with fast, accurate, and consistent responses that build trust and loyalty.'
        },
        {
          key: 'content-creation',
          label: 'Content Creation',
          title: 'Content Creation',
          intro:
            'Empowers creators and marketers with full-category AI content generation covering copy, images, and video, meeting diverse creative needs in one place.',
          scenarios: [
            {
              label: 'Marketing Copy',
              text: 'Automatically generates ad copy, product descriptions, and social media posts to improve creation efficiency.'
            },
            { label: 'Creative Images', text: 'Generates high-quality creative images from descriptions for posters, cover designs, and more.' },
            {
              label: 'Video Scripts',
              text: 'Automatically creates video scripts including dialogue and scene descriptions, streamlining video production.'
            }
          ],
          value:
            'Accelerate creation: Leverage a rich model library for rapid high-quality content output, compressing production cycles and freeing creators to focus on creativity.'
        },
        {
          key: 'code-development',
          label: 'Code Development',
          title: 'Code Development',
          intro:
            'Provides powerful code generation and assistance capabilities, intelligently recommending the most suitable code generation model based on different development needs, with auto-completion, debugging, and significant improvements to development efficiency and code quality.',
          scenarios: [
            {
              label: 'Code Generation',
              text: 'Automatically generates code frameworks and core logic from requirement descriptions, reducing manual coding time.'
            },
            {
              label: 'Code Completion',
              text: 'Provides intelligent completion and real-time syntax hints during coding, improving speed and accuracy.'
            },
            {
              label: 'Debugging & Optimization',
              text: 'Automatically detects errors and performance bottlenecks, providing optimization suggestions to improve code quality.'
            }
          ],
          value:
            'Boost efficiency: Intelligent recommendations and auto-completion significantly shorten development cycles and improve productivity.'
        },
        {
          key: 'data-analysis',
          label: 'Data Analysis',
          title: 'Data Analysis',
          intro:
            'Empowers enterprises with deep data analysis by leveraging multi-model collaboration for deeper and more comprehensive mining and analysis, uncovering data value.',
          scenarios: [
            {
              label: 'Trend Analysis',
              text: 'Analyzes sales data and user behavior through multi-model collaboration to predict future trends and support strategic decisions.'
            },
            {
              label: 'Customer Segmentation',
              text: 'Deep-mining customer data to form detailed segments and personas, optimizing marketing strategies.'
            },
            {
              label: 'Risk Assessment',
              text: 'Analyzes historical data to identify potential risks, providing early warnings and management recommendations.'
            }
          ],
          value: 'Decision support: Broader, deeper data insights through multi-model collaboration to help businesses make smarter decisions.'
        }
      ],
      detailTitle: 'Typical Scenarios',
      valueTitle: 'Value & Benefits',
      finalTitle: 'Unified Large Model Scheduling Service',
      finalSubtitle: 'Kickstart enterprise AI at scale',
      finalCta: 'Enter Console',
      copyright: '© 2026 XA International Token Hub. All rights reserved.',
      langToggle: '中文'
    }
  },

  login: {
    zh: {
      title: '雄安国际大模型服务平台',
      enTitle: 'XA INTERNATIONAL TOKEN HUB',
      formTitle: '账号登录',
      usernamePlaceholder: '请输入账号',
      passwordPlaceholder: '请输入密码',
      submit: '立即登录',
      logging: '登录中...',
      success: '登录成功',
      warn: '请输入账号和密码',
      error: '登录失败',
      usernameLengthWarn: '用户名长度需在 {min}-{max} 个字符之间',
      verificationAction: '点击完成认证',
      verificationSuccess: '校验成功',
      sliderText: '向右拖动滑块完成验证',
      sliderVerifying: '验证中...',
      sliderSuccess: '校验成功',
      sliderFailed: '验证失败，请重试',
      sliderRefresh: '刷新验证码',
      sliderRequired: '请先完成滑块验证',
      captchaLoadError: '验证码加载失败，请稍后重试',
      forceOfflineTitle: '因登录设备数量超出限制，已被迫下线。',
      autoOfflineTitle: '由于您长时间无操作，当前帐号已自动退出。',
      okText: '确定',
      accountTab: '账号登录',
      phoneTab: '手机号登录',
      phonePlaceholder: '请输入手机号',
      codePlaceholder: '请输入验证码',
      getCode: '获取验证码',
      codeSent: '验证码已发送',
      codeRetry: '{n}s后重试',
      codeHint: '验证码将发送至您输入的手机号，5 分钟内有效',
      phoneRequired: '请输入手机号',
      phoneInvalid: '请输入正确的11位手机号',
      codeRequired: '请输入验证码',
      verificationCodeError: '验证码错误或长度不正确',
      verificationCodeExpire: '验证码已过期或已使用',
      loginUserStatusFailed: '该用户已删除或已禁用',
      loginUserLockedFailed: '该用户已被锁定',
      forgotPassword: {
        backToLogin: '返回登录',
        title: '忘记密码',
        description: '通过绑定的手机号或邮箱验证身份后重置密码',
        phone: '手机号验证',
        email: '邮箱验证',
        account: '手机号',
        emailLabel: '邮箱',
        phonePlaceholder: '请输入注册时绑定的手机号',
        emailPlaceholder: '请输入注册时绑定的邮箱',
        codePlaceholder: '请输入验证码',
        verificationCode: '验证码',
        getCode: '获取验证码',
        codeSent: '验证码已发送',
        codeSendFailed: '验证码发送失败',
        nextStep: '下一步',
        processing: '处理中...',
        codeRetry: '{n}s后重试',
        accountRequired: '请输入绑定的手机号或邮箱',
        emailInvalid: '请输入正确的邮箱地址',
        phoneInvalid: '请输入正确的11位手机号',
        codeRequired: '请输入验证码',
        getCodeFirst: '请先获取验证码',
        verifyFailed: '验证码校验失败',
        newPassword: '设置新密码',
        confirmPassword: '确认新密码',
        newPasswordPlaceholder: '8-32位，包含大小写字母、数字和特殊字符',
        confirmPasswordPlaceholder: '请再次输入新密码',
        passwordRequired: '请输入新密码',
        passwordLength: '密码长度需为8-32位',
        passwordLowercase: '需包含小写字母',
        passwordUppercase: '需包含大写字母',
        passwordNumber: '需包含数字',
        passwordSpecial: '需包含特殊字符',
        passwordExcludesUsername: '密码不能包含用户名',
        confirmRequired: '请确认新密码',
        passwordMismatch: '两次输入的密码不一致',
        verifyIdentity: '验证身份',
        setNewPassword: '设置新密码',
        complete: '完成',
        confirmReset: '确认重置',
        resetting: '重置中...',
        resetFailed: '重置密码失败',
        requestFailed: '请求失败',
        successTitle: '密码重置成功',
        successDesc: '您的登录密码已更新，请使用新密码登录'
      },
      changePassword: {
        backToLogin: '返回登录',
        title: '修改密码',
        description: '请填写用户名和旧密码，设置新密码',
        userName: '用户名',
        userNamePlaceholder: '请输入用户名',
        userNameRequired: '请输入用户名',
        oldPassword: '旧密码',
        oldPasswordPlaceholder: '请输入旧密码',
        oldPasswordRequired: '请输入旧密码',
        newPassword: '新密码',
        newPasswordPlaceholder: '8-32位，需含大小写字母、数字和特殊字符',
        confirmPassword: '确认密码',
        confirmPasswordPlaceholder: '请再次输入新密码',
        passwordRequired: '请输入新密码',
        passwordLength: '密码长度需为8-32位',
        passwordLowercase: '需包含小写字母',
        passwordUppercase: '需包含大写字母',
        passwordNumber: '需包含数字',
        passwordSpecial: '需包含特殊字符',
        passwordExcludesUsername: '密码不能包含用户名',
        confirmRequired: '请确认新密码',
        passwordMismatch: '两次输入的密码不一致',
        submit: '确认修改',
        submitting: '提交中...',
        successTitle: '密码修改成功',
        successDesc: '您的密码已修改成功，请使用新密码登录',
        requestFailed: '请求失败，请稍后重试'
      }
    },
    en: {
      title: 'XA INTERNATIONAL TOKEN HUB',
      enTitle: 'XA INTERNATIONAL TOKEN HUB',
      formTitle: 'Account Login',
      usernamePlaceholder: 'Username',
      passwordPlaceholder: 'Password',
      submit: 'Login',
      logging: 'Logging in...',
      success: 'Login Successful',
      warn: 'Please enter username and password',
      error: 'Login Failed',
      usernameLengthWarn: 'Username must be {min}-{max} characters long',
      verificationAction: 'Click to verify',
      verificationSuccess: 'Verification successful',
      sliderText: 'Drag the slider to complete verification',
      sliderVerifying: 'Verifying...',
      sliderSuccess: 'Verified',
      sliderFailed: 'Verification failed. Please try again.',
      sliderRefresh: 'Refresh captcha',
      sliderRequired: 'Please complete the slider verification first',
      captchaLoadError: 'Failed to load captcha. Please try again later.',
      forceOfflineTitle: 'You have been forcibly logged out due to exceeding the device limit.',
      autoOfflineTitle: 'Your account has been automatically logged out due to inactivity.',
      okText: 'OK',
      accountTab: 'Account',
      phoneTab: 'Phone',
      phonePlaceholder: 'Phone number',
      codePlaceholder: 'Verification code',
      getCode: 'Get Code',
      codeSent: 'Code sent',
      codeRetry: 'Retry in {n}s',
      codeHint: 'A verification code will be sent to your phone, valid for 5 minutes',
      phoneRequired: 'Please enter your phone number',
      phoneInvalid: 'Please enter a valid 11-digit phone number',
      codeRequired: 'Please enter the verification code',
      getCodeFirst: 'Please fetch the verification code first',
      verificationCodeError: 'Invalid verification code or length.',
      verificationCodeExpire: 'Verification code expired or already used',
      loginUserStatusFailed: 'User account deleted or disabled',
      loginUserLockedFailed: 'User account locked',
      forgotPassword: {
        backToLogin: 'Back to Login',
        title: 'Forgot Password',
        description: 'Reset your password by verifying your bound phone or email',
        phone: 'Phone Verification',
        email: 'Email Verification',
        account: 'Phone',
        emailLabel: 'Email',
        phonePlaceholder: 'Enter your registered phone number',
        emailPlaceholder: 'Enter your registered email address',
        codePlaceholder: 'Enter verification code',
        verificationCode: 'Verification Code',
        getCode: 'Get Code',
        codeSent: 'Code sent',
        codeSendFailed: 'Failed to send code',
        nextStep: 'Next',
        processing: 'Processing...',
        accountRequired: 'Please enter your bound phone or email',
        emailInvalid: 'Please enter a valid email address',
        phoneInvalid: 'Please enter a valid 11-digit phone number',
        codeRequired: 'Please enter the verification code',
        verifyFailed: 'Verification failed',
        newPassword: 'Set New Password',
        confirmPassword: 'Confirm New Password',
        newPasswordPlaceholder: '8-20 characters, must include letters and numbers',
        confirmPasswordPlaceholder: 'Re-enter new password',
        passwordRequired: 'Please enter a new password',
        passwordLength: 'Password must be 8-32 characters',
        passwordLowercase: 'Must contain a lowercase letter',
        passwordUppercase: 'Must contain an uppercase letter',
        passwordNumber: 'Must contain a number',
        passwordSpecial: 'Must contain a special character',
        passwordExcludesUsername: 'Password cannot contain username',
        confirmRequired: 'Please confirm new password',
        passwordMismatch: 'Passwords do not match',
        verifyIdentity: 'Verify Identity',
        setNewPassword: 'Set New Password',
        complete: 'Complete',
        confirmReset: 'Confirm Reset',
        resetting: 'Resetting...',
        codeRetry: 'Retry in {n}s',
        resetFailed: 'Password reset failed',
        requestFailed: 'Request failed',
        successTitle: 'Password Reset Successful',
        successDesc: 'Your login password has been updated. Please login with your new password.'
      },
      changePassword: {
        backToLogin: 'Back to Login',
        title: 'Change Password',
        description: 'Enter your username and old password, then set a new password',
        userName: 'Username',
        userNamePlaceholder: 'Enter your username',
        userNameRequired: 'Please enter username',
        oldPassword: 'Old Password',
        oldPasswordPlaceholder: 'Enter old password',
        oldPasswordRequired: 'Please enter old password',
        newPassword: 'New Password',
        newPasswordPlaceholder: '8-32 chars, must include upper/lower case, numbers, and special characters',
        confirmPassword: 'Confirm Password',
        confirmPasswordPlaceholder: 'Re-enter new password',
        passwordRequired: 'Please enter new password',
        passwordLength: 'Password must be 8-32 characters',
        passwordLowercase: 'Must contain a lowercase letter',
        passwordUppercase: 'Must contain an uppercase letter',
        passwordNumber: 'Must contain a number',
        passwordSpecial: 'Must contain a special character',
        passwordExcludesUsername: 'Password cannot contain username',
        confirmRequired: 'Please confirm new password',
        passwordMismatch: 'Passwords do not match',
        submit: 'Confirm Change',
        submitting: 'Submitting...',
        successTitle: 'Password Changed Successfully',
        successDesc: 'Your password has been changed. Please login with your new password',
        requestFailed: 'Request failed. Please try again later.'
      }
    }
  }
}

export function getLoginLocales(loginInfo = {}) {
  const fallback = {
    title: '雄安国际大模型服务平台',
    enTitle: 'XA INTERNATIONAL TOKEN HUB'
  }
  const base = loginInfo.title ? loginInfo : fallback

  return {
    zh: {
      ...LOCALES.login.zh,
      title: base.title || fallback.title,
      enTitle: base.enTitle || fallback.enTitle
    },
    en: {
      ...LOCALES.login.en,
      title: base.title || fallback.title,
      enTitle: base.enTitle || fallback.enTitle
    }
  }
}

export default LOCALES
