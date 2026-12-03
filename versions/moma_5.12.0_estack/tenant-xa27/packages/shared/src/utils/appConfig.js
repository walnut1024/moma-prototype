import useConfigStore from '../store/config.js'

/**
 * 【统一配置门面】所有对 config.json（运行时配置）的读取必须经由此入口：
 *   const appConfig = useAppConfig()
 * grep "useAppConfig" 即可枚举全部配置引用点；
 * 配置的写入（setConfig）仅允许各包 init.js 启动链使用。
 */
export const useAppConfig = () => useConfigStore().config
