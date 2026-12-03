import { t } from '@/i18n/translate'

export function useTable() {
  const columns = [
    {
      title: t('explore.statisticsCenter.modelName'),
      align: 'left',
      key: 'inferenceName',
      minWidth: 200,
      tooltip: true,
      fixed: 'left'
    },
    {
      title: t('explore.statisticsCenter.modelType'),
      slot: 'domainType',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.providerLabel'),
      slot: 'providerName',
      minWidth: 120
    },
    {
      title: t('explore.statisticsCenter.totalCalls'),
      align: 'left',
      key: 'totalCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.successfulCalls'),
      align: 'left',
      key: 'successfulCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failedCallsCount'),
      align: 'left',
      key: 'failedCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failureRate'),
      align: 'left',
      key: 'failedRate',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.callTokensCount'),
      align: 'left',
      slot: 'totalTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.inputTokensCount'),
      align: 'left',
      slot: 'promptTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.outputTokensCount'),
      align: 'left',
      slot: 'completionTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.implicitCacheHitTokensTitle'),
      align: 'left',
      slot: 'implicitCacheHitTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.explicitCacheCreationTokensTitle'),
      align: 'left',
      slot: 'explicitCacheCreationTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.explicitCacheHitTokensTitle'),
      align: 'left',
      slot: 'explicitCacheHitTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.implicitCacheHitRateTitle'),
      align: 'left',
      slot: 'implicitCacheHitRate',
      minWidth: 140
    },
    {
      title: t('explore.statisticsCenter.explicitCacheHitRateTitle'),
      align: 'left',
      slot: 'explicitCacheHitRate',
      minWidth: 140
    }
    // {
    //   title: '平均RPM',
    //   align: 'left',
    //   slot: 'averageRPM',
    //   minWidth: 140
    // },
    // {
    //   title: '平均TPM',
    //   align: 'left',
    //   slot: 'averageTPM',
    //   minWidth: 160
    // },
    // {
    //   title: 'TTFT/首Token时延',
    //   align: 'left',
    //   slot: 'firstTokenLatency',
    //   minWidth: 170
    // },
    // {
    //   title: '平均Token时延',
    //   align: 'left',
    //   slot: 'sentenceTokenLatency',
    //   minWidth: 160
    // },
    // {
    //   title: '操作',
    //   align: 'left',
    //   slot: 'actions',
    //   minWidth: 80,
    //   fixed: 'right'
    // }
  ]

  const aiccColumns = [
    {
      title: t('explore.statisticsCenter.modelName'),
      align: 'left',
      key: 'inferenceName',
      minWidth: 200,
      tooltip: true,
      fixed: 'left'
    },
    {
      title: t('explore.statisticsCenter.modelType'),
      slot: 'domainType',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.videoGenerationDuration'),
      align: 'left',
      slot: 'totalCostTime',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.callTokensCount'),
      align: 'left',
      slot: 'totalTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.inputTokensCount'),
      align: 'left',
      slot: 'promptTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.outputTokensCount'),
      align: 'left',
      slot: 'completionTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.operation'),
      align: 'left',
      slot: 'actions',
      minWidth: 120,
      fixed: 'right'
    }
  ]

  // 视觉模型-时长产出型(VIDEO_DURATION) 列：模型名称 | 类别 | 模型服务商 | 调用总量 | 调用成功量 | 调用失败量 | 失败率 | 视频分辨率 | 图片输入张数 | 视频总时长 | 操作
  const videoDurationColumns = [
    {
      title: t('explore.statisticsCenter.modelName'),
      align: 'left',
      key: 'inferenceName',
      minWidth: 200,
      tooltip: true,
      fixed: 'left'
    },
    {
      title: t('explore.statisticsCenter.categoryLabel'),
      slot: 'domainType',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.providerLabel'),
      slot: 'providerName',
      minWidth: 120
    },
    {
      title: t('explore.statisticsCenter.totalCalls'),
      align: 'left',
      key: 'totalCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.successfulCalls'),
      align: 'left',
      key: 'successfulCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failedCallsCount'),
      align: 'left',
      key: 'failedCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failureRate'),
      align: 'left',
      key: 'failedRate',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.videoResolutionLabel'),
      align: 'left',
      slot: 'tokenCountRange',
      minWidth: 120
    },
    // {
    //   title: '图片输入张数',
    //   align: 'left',
    //   slot: 'imageCount',
    //   minWidth: 120
    // },
    {
      title: t('explore.statisticsCenter.videoTotalDuration'),
      align: 'left',
      slot: 'videoSeconds',
      minWidth: 140
    }
    // {
    //   title: '操作',
    //   align: 'left',
    //   slot: 'actions',
    //   minWidth: 80,
    //   fixed: 'right'
    // }
  ]

  // 视觉模型-图片产出型(IMAGE_OUTPUT) 列：前 7 列同 VIDEO_DURATION，后接 图片生成张数 | 操作
  const imageOutputColumns = [
    {
      title: t('explore.statisticsCenter.modelName'),
      align: 'left',
      key: 'inferenceName',
      minWidth: 200,
      tooltip: true,
      fixed: 'left'
    },
    {
      title: t('explore.statisticsCenter.categoryLabel'),
      slot: 'domainType',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.providerLabel'),
      slot: 'providerName',
      minWidth: 120
    },
    {
      title: t('explore.statisticsCenter.totalCalls'),
      align: 'left',
      key: 'totalCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.successfulCalls'),
      align: 'left',
      key: 'successfulCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failedCallsCount'),
      align: 'left',
      key: 'failedCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failureRate'),
      align: 'left',
      key: 'failedRate',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.imageGeneratedCount'),
      align: 'left',
      slot: 'imageCount',
      minWidth: 120
    }
    // {
    //   title: '操作',
    //   align: 'left',
    //   slot: 'actions',
    //   minWidth: 80,
    //   fixed: 'right'
    // }
  ]

  // 视觉模型-Token消耗型(VISION_TOKENS) 列：前 7 列同上，后接 视频分辨率 | 调用tokens数 | 输入tokens数 | 输出tokens数 | 操作
  const visionTokensColumns = [
    {
      title: t('explore.statisticsCenter.modelName'),
      align: 'left',
      key: 'inferenceName',
      minWidth: 200,
      tooltip: true,
      fixed: 'left'
    },
    {
      title: t('explore.statisticsCenter.categoryLabel'),
      slot: 'domainType',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.providerLabel'),
      slot: 'providerName',
      minWidth: 120
    },
    {
      title: t('explore.statisticsCenter.totalCalls'),
      align: 'left',
      key: 'totalCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.successfulCalls'),
      align: 'left',
      key: 'successfulCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failedCallsCount'),
      align: 'left',
      key: 'failedCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failureRate'),
      align: 'left',
      key: 'failedRate',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.callTokensCount'),
      align: 'left',
      slot: 'totalTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.inputTokensCount'),
      align: 'left',
      slot: 'promptTokens',
      minWidth: 180
    },
    {
      title: t('explore.statisticsCenter.outputTokensCount'),
      align: 'left',
      slot: 'completionTokens',
      minWidth: 180
    }
    // {
    //   title: '操作',
    //   align: 'left',
    //   slot: 'actions',
    //   minWidth: 80,
    //   fixed: 'right'
    // }
  ]

  const modelDataSource = [
    {
      inferenceName: 'qwen',
      payType: 1,
      totalCalls: 2000,
      successfulCalls: 1900,
      failedCalls: 100,
      failedRate: '5%',
      totalTokens: 3000,
      paidTotalTokens: 1400,
      completionTokens: 100,
      paidCompletionTokens: 60,
      paidThinkTokens: 60,
      paidNoThinkTokens: 60,
      promptTokens: 100,
      paidPromptTokens: 50,
      inferenceId: 'inf-12312312'
    }
  ]

  return {
    columns,
    aiccColumns,
    videoDurationColumns,
    imageOutputColumns,
    visionTokensColumns,
    modelDataSource
  }
}

