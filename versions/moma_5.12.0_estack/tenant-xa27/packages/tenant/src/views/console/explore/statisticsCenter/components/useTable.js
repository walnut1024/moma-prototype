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
      title: t('explore.statisticsCenter.providerName'),
      align: 'left',
      key: 'displayName',
      minWidth: 120
    },
    {
      title: t('explore.statisticsCenter.modelType'),
      slot: 'domainType',
      minWidth: 100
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
    //   title: t('explore.statisticsCenter.operation'),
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
    modelDataSource
  }
}

export const comprehensionColumns = [
  {
    title: t('explore.statisticsCenter.modelName'),
    align: 'left',
    key: 'inferenceName',
    minWidth: 200,
    tooltip: true,
    fixed: 'left'
  },
  {
    title: t('explore.statisticsCenter.type'),
    align: 'left',
    slot: 'payType',
    minWidth: 80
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
    slot: 'totalCostTime',
    minWidth: 180
  },
  {
    title: t('explore.statisticsCenter.operation'),
    align: 'left',
    slot: 'actions',
    minWidth: 80,
    fixed: 'right'
  }
]

export const synthesisColumns = [
  {
    title: t('explore.statisticsCenter.modelName'),
    align: 'left',
    key: 'inferenceName',
    minWidth: 200,
    tooltip: true,
    fixed: 'left'
  },
  {
    title: t('explore.statisticsCenter.type'),
    align: 'left',
    slot: 'payType',
    minWidth: 80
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
    slot: 'totalTokens',
    minWidth: 180
  },
  {
    title: t('explore.statisticsCenter.operation'),
    align: 'left',
    slot: 'actions',
    minWidth: 80,
    fixed: 'right'
  }
]
