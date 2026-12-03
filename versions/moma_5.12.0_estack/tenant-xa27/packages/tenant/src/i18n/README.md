# 国际化接入说明（tenant）

> 完整接入指南（机制 / 使用方式 / 键归属规则 / 门禁 / 两包差异）见 [docs/guides/i18n-guide.md](../../../../docs/guides/i18n-guide.md)。

## 本包要点

- 语言集：zh-CN / zh-HK / en-US 三语
- `src/i18n/`：`index.js`（messages 组合 + shared createAppI18n/createI18nKit 调用 + re-export）、`translate.js` / `useLocale.js`（shared 工具集的稳定出口）、`locales/*.js`（三语自有域，import-free 纯对象）
- 切换入口：左侧导航标题区（`features.enableLanguageSwitch` 门控，二态 zh-CN ↔ en-US + 整页刷新）
- 共享层：公共域（request / language / common.page）、LangSwitch / EPage 组件与实例工厂（createAppI18n/createI18nKit）在 `@moma/shared`，两包共用、键归属唯一

## 版本约束

- `vue-i18n` 统一 **10.x**（pnpm catalog 唯一源；admin 已由 11.x 降级对齐，实例创建上收 shared）

## 迁移范围记录（历史）

已迁移：通用按钮/请求错误/左侧菜单/帮助中心；资源管理、附加项目、概览、Token 计算器、门户；订购模型管理（列表/退订/延期/资源包）；智能体观测新版入口；Prompt 模板全流程；控制台公共组件与常量；模型中心；智能体体验模块；工作空间模型接入/大模型应用/插件入口。

暂不迁移：安全管理模块、数据库模块（老仓库未迁移范围）。

注意：接口返回的中文状态值保留在逻辑判断中，不要改成翻译 key（详见指南第七节）。
