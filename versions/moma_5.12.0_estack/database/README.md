# 5.12.0 D1 原型后端

用户面和后台使用同源 Worker API `/api/v1/`。模型服务、供给、价格、上架、客户、订单、套餐、组织、Key、智能路由、模拟用量及运维配置共用一个 D1 工作区。网关、模型输出、部署、扣减和账单只模拟业务交互。媒体文件、对话草稿、页面筛选和独立的注册／验证码表单示例留在浏览器。

## 本地运行

在原型仓库运行 `npm run dev:backend:5120`，另开终端运行 `npm run dev:5120`。在 Vite 输出的地址打开 `/ui-modified/`。如果端口 15120 已使用，在两个命令前设相同的 `MOMA_5120_BACKEND_PORT`。

| 内置账号 | 使用入口 |
| --- | --- |
| `yyg` | 后台，系统管理员 |
| `zqzh` | 前台，政企客户 |
| `grzh` | 前台，个人客户 |

内置账号每次本地启动恢复为约定的统一演示密码。客户账号为 `zqzh`（政企）和 `grzh`（个人）。后台账号为 `yyg`、`admin-001`（系统管理员）、`admin-002`（运维管理员）和 `admin-003`（运营管理员）。通过 `MODEL_OPS_LOGIN_HASHES` 可为其他演示账号配置 SHA-256 摘要。数据库保存在 `database/.local/`，重启保留业务记录。登录使用 HttpOnly、Secure、SameSite Cookie，客户端写入校验同源 Origin 和当前账号。

首次初始化预置下列模拟供给。服务商和模型资料可在后台查看；连接按原流程验证、启用和关联，验证服务、配置销售范围及价格后才可上架。已有的「研发人员注意 → 导入模型运营演示包」流程仍可使用。

| 服务商 | 连接与模型 |
| --- | --- |
| 移动云 | 自营：GLM 5.3；原厂转售：DeepSeek V4.1 Flash |
| 阿里云 | 自营：DeepSeek V4 Pro；原厂转售：Seedance 2.5 |
| 深度求索 | 自营：DeepSeek V4 Pro |
| 智谱 | 自营：GLM 5.3 |

`npm run test:backend:5120` 使用 Miniflare/workerd 验证真实 D1 binding。测试使用独立临时库，不访问云端。

### 本地免登录预览

运行 `npm run dev:preview` 便可在同一个端口切换 `/planning/` 和 `/ui-modified/`。两版共用本次启动的演示库和登录会话。可用 `--mode planning` 或 `--mode demo` 选择终端显示的起始版。

### 政企租户演示

运行 `npm run dev:tenant-demo:5120` 启动独立内存库，再运行 `npm run dev:5120`。如果常规本地后端正在运行，两个命令使用同一个空闲 `MOMA_5120_BACKEND_PORT`。在 Vite 地址打开 `/ui-modified/#/admin-2/tenants?enterprise=zqzh`，登录账号为 `admin-001`，密码为 `moma-tenant-demo-5120`。进入「组织管理 → 中信银行」可查看顾宁、周婧、许明远三个虚构成员和「政务热线知识助手」项目。DeepSeek-V4-Flash-0731 和 GLM-5.3 经原型模拟验证后按租户范围上架。DeepSeek 已授权并订购，GLM 可继续授权。演示库退出后清除，下次启动重新创建。

新初始化的演示库在「组织管理」中提供中信银行、中信建投、中信证券和中信集团。后三个单位用于列表和详情演示，管理员、项目和模型授权初始为空。

### 模型推理演示

运行 `npm run dev:backend:5120 -- --inference-demo` 和 `npm run dev:5120`，再打开「运维 → 模型推理 → 部署」。如果默认端口已被占用，启动两个命令时指定同一个空闲的 `MOMA_5120_BACKEND_PORT`。

演示包含已就绪的文本和向量服务、ModelScope 权重下载中的部署以及显存不足的失败实例。节点、GPU、共享缓存、模型文件和基准测试复用同一批实例的引用。演示使用独立内存 D1，退出后清除。普通本地启动使用原有本地数据库。

### 复杂度路由演示