export function getComprehensionColumns() {
  return [
    {
      title: t('explore.statisticsCenter.modelName'),
      align: 'left',
      key: 'inferenceName',
      minWidth: 200,
      tooltip: true,
      fixed: 'left'
    },
    {
      title: t('explore.statisticsCenter.totalCalls'),
      align: 'left',
      key: 'totalCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.successfulCalls'),
      align: 'left',
      key: 'successfulCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failedCallsCount'),
      align: 'left',
      key: 'failedCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failureRate'),
      align: 'left',
      key: 'failedRate',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.processedVoiceDuration'),
      align: 'left',
      slot: 'audioSeconds',
      minWidth: 180
    }
    // {
    //   title: t('explore.statisticsCenter.operation'),
    //   align: 'left',
    //   slot: 'actions',
    //   minWidth: 80,
    //   fixed: 'right'
    // }
  ]
}

export function getSynthesisColumns() {
  return [
    {
      title: t('explore.statisticsCenter.modelName'),
      align: 'left',
      key: 'inferenceName',
      minWidth: 200,
      tooltip: true,
      fixed: 'left'
    },
    {
      title: t('explore.statisticsCenter.totalCalls'),
      align: 'left',
      key: 'totalCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.successfulCalls'),
      align: 'left',
      key: 'successfulCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failedCallsCount'),
      align: 'left',
      key: 'failedCalls',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.failureRate'),
      align: 'left',
      key: 'failedRate',
      minWidth: 100
    },
    {
      title: t('explore.statisticsCenter.processedChars'),
      align: 'left',
      slot: 'characters',
      minWidth: 180
    }
    // {
    //   title: t('explore.statisticsCenter.operation'),
    //   align: 'left',
    //   slot: 'actions',
    //   minWidth: 80,
    //   fixed: 'right'
    // }
  ]
}
