# 195 - DS / FW 融合与 Yucer 底层升级

日期：2027-01-02。仓库：`vxture/vx-agent-yucer`。
状态：F00／F01／F02已合并；F03正式身份协议host实施和验证中，F04／F05待实施。
生产仍为 v0.16.4；已合并源码与生产状态分列，身份候选尚未合并或上线。
用户已明确授权本次参考 vxtpl 融合 DS / FW；无需再次询问是否开始本次 DS 升级。

## 1. 目标与边界

把通用控件、应用外壳、身份／会话机制、小聿交互基础分别收敛到 DS 与 FW 的正式接口，
减少 Yucer 重复维护的底层实现。Yucer 保留五个功能域的业务布局、领域服务、数据、
动作授权语义、快速流程和现有构建／部署分离机制。

升级以“现有业务继续可用、结构更一致、维护更少”为结果，不以装上几个依赖包结案。
不重做一个小聿、不复制 vxtpl 业务、不建立第二套权威会话／任务状态，不全局改成通用模板页面。
剩余 AI 验收另见 [194](194-xiaoyu-remaining-acceptance-backlog.md)，本计划不追认其通过。

## 2. 本次冻结的参考与目标版本

F00 对官方 GitHub 主干和 GitHub Packages 元数据作只读核对；下列均为已发布稳定版本，
版本依赖和 SHA512 integrity 已保存。源码清单中的 `workspace:*` 不作为产品安装版本。

| 项目 | 当前 Yucer | 本次迁移目标 |
| --- | --- | --- |
| `@vxture/design-system` | 17.1.0 | **18.1.4** |
| `@vxture/design-ui` | 14.1.0，产品直接引用 | **15.1.0**，继续直接精确声明 |
| `@vxture/design-tokens` | 6.0.0，间接依赖 | **6.1.0**，与 DS／UI 共享一个解析运行时 |
| `@vxturestudio/app-framework` | 未接入 | **2.4.0** |
| `@vxturestudio/app-framework-server` | 未接入 | **2.4.0** |
| `@vxturestudio/ai-framework` | 未接入 | **2.4.0** |
| `@vxturestudio/ai-framework-server` | 未接入 | **2.4.0** |
| Node | 根 engines `>=22`；Docker／主要 CI 使用 22；无 `.node-version` | **24.x，`>=24 <25`**，FW 服务端的必要条件 |
| pnpm | 10.30.3 | 保持 10.30.3，除非实际兼容问题另有依据 |

DS 18.1.4 的正式依赖是 UI 15.1.0／Tokens 6.1.0；FW App／AI 客户端的 DS peer 均精确为
18.1.4，两份 Server 包分别依赖同版客户端 2.4.0。Node 的表述是受支持主版本，
F01 再记录实际验证的补丁版和正式镜像身份。

参考固定为：

