import { useProxy } from '@/utils/vueApis'
import { useRoute, useRouter } from 'vue-router'
import { notifyNeedAttach } from '@/api/attachProject.js'
import { computed } from 'vue'
import { t } from '@/i18n/translate'

export default function useAttachProject() {
  const proxy = useProxy()
  const route = useRoute()
  const router = useRouter()

  const poolId = computed(() => {
    return route.query.poolId || sessionStorage.getItem('pool_id')
  })
  const projectId = computed(() => {
    return route.query.projectId || sessionStorage.getItem('project_id')
  })

  const inSameProject = () => {
    const prevProject = sessionStorage.getItem('prev_project') ?? ''
    return projectId.value === prevProject
  }

  const handleAttachProject = () => {
    window.parent.postMessage({ isShowMask: true })

    proxy.$Modal.confirm({
      title: t('attachProject.importTitle'),
      width: 440,
      loading: true,
      content: t('attachProject.importContent'),
      okText: t('attachProject.importOk'),
      cancelText: t('attachProject.importCancel'),
      onOk: () => {
        return notifyNeedAttach(poolId.value, projectId.value)
          .then((res) => {
            proxy.$Modal.cancelLoading()
            if (res.result) {
              proxy.$Message.success(t('attachProject.importSuccess'))
              proxy.$Modal.remove()
              window.parent.postMessage({ isShowMask: false })
            } else {
              proxy.$Message.error(t('attachProject.importFailed'))
            }
          })
          .catch(() => {
            proxy.$Modal.cancelLoading()
          })
      },
      onCancel: () => {
        sessionStorage.setItem('prev_project', projectId.value)
        proxy.$Modal.remove()
        window.parent.postMessage({ isShowMask: false })
      }
    })
  }

  return {
    handleAttachProject,
    inSameProject
  }
}
