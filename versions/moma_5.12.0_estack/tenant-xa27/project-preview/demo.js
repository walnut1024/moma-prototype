// 兼容入口：领域模型按职责拆分到 ./demo/ 子模块，此处仅做聚合导出，
// 既有 `from './demo'` / `from '@workspace/demo'` 导入无需改动。
export * from './demo/index.js'
