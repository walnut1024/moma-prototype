import { useRoute } from 'vue-router'
import { useAppConfig } from '@/utils/appConfig'

import { pageUrl } from '@moma/shared'
export const useModelToken = () => {
  const route = useRoute()
  const config = useAppConfig()

  const onModelToken = () => {
    const projectInfo = JSON.parse(sessionStorage.getItem('projectInfo') || '{}')
    const ecscProjectId = projectInfo?.ecscProjectId || ''
    window.open(
      `${pageUrl('/console/explore/statisticsCenter/statisticsList')}?poolId=${route.query.poolId}&estackProjectId=${ecscProjectId}&projectInfo=&project_id=&from=maas`,
      '_blank'
    )
  }

  return {
    onModelToken
  }
}