- [vxtpl 36913121](https://github.com/vxture/vx-agent-vxtpl/tree/36913121ade252ffa4d6f211115931f4b0549316)：
  已消费 DS 18.1.4 和四份 FW 2.4.0；采用 Node 24、产品 host 组合和标准 Header。
- [FW 8a8da732](https://github.com/VXTURESTUDIO/vxture-framework/tree/8a8da7321df2f161304a6ea4336e4be43bfb7ad0)：
  包 exports、配套版本、Header、身份和 AI 合约。
- [DS 9be75b27](https://github.com/vxture/vxture-design/tree/9be75b27162a9e43082111944a40230f73470aba)：
  18.1.4 变更记录、UI 15.1.0／Tokens 6.1.0。
- Yucer 起点：[main a0e20718](https://github.com/vxture/vx-agent-yucer/commit/a0e20718666c99bc303cc42b88e2e91e2a0761ad)，
  运行应用仍为 v0.16.4。其他本地旧 vxtpl checkout 不作参考。

本次授权覆盖上述迁移目标；实施期间出现更新版本时，不顺手改目标。
每个直接 DS/UI/FW 包用精确版本，提交 lockfile；以后升级仍需用户明确指令。
未来不以 `latest`、范围版本、源码路径、link 或本地打包代替官方发行包。
当前生效依赖仍以 package.json／lockfile 和 CLAUDE.md 的已安装版本为准，不能把目标写成已上线。
F02 实际升级完成后，同步仓库的生效版本及用户指定的
[DS 锁定登记](https://vxturestudio.feishu.cn/wiki/Pd7Bwhp38iTFPbkxw5icB4Eqnpf)，
记录最终采用版本和升级依据；本次计划登记不提前改写“当前使用版本”。

## 3. F00 实际盘点

扫描 Yucer `portals/app/app` 的非测试 TS／TSX／CSS（文本引用盘点，不是编译错误数量）：

| 项目 | 实际引用／文件 | 迁移含义 |
| --- | --- | --- |
| DS/UI import | 436 处／422 文件 | 不能只升级 Header，必须覆盖所有实际消费者 |
| `asChild` | 244 处／132 文件 | 按 Base UI 的 `render`／原生按钮合约逐项处理，不机械替换属性 |
| `LevelMarker` | 1 处／1 文件 | 先判断真实引用性质，使用处改为正式 Avatar／circleBadge 等合适组合 |
| `Empty` | 34 处／27 文件 | 区分原数据配方与新组合组件，按需用 EmptyState |
| `Pagination` | 7 处／3 文件 | 区分原生链接与受控表格，按 UI 15.1 正式 Pagination 迁移 |
| `Combobox` | 7 处／3 文件 | 旧数据驱动用途与新组合用途区分，必要时用 SearchSelect |
| `ViewModeSwitch` | 4 处／2 文件 | 检查已移除的 appearance 等参数 |

当前盘点未命中 FilterPanel／InputOTP 不代表导入别名或其他目录没有迁移项。
F02 必须用正式安装后的类型检查和页面运行补全盘点。

已确定的结构差异：

- DS 18 将 Radix 改为 Base UI 1.9.0；触发器、焦点、键盘、关闭时序和状态属性都可能变化。
- 五种页面模板、HeaderTools、偏好持久化／SSR 初始化移到 FW。不能删除旧实现后遗漏接入。
- 当前 `app-shell.tsx` 组合了自有导航、Workspace、并行 deck、Header 搜索、偏好、小聿与原生表单。
  必须逐 slot 保留当前能力，不能用模板文件覆盖。
- 当前 Providers 和根 layout 保留主题／语言、toast、tooltip、全屏等职责；需要重新核对服务端与客户端边界。
- 当前 `.npmrc` 只有 `@vxture`；FW 需要 `@vxturestudio` registry scope 和各构建主体实际读权限。
- Yucer 使用 Next 16.4／React 19.3／Prisma 7.10／TypeScript 7；不因 vxtpl 使用不同版本而降级。
- FW 部分 README 仍含旧阶段／旧 DS 文案；以正式包元数据、exports、当前消费代码和实测为依据。

## 4. 分工与产品适配

| 层 | 复用对象 | Yucer 保留的责任 |
| --- | --- | --- |
| DS | tokens、控件、图标、排版、焦点／可访问性合约 | 批准的业务布局与 scoped CSS；不 fork DS、不全局覆盖基础控件 |
| FW App | ProductShell、页面模板、Header、偏好、公开 session snapshot | 五域导航、详情上下文、页面入口、并行面板、业务按钮及菜单权限 |
| FW Server | 产品 host 注册、身份／会话与平台协议机制 | 自有部署配置／凭据闭包、两道门、资源和动作授权、租户数据库、C3 本地用量边界 |
| FW AI | 对话 UI、controller、提交／事件／回执的基础合约 | 一个小聿、已验证任务存储、意图分流、工具、专用流程、业务文案与三模式语义 |
| 原领域服务 | 已有事务、幂等、字段／状态规则、审计和原生表单 | 继续作为页面与小聿共用执行端，不迁到模型、浏览器或模板里 |

vxtpl 的产品 host、路由配置、scope 校验和包配套检查作为参考；
其样例技能确认、时限、助手调度和身份 rollout 不能直接成为 Yucer 业务规则。
遵守 [ADR-047](../30-design/decisions/ADR-047-explicit-business-instructions-authorize-actions.md)
及 [41 规格](../20-specs/41-xiaoyu-business-execution.md)：明确新增／修改已授权，不能再确认同义操作。
高后果动作、必须本人确认的事实和原业务审批仍由具体动作决定。

## 5. 六批实施任务

| 批次／状态 | 具体任务与范围 | 依赖 | 批次退出标准 |
| --- | --- | --- | --- |
| [x] F00 基线与计划 | 剩余 AI 归集；官方包版本／配套关系核验；vxtpl／FW／DS 精确参考；迁移盘点和验收计划 | 当前用户指令 | 194／195 与索引、旧台账和记忆关联；明确目标不等于已安装。本文已完成该范围 |
| [x] F01 Node 24 与安装基线 | 新分支从最新已验证 main；记录本机 Node 24 补丁；更新 engines／本机版本入口／现有 Node CI 与 Docker 基线，类型依赖同步；核对两 registry 的清洁安装读权限及 lockfile 行为 | F00 | 使用 Node 24 的 frozen install、原类型／测试／真 PG／构建；精确镜像启动。不安装没有实际消费者的 FW 来凑进度，不改 build／deploy 分离和 owner 门 |
| [x] F02 DS 18 与应用外壳 | 在同一兼容候选中迁移 Base UI 消费者、DS/UI/Tokens 及 FW App 的 Shell／Header／偏好／模板；实际用到服务端配套时一起接入。修订精确版本和单运行时检查；迁移产品路由和样式 source | F01 | 原 90 页及实际原生／并行面板入口构建通过；五域桌面／窄屏、表单／菜单／弹窗／键盘走查；偏好重载／SSR 正确，无缺失控件和上下文重复实例 |
| [ ] F03 身份与会话 host（正式协议已接入，生命周期验证中） | 参考 vxtpl registration／bootstrap／customer identity 接入 FW Server 正式端口；映射现有配置、Redis、已验证身份和平台协议，统一服务端缓存／scope；调查 AI-R04 的重载组织异常 | F02；现有平台注册／服务配置可满足正式合约 | 单一部署选择单一路径，已选正式路径失败不回落到旧会话；登录／续期／退出／重检和原草稿恢复正确；真实多身份条件不足仍留 AI-R04，不伪造生产通过 |
| [ ] F04 小聿框架融合 | App/AI 四包保持目标配套；用官方 AI UI／controller 接原任务／事件／回执适配器；服务端如接协调器须适配原 PG／执行租约，收敛旧调度而非双跑。保留三入口共用和快速业务服务 | F02／F03 的身份和 UI 合约 | 工作台／侧栏／原生表单同任务一致；明确创建、填写、修改、补充实际回读；缺项可手改、部分成功可续；刷新／停止无重复执行；三模式前后端一致；进度默认收起且无私有推理 |
| [ ] F05 业务与发布验收 | 合并必要的迁移后回归和 194 待办样本；五域和客户快速建档优先，验证清洁安装／镜像／升级前后效率，清除本轮已替代的底层实现；正常 PR／原门／独立构建／本人部署／生产回读 | F01 至 F04 相应变更通过；实际发布范围冻结 | 下文六项有精确版本和证据；说明保留待办与限制，不把欠缺条件扩大成所有功能阻塞；实际新能力用 minor，兼容修正用 patch，发布时再确定 tag |

F02 的配套变更不能拆成“先上 DS 18、之后再补已移走的 FW 功能”的不可用中间生产版本。
每批可以有多个小 PR，但每个合并状态必须能独立安装／构建／运行。
应用发布可在经过验证的兼容里程碑进行，不为文档、未接线依赖或中间坏态发版本。
不改变平台规范；若正式接口缺失，先记录具体上游问题，只在实际必要时提出最小联动。

## 6. 六项业务验收

1. **安装与单一运行时。** 清洁目录用官方 registry 和冻结 lockfile 安装；DS／UI／Tokens 只有一套，
   FW 配套版本与 peer 相符，manifest／lock／tarball integrity 一致；无源码链接、影子组件库或双 controller。
2. **五域页面可用。** 列表、详情、表单、并行 deck、门禁、设置和全局小聿逐入口检查；
   标题遵循 DS，保留现有业务布局和主／副／更多／展开操作；宽屏、390px 与 320px、键盘及焦点恢复有实测。
3. **偏好与身份正确。** 语言、主题、密度、字号、面板显隐／宽度重载保持，首屏无错误偏好闪变；
   续期／退出／重检不串 scope。用户凭据只在服务端；C2 权益与本地权限原顺序保持，资源展示不取得业务授权。
4. **快速业务仍快。** 用户给公司概要后，一个主来源、必要时一次短整理、原服务创建；必填未知只补事实，
   可选未知留空，允许人工快改。不增加完整记忆／上下文扫描、多源重复检索、通用长分析或“是否新增”的第二次确认。
5. **对话与执行一致。** 实际保存和原生回读相符，当前与历史结果各自正确；业务文本不显示任务 UUID／HTTP JSON；
   默认收起公开处理步骤，不把模型私有推理作为可展开内容。失败／部分成功给明确可操作入口，停止／刷新不重复写。
6. **时效与发布可追溯。** 同一场景比较升级前后首次反馈、可编辑／可用结果、保存、恢复、模型与总耗时；
   单样本不冒充 P95，无意义的检查不进入业务关键路径。保留原六门、真 PG、Sonar 实际结论、扫描差异、
   精确镜像 Docker 和生产证据；生产由 owner 本人批准，异常可回滚到已验证的上一镜像。

若涉及持久结构或会话格式迁移，须在对应批次先写兼容／退出方案，再评估回滚；
不能仅凭上一镜像仍存在就宣称可以安全回滚。历史任务、草稿、授权记录和只增不改的日志须可读取。

## 7. F00 证据与下一执行点

私有证据根：`/Users/stonesmoker/.codex/yucer-foundation-upgrade-20270102/`。

- `reference-binding.json`：参考 vxtpl 精确提交。
- `published-package-cohort.json`：七包正式 registry 版本、依赖／peer、Node、发布时间、下载地址和 integrity。
- `published-tarball-verification.json`：七份官方发行包均已实际下载，SHA512 与 registry 一致；仅只读解包，未安装到产品。
- `migration-inventory.json`：当前非测试源码文本引用与逐文件路径。
- `vxtpl-reference/`、`framework-reference/`、`design-reference/`：只读的精确参考内容，不用于源码安装。

F00完成时下一执行点为 **F01**。该历史计划要求开始时重新核对 Yucer 最新 main，保持本次冻结的 DS/FW 目标；
先使 Node 24 下原应用可安装、可构建、可运行，再开始跨主版本的控件和外壳迁移。
本文件完成不表示 FW 已接入或生产版本已变化。

## 8. F01：Node24 与官方发行包安装基线（已完成）

用户要求按六批连续实施，每批彻底处理其对应的 DS/FW 接入范围。
F01 从 PR1016 正常 squash 的 main `24df192bed68d5dbba28dee14fb919b20f1c8266` 创建新分支；
主干原六门和 CodeQL 已通过。F01 是 FW 的运行前提，不以此替代 F02 的真实控件／外壳迁移。
所有后续批次均需登记实际消费者、被移除的旧实现、原业务回归和剩余范围，不以依赖已安装结案。

当前候选同步根 engines `>=24 <25`、`.node-version`、全部五处 setup-node、Docker 共享 base、
App／shared 两个包的 Node 类型和 lockfile；加入 `@vxturestudio` 官方 registry scope，
Dependabot 保持两 scope 不自动升级。没有改变工作流触发／六门／build-deploy 分离／本人部署审批。
`check:runtime` 及正反例防止本机、CI、builder／runner 重新分叉。

实际本机使用官方 Node **24.24.0**（发布日 2026-12-07），下载 SHA256 与官方 SHASUMS 一致；
Node 类型 **24.19.5**，lock 仅该类型及其 undici-types 配套变化，业务运行依赖和现有 DS 精确版本未变。
本机 frozen install、完整类型检查和六项运行基线正反例已通过；完整普通回归、正式 FW/DS cohort
隔离安装／实际 imports、Linux 候选镜像、原 PR／CI 和真实 PG 结果仍待后续记录，不先结案。

F01 首轮 PR1017 的 Node24 构建、普通回归、静态和安全检查通过；真实 PG 管理员 lane 通过，
服务账号 lane 为 141 通过／4 失败。四项在测试夹具的第二模块实例导入处报
`MODULE_NOT_FOUND`，Node24 的同步 ESM hook 将 CommonJS namespace 当作文件名；没有运行到事务断言。
夹具改用 tsx 正式 CommonJS namespaced loader，继续断言模块实例不同以及事务／回滚／并发隔离，
未修改业务事务代码或减少原测试。原失败证据保留。

本机原 155 份 DDL 的隔离 PG18.7、原 `yucer_svc` 下，整份 native-save 验收 **29/29** 通过，
零失败零 skip，包含上述四项。任务容器／卷／网络已全部删除，原 11 镜像／4 卷保持。
严格总资源清单因默认 bridge ID 再次变化而 FAIL，原因未明；与 194 的 ENG-R01 同类观察单列，
不把整个脚本写成全部通过，也未重启 Docker 或修改全局网络。

官方 DS18.1.4／UI15.1.0 与四份 FW2.4.0 的独立消费目录已经完成冻结安装和真实加载：
DS 按钮 SSR、FW Shell／HeaderTools、Server runtime、AI controller 和只读 history 均通过。
慢下载先失败；随后以同 SHA512 的官方 tarball 填充缓存（90 个文件逐一核对），最终 manifest／lock
仍是官方 registry，没有文件依赖、源码链接或本地重建。此为包运行兼容证明，非 Yucer 接入完成。
Linux Docker Hub 访问超时，候选容器门仍开放，后续通过原构建流程取得精确镜像再验证。

F01 证据：`/Users/stonesmoker/.codex/yucer-foundation-upgrade-20270102/f01/`。
此批没有生产业务写入、模型请求、权限扩大或平台应用改动。


## 9. F01 源码交付与 F02 实施检查点

PR1017 精确 head `27847b816a99cdb48bd1f546c2edcdc7b28cbe2c` 全部原检查和实际 Sonar 通过，
新增代码覆盖 87.3%、重复 0%、新增问题／热点 0。真实 PG 双 lane 为管理员 709＋服务账号145，
共854项通过、0失败、0 skip；该结果不是普通测试的条件跳过数。正常 squash 到 main
`72f95a5b5ca8be48795614dd7fa141c9a328e44d`。主干检查与 Linux 镜像仍按精确提交单独核对，
不把源码合并等同 F01 完整退出。独立 beta 构建只用于镜像验收，不部署 beta 或生产。

F02 从同一正常合并 main 开始，官方冻结依赖实际安装为 DS18.1.4／UI15.1.0／Tokens6.1.0、
FW App2.4.0；其余 Server／AI 包留给真实消费者批次，不以无用安装凑配套。
全部直接依赖精确声明；原 design-pins 守卫扩展到已使用 FW 的固定 cohort／单实例，
原正反例及新增FW正反例8项通过。

当前实际迁移包括234处触发器组合（Base UI render）、菜单点击事件、Radio／ToggleGroup／
Checkbox 合约、keepMounted、HoverCard延迟、关闭／选中／折叠属性和定位变量；
保留小聿自有业务状态 data-state，不按文本一刀切。busy Dialog 的关闭保护移到正式Root接口。
旧租户默认图片文件路径已失效，改用 DS 正式资源导出；导航分隔线使用新语义 token。

FW 实际消费者包括 HeaderTools、两类 AppSidebarNav、唯一 AppPreferencesProvider／adapter／
首屏 bootstrap，62个原页面使用正式页面模板（15表单、15列表、11详情、20设置、1总览）。
DS 官方 ContentWidthProvider／Container 接三档宽度，旧 standard cookie 映射 default，
保持每账号隔离；主题／密度／字号继承旧存储，locale保留服务端cookie权威。
首屏脚本与官方adapter真实运行6项，加原宽度／分隔线共10项专项通过。
页面盘点90页／79并行槽／1576控件声明、0错误；正式构建、完整回归和浏览器交互仍继续。

### 产品外壳适配边界（TD-042）

FW2.4.0 的 ProductShellPage 固定整页Header：Launcher标签仅接受字符串、工具区固定包含语言／
全屏，scope标准面板需要尚未接入的租户切换协议。直接覆盖会丢失已批准五域业务指标明细、
现有帮助／消息／设置编排和小聿待办数量。因此本批保留产品 AppShell 的 DS slot 组合，
以FW公开的preferences／tools／sidebar／pages能力收敛通用实现；不复制FW源码，
不关闭已有功能，不安装第二套会话或控制器。不能声称 ProductShellPage 已整页替换。
详细退出条件登记在 operations TD-042，F03继续核对身份协议就绪后可收敛的scope部分。

F02首轮本机检查点尚未提交或发布。首轮完整回归发现旧分隔线颜色断言失败，已修消费者而非删除断言；
初次dev因旧DS图片路径构建失败，已修正式资源。首次浏览器导航超时／ERR_EMPTY_RESPONSE，
尚无成功UI证据，不追认为通过。本机无数据库或真实身份注入，仅既有开发内存数据，
未访问生产数据或主动调用模型。F03至F05仍待相应前置范围完成。


F02 第二轮本机正式 build 成功：编译、类型、RSC／静态生成和90页产物校验均通过。
首轮 build 因 FW client barrel 的 export-star 被Next16拒绝，已参考精确vxtpl增加产品端具名
client re-export边界；仍运行正式FW组件，没有复制实现或修改包。移除无消费者的旧next-themes直接依赖。
完整普通回归首轮5248通过／1旧分隔线失败／734条件skip；该处修正后原断言与偏好宽度专项10项通过。
候选随后按正常PR继续远端完整回归和真PG，尚未把本机部分证明追认为全UI／生产通过。
F01主干53309734800原门及CodeQL、Sonarworkflow成功；实际mainSonar仍ERROR，
与原基线同15个BUG／VULNERABILITY key、无新增失败条件。beta-20270102.1只触发build53311951568，
不部署环境；Linux启动证据待构建后取得。


PR1018首轮三个安装job被官方FW包403阻断，尚未运行后续类型／普通／PG测试。
已确认FW发布在VXTURESTUDIO，包为private；当前仓GITHUB_TOKEN不能跨该发布组织读取。
vxtpl既有做法与Yucer bootstrap规范均使用组织共享NODE_AUTH_TOKEN（已对本仓可用），
因此仅将ci三处与build校验／BuildKit npm读取改为该既有secret引用；不新增／读取secret值、
不授予额外权限、不改GHCR登录、触发器／六门／build-deploy分离或生产本人审批。
修正后必须重跑原CI，不能把403算作代码通过或以本地缓存替代远端正式包读取。

本机localhost实际菜单、筛选、主题／密度／字号／宽度修改及重载保持、中英文切换已通过；
先前127.0.0.1别名出现Next开发HMR跨来源限制，冷启动期间点选未就绪不记为通过，
不据此声称生产出现相同根因。客户编辑入口已导航到原生资料，继续核对弹窗／取消与其他域。


## 10. F01 退出与 F02 实际交互验收

F01 的精确 main `72f95a5b` 已经独立 beta 构建53311951568／attempt1成功；
`beta-20270102.1` 仅用于镜像验收，未部署任何环境。正式回执、manifest／config和10层
压缩digest＋diffID核对一致。首次一层网络读取超时保留；第二次复用已校验原层取得同一官方镜像，
没有本机重建。Linux隔离启动实际Node24，两次health200，nonroot、无凭据／挂载／宿主端口、
internal network、scheduler off通过。任务容器／网络／新增精确镜像和下载全清，原11镜像／4卷保留。
严格总资源清单仍因默认bridge ID变化FAIL，原因未明；ENG-R01继续单列，不改原脚本结论或全局Docker。
F01运行基线批次退出，不等于DS／FW界面或生产升级。证据为f01/beta-runtime。

F02 PR1018 head `a698e213` 原六门、CodeQL及实际Sonar通过：普通5254通过／729条件skip／0失败，
真实PG管理员709＋服务145＝854通过／0skip；动态HTTP18通过另列。实际PR Sonar新增覆盖80.9%、
重复0%、新增BUG／漏洞0、36条维护提示。原403和本机首轮分隔线失败保留；补充修正后将按最终head重核，
不能沿用此head结论作为最终结论。

本机Node24开发内存数据，localhost4079，通过以下实际UI检查：

- 五域桌面均正常；390及320像素十次域首页读取，标题与业务指标正确，document scrollWidth等于viewport。
- 主题／密度／字号／宽度修改后重载保持；中英文实际切换，最终恢复中文、浅色及三项标准偏好。
- 客户筛选华东得到1/98，编辑菜单打开原生弹窗；取消和Escape关闭且焦点返回原触发器。
- 只填名称创建本机QA客户，取得UUID和ACC-0190，原生详情及重载回读一致；其他可选信息保持空。
  没调用模型、真实OIDC、PG或生产。它证明控件与原内存服务接通，不替代F05生产业务验收。
- 详情标签页点击，以及方向键移动后Enter激活通过；板块展开收起、联系人悬浮详情（含职务）、帮助弹窗通过。
- FW设置导航分组收起后重载保持，随后还原；业绩导航及全年→Q1单选产生真实period查询并更新内容。
- 新建表单320像素可用且无document横向溢出；详情390／320通过。走查发现窄屏默认资料栏遮住正文，
  已改窄屏默认关闭、显式展开、Escape关闭，桌面状态独立；原编辑器保持挂载。
- 结算域三项汇总暴露内部字段名，已补双语业务标签；域首页自绘链接补DS细描边token。

开发环境冷编译和浏览器导航等待超时均保留，随后实际页面可读；不将dev编译耗时当作生产耗时。
完整90页／79并行槽构建与盘点通过，不声称每个管理入口和所有键盘组合都完成生产验收。
新QA客户在本机内存，无生产对象；F03至F05尚未完成，生产仍v0.16.4。


## 11. F02 正常合并与版本登记；F03执行范围

PR1018 最终head `7739d8a9292a3df0deb925585003500784fba69e` 的原六门、CodeQL及实际Sonar均通过；
普通5254通过／729条件skip／0失败，真实PG709＋145＝854通过／0skip；新增覆盖80.9%、
重复0%、新增BUG／漏洞0、36条维护提示。2027-01-02正常squash到
`5967da46473224b71bfd952e1f368de55b997bfd`，两者tree `644654b095813a380f130c7d9233c0e809142dc7`一致。
精确主干检查仍独立核对，不用PR状态代替；没有应用tag或部署。

用户指定Feishu锁定台账已在本次正常合并后追加「Yucer DS／FW 基础升级与版本锁定｜2027-01-02」，
页面显示Saved to cloud。记录源码采用DS18.1.4／UI15.1.0／Tokens6.1.0／FWApp2.4.0、
PR和精确提交、验证边界及后续升级必须明确指令；明确生产仍v0.16.4／上一组DS，F03至F05未完成。
旧12月登记完整保留，未修改其他产品条目。F02范围交付，不把TD-042整页组合和后续身份／AI目标误写为完成。

F03从精确main5967da46建立独立工作树及分支codex/f03-framework-identity-host，尚未修改生产身份行为。
已确认正式API选择：优先createBoundPlaneApp／createRegisteredPlaneApp，以产品host映射已部署合约。
实施必须按以下顺序收敛，不先装空Server依赖：

1. 固定产品、部署、客户平面与配置generation；凭据留服务端闭包，客户端仅公开显示投影。
2. 核对原注册回调`/api/auth/oidc/callback`、cookie、Redis字段／撤销索引与FW默认合约的兼容映射。
   不能要求平台更改注册来适配模板，也不能在正式路径失败后回落旧会话。
3. 保留前台活动和后台检查区别。FW默认central为active:false、freshSession只按token到期续期，
   Yucer还需要前台组织上下文刷新与当前平台成员资格；产品host必须明确适配这些责任，不能用默认模板丢掉。
4. 选定唯一会话检查／刷新及持久写入者。保留原租约、撤销、未知状态与草稿恢复语义；
   必须先证明兼容回滚或登记新格式的退出方案，再切换真实消费者。
5. 权益C2、当前成员资格、产品local_authz与资源scope原顺序不变；展示资源不产生业务授权。
6. 验证登录／续期／退出／重检、组织上下文变更、并发刷新／撤销及API与小聿共享身份，
   然后原类型／构建／真PG／CI。真实多身份条件不足继续留AI-R04，不能用demo算作生产通过。

F03只读调研证据：private基础升级目录f03/host-analysis.json。当前尚未安装Server／AI包；
F04小聿融合和F05完整发布验收依旧待办，生产状态不变。


## 12. F03 正式 OIDC 协议 host 与原会话兼容验证

F02精确主干5967da46的CI53317688130和CodeQL53317688156已成功。
实际main Sonar仍为ERROR，原15个BUG／漏洞issue keys完全相同，新增0；不能写成main实际质量门全绿。
F02本机开发进程已停止。

F03实际安装官方`@vxturestudio/app-framework-server@2.4.0`，与已安装App2.4.0配套，
精确版本和官方integrity写入lockfile。以下是真实消费者，非空端口或只装依赖：

- `framework/identity/oidc-host.ts`用`createBoundOidcClient`建立固定Yucer客户平面注册。
  配置变化销毁上一实例，操作前后核对当前绑定；凭据只留服务端闭包。
- 登录入口用正式`startAuthorization`，保留原PKCE、单次state、silent／switch标记和原注册回调。
  普通登录使用Accounts的prepare协议，保存实际callback TTL；silent不增加prepare请求。
- 回调、续期和backchannel验证共用正式交换／验证接口；删除本地postToken、JWT远程验证和旧token交换实现，
  不在正式失败后回落旧协议。验证成功后仅把同一token的claims映射到原RpSession字段，不追加验签或网络。
- `createPinnedOidcNetwork`固定可信endpoint并共享公钥；只缓存公开discovery 60秒，同代并发共用一次获取。
  用户token、profile、status和业务授权不进此缓存。metadata最多64KiB，失败不缓存。
- 产品保留原较早到期规则，deadline取正式FW已验证exp与响应expires_in的较小值；每次操作独立，
  缺expires_in仍采用原300秒。自定义scope与FW固定customer scope不一致时拒绝登录，不静默扩大。

原`login-state.ts`仍是唯一Redis租约／fenced write和状态调度者；key、cookie、撤销索引及草稿格式不改。
保留前台active:true／后台false、前台组织上下文刷新、C2权益→当前成员→local_authz→资源scope顺序。
`logoutResponse`继续在Redis故障时清浏览器指针并导航可信Accounts退出地址，保留id_token_hint和切换标记；
不增加一个依赖discovery成功才能退出的新条件。没有第二会话库、定时器、身份默认值或服务身份fallback。

此阶段使用正式**协议host**，尚非`createRegisteredPlaneApp`／`createBoundPlaneApp`整页会话host全量替换；
产品单会话调度适配登记为operations TD-043，并明确退出条件。
FW默认被动central及token到期策略不足以表达现有前台活动／组织context刷新；
不能套空ports宣称整页接入。F03仍需按本节真实结果核对完整生命周期和scope兼容后结案，
原AI-R04多身份重载组织异常根因未实证，继续留194，不称已修复。

本机Node24初轮普通回归5,240通过／734条件skip／0失败；删除的3份本地协议测试已被正式FW＋
真实HTTP和签名token的更高层测试替代，不通过保留旧测试旁路维持双实现。
身份全选110通过／5真实Redis条件skip／0失败；新增并发expiry、在途配置变化、公钥轮换与不可达恢复、
scope差异后，host16项通过／0skip。真实Redis7.4.7＋本地HTTP IdP与原store共22项通过／0skip，
验证单次state、旧Redis格式、前台／后台区别、三并发仅一次续期、跨workspace旧请求拒绝、unknown恢复及撤销阻止迟到回调。
Docker引擎正常，但Docker Hub连接超时；此次改用官方Redis7.4.7源码构建临时本机进程，
只绑定127.0.0.1、关闭持久化，不使用生产凭据。测试完成已停进程、清空测试namespace并移除下载／构建目录；
Docker原11镜像、4卷、3网络、0容器保持，之前ENG-R01的历史差异不因本次保持而追认为已修。
最终复核补齐metadata端点目录的缓存前校验：无效端点不得缓存，服务恢复后下次即可重试；
最新host16项通过，Redis1项在该次无服务运行中条件跳过，最终原CI将再跑真实Redis。
首专项夹具时钟失败保留，修正仅在fixture，不改产品时钟规则。
Node24最终类型检查和90页生产构建通过；完整真实Redis、真实PG和安全门继续由原CI验证。
未调用模型、未生产业务写入、未改Platform／Atlas／费用／DDL／原工作流门槛。
F04真实AI接入和F05整体发布验收尚未实施，生产仍v0.16.4。

PR1019已建立；首head058e9118的类型／构建／普通回归／静态安全／CodeQL已通过，数据库与实际Sonar未完成。
最终缓存修正与本机联动结果同步后，按最终精确head重新核对原检查，不沿用旧head结论。

## 13. F03 最终候选的原门结果与实际 Sonar 修正

head914a46c5的原六门、CodeQL及Sonar扫描工作流成功；普通5,246通过／729条件skip，
真实Redis联动执行通过；真实PG管理员709＋服务账号145＝854通过／0失败／0skip。
但**实际Sonar质量门ERROR**：新增coverage94.9%、dup0、安全评级A，scope集合的默认字符串排序
被判定为1个可靠性问题，另13条维护提示。未因六门或扫描工作流成功而合并，也未更改门槛／排除项。

修正为直接检查固定四个scope的集合成员关系，不再依赖排序；同时清理本批Error构造、
无必要async、默认参数对象和登录prompt嵌套三元写法，不改变业务规则或新增请求。
本机Node24身份全选114通过／6真实Redis条件skip／0失败、最终类型检查通过；
修正后必须按新精确head重跑原CI和实际Sonar，不能沿用914a46c5的已过结果。
