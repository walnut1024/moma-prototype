/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TEST_USER_ID: string
  readonly VITE_APP_TEST_POOL_ID: string
  readonly VITE_APP_TITLE: string
  readonly VITE_APP_API_BASE_URL: string
  // 更多环境变量类型声明
  [key: string]: string | undefined
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
