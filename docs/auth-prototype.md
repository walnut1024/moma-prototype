# 5.12.0 登录与账号认证

统一登录、权限拒绝和返回路径见[共享规格](PAGE-SPEC.md#注册认证与租户空间)。控制台项目、企业成员和管理员范围见[前台项目管理](../versions/moma_5.12.0_estack/PAGE-SPEC.md#前台项目管理)。

- [登录页面](../versions/moma_5.12.0_estack/src/AuthExperience.jsx)使用用户名、手机号或邮箱和密码。按服务端返回的可用空间选择身份。找回密码、受邀加入各有入口。受邀账号不匹配时先切换账号。
- 认证申请关联当前账号。提交、补充资料、审核和取得企业权限分别验证。未登录或无权限时不得依据本地偏好展示企业数据。
- 验证统一登录与会话撤销用[登录测试](../versions/moma_5.12.0_estack/tests/d1-unified-login.test.mjs)，验证返回地址用[导航测试](../versions/moma_5.12.0_estack/tests/login-navigation.test.mjs)。测试验证码不能证明短信送达或真实身份已核验。