运行 `npm run dev:preview -- --port 5189 --complexity-routing-demo`，打开终端显示的「智能路由」地址。演示在独立内存库中提供 120 条模拟模型服务，四档各有 24 条，另有 24 条可供添加。模型 ID 使用项目参考目录和 [OpenRouter 模型目录](https://openrouter.ai/docs/api/api-reference/models/get-models)中的原值。

## 数据与事务

模型接入的公开管理工作区返回 `supplyRelations`，供应登记从 `supplier_models` 关联 `materials`、`suppliers` 读取，上游模型从 `channel_models` 关联其供应登记及 `channels` 读取，排除已移除或已删除的关系。两个 tab 只改变分组方式，成员及计数共用这一集合。`suppliers.record_json` 内的配置只用于补充已保存的连接成本、容量、检测及来源信息，不决定列表成员。模型命令的回执使用同一关系投影，字段及 ID 与刷新读取一致。登记移除和恢复同步 `supplier_models.removed_at`，多个别名仍合并为同一服务商／主档关系，不删除历史 JSON 或其他服务商记录。

空 D1 通过 `0001`—`0020` migration 建表，再初始化后台账号定义、`src/data/tariff-dictionary.json` 的 135 条计费字典记录和 `src/data/builtin-model-catalogue.json` 的 17 份参考主档。已有工作区启动时读取原数据。导出的空库初始化 SQL 采用同一数据范围。

平台管理员可在模型运营页面打开「研发人员注意 → 导入模型运营演示包」。`src/mock/model-operations.json` 提供 GLM-5.3、DeepSeek-V4-Flash-0731 和试调用所需的演示租户。导入在现有命令事务中插入缺失业务记录，复用相同 ID、编码和类型的主档。冲突时整包拒绝。检测与平台试调用通过模拟器执行，结果来源单独展示。其余模块在业务工作区首次开启时写入演示数据，后续从 D1 读取。

`0004` 将模型文档转换为目录字段：模型展示名 `name`、规范模型标识 `canonical_slug`、上下文 `context_length`、模态 `architecture.input_modalities/output_modalities`、支持参数 `supported_parameters`、默认参数 `default_parameters`。资料表使用 `canonical_slug` 和 `metadata_json`；服务供给表以 `record_id` 保存原内部主键，以 `id` 保存对外调用标识。历史调用、价格、审计和幂等回执不重写。`created` 在资料查询接口中为平台收录时间的 Unix 秒，`release_date` 单独保存原厂发布日期。应用领域对象仅在存储边界转换，业务关联不改号。

`0005` 解除计费项必须绑定单位的旧约束，保留已有单位关联在 `record_json.unitId`，不改写价格条目的单位或历史。新计费项只要求名称，单位仍由每条价格独立引用。发布这批代码前须同步应用该结构变更；本地迁移验收覆盖旧数据与外键保留。

`0006` 新增套餐和自定义套餐类型存储。套餐工作区独立读取，复用会话、幂等回执和原子审计；本地浏览器旧存档保留。

`0007` 新增按模型资料主档保存的平台抵扣配置。 `0008` 将原模型级系数保留为历史值，启用按计费项 ID 和输入 Token 区间维护的规则。已有套餐的模型引用原样保留，历史值不自动分配给计费项。

`0009` 新增用户全局默认限流记录，初始值为 60 RPM 和 3,000,000 TPM。`0010` 保留已保存的用户全局默认和审计，初始化模型默认 600 RPM 和 30,000,000 TPM，并增加账号额度、一客一策与模型覆盖记录。发布限流页面与接口前先应用 `0010`。

`0011` 允许同一连接下保存同款模型的不同上游标识，并把上架阶段与灰度客户保存到具体模型服务。客户会话、订单及模拟调用分别写入 `market_sessions`、`market_orders`、`market_calls`；每次调用同时保存使用量、售价和路由引用。

`record_json` 按资源保存标准属性，所有者、稳定身份、有效价格/路由/发布引用仍由关系列和外键检查。模拟资源按 kind/id 保存；幂等回执统一在 operations，模拟器不再重复保存整份回执。源码 JSON 不在刷新时重放，用户浏览器旧存档不隐式导入、合并或删除。

业务命令由现有领域规则在服务端执行，带 expectedRevision 和 operationId；业务修改、模拟状态、回执、审计在单个 D1 batch 中提交。失败保留输入；未知结果查询 `/operations/:id`。后台测试的未知提交通过原 operationId 找回任务，不能重复创建。供应密钥只保存掩码、版本、指纹及状态，不访问真实上游。

### 前后台数据关系

```mermaid
erDiagram
    CUSTOMER_ACCOUNT ||--o| CUSTOMER_CREDENTIAL : 登录凭据
    CUSTOMER_ACCOUNT ||--o{ CUSTOMER_SESSION : 登录身份
    TENANT ||--o{ CUSTOMER_SESSION : 当前空间
    CUSTOMER_ACCOUNT ||--o{ MEMBERSHIP : 加入政企
    TENANT ||--o{ MEMBERSHIP : 空间成员
    MEMBERSHIP ||--o| INVITATION : 待本人确认
    MODEL_MATERIAL ||--o{ SUPPLIER_MODEL : 模型声明
    SUPPLIER ||--o{ SUPPLIER_MODEL : 提供
    SUPPLIER_MODEL ||--o{ CHANNEL_MODEL : 供应映射
    MODEL_MATERIAL ||--o{ MODEL_SERVICE : 服务配置
    MODEL_SERVICE ||--o{ SERVICE_OFFER : 形成可售项
    CHANNEL_MODEL }o--o{ SERVICE_OFFER : 路由引用
    SERVICE_OFFER ||--o{ SALE_PRICE_VERSION : 发布售价
    SERVICE_OFFER ||--o{ MARKET_ORDER : 订购
    SALE_PRICE_VERSION ||--o{ MARKET_ORDER : 订购时版本
    TENANT ||--o{ MARKET_ORDER : 拥有
    TENANT ||--o{ PROJECT : 拥有
    PROJECT ||--o{ API_KEY : 持有
    TENANT ||--o{ PACKAGE_ORDER : 订购
    TOKEN_PACKAGE ||--o{ PACKAGE_ORDER : 形成权益快照
    PACKAGE_ORDER ||--o{ API_KEY : 授权
    MARKET_ORDER ||--o{ MOCK_CALL : 允许体验
    SALE_PRICE_VERSION ||--o{ MOCK_CALL : 调用时版本
    MOCK_CALL ||--o| MOCK_USAGE : 产生计量
    MOCK_CALL ||--o| TEXT_TURN : 保留文本历史
    TENANT ||--o{ MONTHLY_CHARGE : 按账期汇总
    MONTHLY_CHARGE ||--o{ MOCK_USAGE : 归集已计价用量
    MONTHLY_CHARGE ||--o| BILL : 生成账单
```

`0012` 增加业务工作区修订号、客户操作回执和活动索引，保留连接订单与其原始售价关联。退订保留订单，释放该客户与服务的活动订单占位。套餐订单冻结当时的套餐版本和抵扣规则。

`0013` 记录已删除的 API Key ID，升级时从现有孤立授权识别可追溯的旧 ID。删除 Key 和停用额度在同一事务提交。企业成员的显示姓名和手机号保存在租户成员关系中。运维工作区仅返回诊断和运维配置所需的投影。

`0014` 将客户会话绑定到登录用户和当前空间，已有客户会话需要重新登录。内置客户按用户名和账号类型登录，成员只可进入所属空间。个人手机号注册使用服务端演示验证码，验证码 5 分钟有效，后续发码按索引分批清理过期记录。密码只保存带盐摘要。演示发码在本地默认开启，托管环境仅在显式设置 `MODEL_OPS_DEMO_OTP=1` 时开启。

`0015` 增加一次性成员邀请及密码找回。邀请链接 7 天有效，重新生成会使旧链接失效，待加入成员本人确认后才生效。密码找回仅适用于 D1 管理密码的客户账号，密码更新撤销该用户的既有会话。

`0016` 保存体验选项和模拟结果配置。文本体验把提交内容和回复关联到同一调用，按当前用户和空间恢复最近 20 个会话。历史随调用明细清理；附件只保留文件名，未提交草稿仍保存在当前浏览器。

`0017` 按客户账号保存最近一次成功登录，升级时使用仍保留的实际登录事件填充。短期事件继续清理，账号最近登录时间独立保留。

`0020` 新增企业运营的 `model_service_prices`，由 `/api/v1/model-service-prices` 按模型服务 ID 读取和发布价格版本。变更、幂等回执和审计一并提交。模型服务软删除后保留价格记录，价格列表仅查询仍有效的服务。企业价格与 `model_service_sales` 分开保存。

计价成功的模拟调用按北京时间归入当月，D1 在写调用时按租户累加人民币微元。重复生成更新同一张待出账账单，已出账金额固定。升级从仍保留的调用明细回填月汇总，已清理明细对应的金额无法回填。

### D1 Free 控制

高频数据只在实际操作时写入。客户模拟调用和关联的文本历史保留最多 400 条、最近 7 天；登录事件保留最多 200 条、最近 7 天。后续操作按索引清理过期会话、邀请、回执和用量副本。计价回执只保留租户、请求 ID 和账期，在次月有调用时分批清理。月汇总每租户每月保留一行。后台较旧的回执压缩掉可重新读取的模拟工作区快照，配置、订单和版本历史保留。工作区文档上限 1.5 MB，不写入附件内容，不开采集轮询和定时写入。

免费额度按账户累计，迁移和索引更新也计入用量。查看 [Cloudflare D1 免费用量与限制](https://developers.cloudflare.com/d1/platform/pricing/)。本地通过不代表已经验证云端额度或延迟。

## 接口

「模型服务（新）」的同源接口为 GET /api/v1/model-services-new 和 POST /api/v1/model-services-new。平台管理员和运营人员通过后台会话访问。变更带记录修订号和操作 ID，数据、回执与审计一起提交。生产 D1 先应用 0018_new_model_services.sql。浏览器旧记录按原 ID 单条导入，已导入或已删除的同 ID 不重新创建。

- `POST /auth/sign-in` 根据账号标识和密码签发客户或后台会话，支持已登记用户名、手机号和邮箱。客户可访问的空间由服务端返回。后台专用接口为 `POST /auth/login`、`POST /auth/logout`、`GET /auth/me`，健康检查为 `GET /health`。
- `GET /traffic-limits` 读取两类默认、账号额度、一客一策、单模型覆盖和可配置的模型资料主档。`POST /traffic-limits` 按操作更新限流配置，并原子提交审计和回执。两者要求平台管理员或运营人员会话，写入还校验当前账号、修订号和幂等标识。每分钟请求数和 Token 数均存整数。
- `GET /traffic-limits/history` 使用同一后台会话按时间倒序查询已提交的配置变更。`limit` 控制每次读取的操作数，批量操作展开实际改动的对象，`after` 续查更早的操作。
- `GET /model-operations`：当前原型资源视图；由 SQLite 组合 JSON，Worker 直接返回，避免整库解析再序列化。
- `POST /model-operations/commands`：模型运营、模型服务和供应维护命令；不接受客户端身份或任意集合替换。
- `GET /package-management`、`POST /package-management/commands` 处理套餐读写和生命周期命令。模型选项来自未归档的模型服务，规则和套餐关联使用模型主档 ID。平台管理员可管理共享套餐类型。「套餐数据」读取 D1 的订购和权益。
- `saveFactorDraft` 保存「允许加入套餐」状态和抵扣规则草稿。 `publishFactorRules` 校验草稿后原子切换生效版本并写入审计。计费项来自模型服务的生效售价，保存和发布均校验归属。允许加入套餐至少需要一条规则，且不能关闭被套餐引用的模型。已有规则且被套餐引用的旧配置保留可选状态。 `GET /package-management/factor-history?model=<模型主档ID>` 读取该模型的发布记录。
- `GET /application`、`POST /application/open`、`POST /application/commands` 提供后台客户、业务、网关和运维工作区。
- `GET /market/workspace` 和 `POST /market/commands` 提供当前客户的组织、Key、智能路由、套餐订购与本人认证申请。
- `POST /market/invitations` 由企业管理员生成成员链接，`POST /market/invitations/inspect` 和 `/market/invitations/accept` 验证及接受邀请。体验选项通过 `GET /market/experience-options?task=…` 读取，`GET /market/conversations` 返回当前用户与空间的文本历史。
- `GET /market/catalogue` 读取已发布的 D1 目录、当前客户订单和可订购套餐。`GET /market/ranking` 只统计公开正式上架模型的模拟调用。 `POST /market/login`、`/market/logout` 维护独立客户会话；`POST /market/orders` 与 `/market/completions` 校验当前连接、客户范围及订单归属后写入 D1。后者仅运行原型模拟器。
- `/simulation/*`：管理端模拟接入、任务、候选、试调用及发布；轮询读取精简资源，不加载整份编辑工作区。
- 资料、服务、服务商、连接及字典的分页查询，服务 workspace/history，可见性命令，账号自己的操作回执查询。

路径均以 `/api/v1` 开头；角色复用版本内导航规则。网络失败不回退为本地成功。

## 发布与恢复

1. `npm run build` 生成 Sites Worker 和 Pages advanced mode `_worker.js`；`_routes.json` 仅将 `/api/v1` 交给函数，静态页面和图表不消耗 Functions 请求。
2. `export-initial.js` 只对独立空库生成初始化 SQL，不读取 QA 库/浏览器。大字段按 D1 单条 SQL 长度预算分段，循环价格/路由指针在资源插入后设置。只对首次创建的空远程库导入，不对已有库重放初始化包。
3. 生产绑定 `moma-prototype-5120-model-ops`，预览绑定独立 `moma-prototype-5120-model-ops-preview`，绑定名均为 `MODEL_OPS_DB`。密码摘要放 Pages secret `MODEL_OPS_LOGIN_HASHES`。
4. 云端演示访问码仅以 SHA-256 摘要写入平台 secret，与本地演示密码独立。已有 D1 库应用新结构后，`yyg` 首次登录会补充缺失的演示数据，不覆盖已有业务配置。空库也可离线导出相同初始数据。
5. `verify-preview.js` 固定指向预览库，执行模拟检测/试调用/发布/下架和资源维护。禁止改为生产地址运行完整案例上架验收。
6. 正式发布使用现有 `moma-prototype`、production 分支。此字段升级须与新代码配套；旧代码不能直接连接升级后的字段结构。数据库不随代码回退而删除。数据库恢复前先导出备份并核对 D1 Time Travel 恢复点，不能以删除 `.local` 或重建生产库替代恢复。

当前证据及运行限制见 [PROGRESS](../docs/model-operations-d1/PROGRESS.md)。

## 永久编号整改

新建与存量对象均遵守 MODEL_OPERATIONS_IDENTITIES.md。模型服务只允许 model_service-UUID v4；不保留 offer- 编号或公开别名。日常命令发现旧服务身份映射时拒绝保存，须先完成专用整改。

先导出完整 D1 SQL 到权限受限目录，执行 `node versions/moma_5.12.0_estack/database/normalize-identities.mjs backup.sql normalize.sql`。脚本盘点五类公开身份，对存量 ID 生成一次性映射并扫描全部持久表及文本/JSON引用，在独立 SQLite 事务演练后逐字段比较全库业务内容。输出 SQL 含修订冲突检查、外键延迟验证、服务编号写入触发器；生产库使用 `wrangler d1 execute --remote --command` 在一次查询中执行演练通过的整份 SQL，不能拆分执行，也不使用文件导入（文件导入可能跨事务导致延迟外键校验失败）。历史内容只同步编号引用，不改费用、调用标识、状态或记录数量。备份文件不进入静态产物或版本控制。

整改后重新导出生产库，对同一映射逐字段比较；五类编号违规、旧 ID 残留与外键违规均须为零。维护 JSON 及 API 不接受旧编号定位。新增部署不应用备份或重放历史数据；新建服务继续由现有保存事务生成规范 ID。

### API 调用示例的网关地址

部署时为 Worker 设置普通变量 `MOMA_API_BASE_URL`，值是租户实际调用的模型网关地址，例如 `https://gateway.example.com/api/v1`。部署使用的版本前缀（如 `/api/v3`）随地址保留。后台模板库和租户调用示例会从接口读取这项配置。对于域名与后台分离的部署，填网关的对客域名。各接口格式的路径由模板和网关路由决定。

本地预览通过同名环境变量传入。使用 `MOMA_API_BASE_URL=http://127.0.0.1:5173/api/v1 npm run dev:preview` 可查看共享地址；这个回环地址只提供普通对话模拟。

### 部署 License 与模型广场范围

为本地后端或 Worker 绑定 `MOMA_LICENSE_EDITION=internal` 或 `commercial`。可选 `MOMA_LICENSE_EXPIRES_AT` 使用带时区的 ISO 时间。有效期由服务端核对。绑定后的规格不受浏览器站点配置影响。未绑定的原型默认保留原有站点体验。商业版到期后保留查询接口，拒绝新的商业写入。

模型广场沿用已有的登录账号和空间会话。服务端读取当前有效成员、组织及项目角色，并从「使用空间」读取企业内用版的本企业空间。卡片配置存入现有模型工作区，继续使用 schema 17。项目调用沿用原有权限和 Key 校验。

配置 `MOMA_LICENSE_PUBLIC_KEY`（P-256 公钥 JWK）与 `MOMA_LICENSE_DEPLOYMENT_ID` 以启用页面导入。签发方提供紧凑格式的 ES256 JWS，载荷含 `aud`（部署 ID）、`edition`（`internal` 或 `commercial`）、`jti`（授权编号）、`sub`（授权对象）及 Unix 秒级时间 `nbf`、`exp`。成功导入后以持久化授权为准，系统仅保存已验签的授权信息，不记录原始 License。未配置签发公钥时继续使用现有部署配置。

### 连接地址拆分

从升级前的一致性 D1 导出生成 SQLite 副本，执行 `node connection-address-migration.mjs <副本.sqlite> <新输出目录>`。脚本只读副本，输出逐条复核清单、正向 SQL 和回滚 SQL。核对清单里的旧连接，尤其是带有测试记录、自定义转发或关联模型的记录，确认切换后的完整目标地址与原值逐字一致。正向和回滚 SQL 各作为一次数据库事务执行，任一旧值检查失败时整批回滚。保留导出和迁移记录。
