# 60-operations - Runbooks, audits, tech debt, incidents

Operational material for this repo: runbooks (`RUN-*`), audits, the tech-debt
register (`TD-NNN`), and incident notes.

## Tech-debt register (TD-NNN)

TD-041：小聿安全 Markdown 渲染缺口，见本文末尾；临时组合仅使用 DS token。

Append-only. Each entry is a known, deliberately-deferred debt with a stable ID
(never reused).

| ID | Title | Opened | Status |
|----|-------|--------|--------|
| TD-001 | 域业务规则尚无实现，仅有文档口径 | 2026-08-12 | closed 2026-08-15 |
| TD-002 | 产品界面文案违反 source ASCII-only 规则 | 2026-08-15 | open |
| TD-003 | 逾期承诺扫描的读后写竞态，缺一条部分唯一索引 | 2026-08-17 | **closed 2026-08-29**（0016 部分唯一索引 + 冲突映射为 alreadyQueued） |
| TD-004 | 能力依赖用浮动别名 `stable`，不钉版本、不收弃用信号（L1 规范 X-4） | 2026-08-17 | open（本仓一半已还：版本入审计 + turn 内钉住 + 弃用告警；跨 turn 钉住与 Atlas 模型面无版本仍开） |
| TD-005 | 登录页的环境背景无 DS 元素可用，本地实现为权宜 | 2026-08-17 | open（DS 14 复核 2026-09-26：仍缺；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)） |
| TD-006 | DS 无计数徽标元素，助手入口的待办数用 destructive Badge 顶替 | 2026-08-24 | open（DS 14 复核 2026-09-26：仍缺；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)） |
| TD-007 | DS 无正文行宽（measure）token，八处判断文案手写 `max-w-[62ch]` | 2026-08-24 | open（DS 14 复核 2026-09-26：仍缺；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)） |
| TD-008 | 旧战况板图表本地实现 | 2026-08-24 | closed（2026-11-13：无引用旧组件已删除；不代表上游已补齐） |
| TD-009 | DS 无环形进度元素，信号评分环本地实现 | 2026-08-25 | open（DS 14 复核 2026-09-26：仍缺；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)） |
| TD-010 | 规则层的英文理由串直接当界面文案外泄 | 2026-08-25 | **closed 2026-08-29**（可达性守卫上线，全部可达 code 有句子） |
| TD-011 | /account/[id] 的 key 警告：误判为 DS 缺陷，实为本仓 DecisionChain 缺 key | 2026-08-25 | closed 2026-08-25 |
| TD-012 | npm 侧 Dependabot 自建仓起从未成功，且 `audit` 只在推送时跑 | 2026-08-27 | 已关闭（2026-11-06，#583/#586）：引用组织 NODE_AUTH_TOKEN 并显式保留 npmjs 默认源；npm 任务 42209048119 成功，生成 10 条更新 PR；sca-watch 已成功运行 |
| TD-013 | `new_logo` 是计数指标，却用 `Money` 承载，表单让人用货币填一个数量 | 2026-08-27 | **closed 2026-08-28** |
| TD-014 | 快照记录了它服务的周期，却从不按周期过滤——`closed_amount` 是全部历史赢单 | 2026-08-28 | **closed 2026-08-28** |
| TD-015 | SonarCloud 报「新代码覆盖率 0.0%」，实际是 91.41%——自动分析模式不接收覆盖率 | 2026-08-28 | **closed 2026-08-28** |
| TD-016 | 权限目录里 10 个 action 声明了门，背后没有任何动词——其中一个还带着在售的功能键 | 2026-08-28 | **closed 2026-08-29**（已还 7，删除 3） |
| TD-017 | 四层密钥防护里有两层从未上电，而 CLAUDE.md 把其中一层当既成事实写下 | 2026-08-29 | open（层 3 已关闭；sca-watch 已证自主运行；**仅余层 1 已启用未证明**） |
| TD-018 | L1 规范 X-3 要求的审计记录表本仓从未建过——之前误判为与 C3 用量信封的权威冲突 | 2026-09-01 | **closed 2026-09-01**（`local_audit.event` + 两个面接线：管理面五个动词、消费面流式与非流式两条路径） |
| TD-019 | 八个 `prisma-store.ts` 从未跑过真实数据库，两个都是真 bug | 2026-09-02 | **closed 2026-09-02**（94 个 `*.db.test.ts`，PR #149） |
| TD-020 | 没有任何一次运行能测出本仓的真实覆盖率，而 CI 发布的正是瞎的那一半 | 2026-09-02 | **closed 2026-09-02**（`merge-lcov.mjs` 合并两半，PR #151） |
| TD-021 | Dependabot 在修复落地之后仍然新建告警，且从不自行复评——四条高危全是陈旧信号 | 2026-09-03 | open（本轮四条已以 `inaccurate` 关闭；复发机制未消除） |
| TD-022 | DS DataTable 操作列的「固定 64px、锁定」是文档，不是实现 | 2026-09-05 | 半关（DS 14 起三条定宽列由 DS 自己钉 64px，`EDGE_COLUMNS` / `ACTION_COLUMN` 已删；列宽档仍是 `min-w-*`，逐列宽度照旧；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)） |
| TD-023 | DS 没有步骤条 / 时间轴件 | 2026-09-06 | open（`delivery-plan-flow.tsx` 垫着；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)；DS 14 复核 2026-09-26：仍缺） |
| TD-024 | FilterBar 的视图切换无法本地化，DS 的默认值也与它自己的文档相反 | 2026-09-07 | open（无垫片可建；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)；DS 14 复核 2026-09-26：仍缺） |
| TD-025 | DS 没有大屏这一类元件：分级地图、蜂窝底、折叠托架，也没有连续色阶 token | 2026-09-07 | open（三处垫片，全部只用 DS 令牌；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)；DS 14 复核 2026-09-26：仍缺） |
| TD-026 | DS `ViewModeSwitch` 的两个图标写死（list / squares-four），无法表达"清单 / 树"这一对视图 | 2026-09-10 | open（`member-view-switch.tsx` 垫着，同一组合换图标；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)；DS 14 复核 2026-09-26：仍缺） |
| TD-027 | DS 图标表里 `role` 就是 `UsersIcon` 的别名，与 `users` 渲染出同一个 SVG | 2026-09-12 | open（角色管理三处换用 `user-circle`；已定位现成修复 - 依赖里就有 `IdentificationCard`；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)；DS 14 复核 2026-09-26：仍缺） |
| TD-028 | 已应用的增量被原地修改，没有任何守卫 | 2026-09-14 | 已关闭（2026-11-06，#582）：基准 SHA 守卫及真实 Git 回归测试通过全部 CI；拒绝修改/删除/重命名已有 SQL，允许新增 |
| TD-029 | `next dev` 自 v0.1.6 起全站 500：instrumentation 把 ioredis / pg 拖进非 Node 编译 | 2026-09-15 | 已修复（`next.config.mjs` 按运行时给 Node 内置模块加 externals/fallback） |
| TD-030 | `50-role-permission-catalog.md` 表头「权限目录（19 项）」落后于种子，`incr/0010` 起多次增删未回填 | 2026-09-15 | **closed 2026-09-22**（26 项权限、31 个预置角色、420 条授权，逐条核对 catalog.ts 镜像） |
| TD-034 | DS `Section` 没有收起态：收起后仍留标题分隔线与空正文区 | 2026-09-23 | open（**半项已还 2026-09-26**：标题行对齐由 design-ui 11 的 grid 表头解决，覆盖已删；`Section` 仍不转发 `divider`，收起态垫片保留；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)） |
| TD-035 | 放行仍在产品内按配额池判断，与「配额归平台」的裁定不符 | 2026-09-25 | 已修复，待发布验收（2026-10-22 owner 明确两指标软限） |
| TD-036 | DS 字号最小档 12px，mockup 的 10.5–11.5px 次级字没有档 | 2026-09-26 | open（本地 `text-[11px]` 等 32 处，全部点名；已上报 [vxture-design#111](https://github.com/vxture/vxture-design/issues/111)） |

| TD-039 | DS Progress 缺少语义颜色和多档节点接口 | 2026-11-12 | open（承诺达成仅组合原生进度和 DS 颜色令牌） |

Note: the template's own TD-001 / TD-002 (the `@vxture/shared` value-domain
dependency and the vendored health-identity deviation) were both closed upstream
on 2026-07-21 before this repo was instantiated. Their fixes are inherited in the
code; their register entries belong to the template's history and are not carried
here. This register restarts its numbering for `yucer`.

### TD-001 - 域业务规则尚无实现，仅有文档口径

批次 1 交付了产品域的**结构**：数据模型、能力矩阵、角色权限目录、业务规则文档。
但 `docs/20-specs/30-business-rules.md` 里的口径目前**只存在于文档和 DB 约束中**，
没有对应的应用层实现与单元测试。

具体缺口：

- **阶段机**：阶段流转必须写 `opportunity_stage_event`、进入终态必须置 `closed_at`
  并产生复盘——目前由文档约定，无代码强制。DB 层只挡住了空事件
  （`chk_opportunity_stage_event_move`）。
- **归因计算**：三级优先级取值规则无实现。归因键的不可变性已由列级写锁强制，但
  「创建时算什么值」还没有权威实现。
- **预测汇总与达成度**：`forecast_snapshot` 的生成逻辑无实现。
- **健康度派生**：`account.health_score` 的输入与算法无实现。

**风险**：在实现落地前，任何直接写库的路径都可能绕过这些口径。缓解措施是列级写锁
已经封死了最危险的一类（篡改证据与归因），但阶段机这类**流程性**规则数据库挡不住。

**偿还条件**：批次 2b —— 把这些规则实现为 `domains/<d>/lib/` 下的纯函数并配单测，
所有域写路径必须经过它们。见 `docs/70-workplan/00-index.md`。

**已关闭 2026-08-15**（PR #6）。四条缺口逐条落地为纯函数并配单测：

| 缺口 | 实现 |
|------|------|
| 阶段机 | `domains/pipeline/lib/stage.ts` —— 补丁与日志由 `planStageChange()` 一起产出，服务层在同一事务里写 |
| 归因计算 | `domains/pipeline/lib/attribution.ts` —— 三级优先级，创建时算一次 |
| 预测汇总与达成度 | `domains/pipeline/lib/forecast.ts` |
| 健康度派生 | `domains/account/lib/health.ts` —— 附带各因子贡献值，可解释 |

原风险陈述是「任何直接写库的路径都可能绕过这些口径」。现在 D6/D8 的写路径经
`domains/*/service.ts` 强制走规则；D1/D2/D3/D4/D7 **尚无任何写路径**，因此无可绕过。
这五个域的服务与持久化属于**未建功能**，跟踪在 `docs/70-workplan/00-index.md` 批次 2c，
不再计为技术债——未实现的功能不是债。

### TD-005 - 登录页的环境背景无 DS 元素可用，本地实现为权宜

**缺失的元素**：设计系统没有「环境背景」这类元素——铺满视口、承载产品气质、不携带
任何信息的装饰层。同时 `@vxture/design-system/styles/auth.css` **已退役**，其文件头
写明「原 8 个 auth-* 模块整体引用遗留 token，随其一并退役；认证页样式在 accounts
收敛时以工具类重建」。也就是说认证形态的样式当前处于收敛中间态，没有可组合的成品。

**2026-11-09 Ruyin 家族登录首页**：按 owner 明确布局规范，登录入口改用
`components/login-home.tsx`。2026-11-09 统一所有非业务门屏：
`public-page-frame.tsx` / `public-page.module.css` / `public-header-tools.tsx`
承载唯一 Header、Footer、背景和底部介绍区，登录与恢复登录直接组合此框架，
已退出、未订阅、未分配角色通过 `gate-frame.tsx` 组合；认证和权限分支不变。
内容区复核：统一 408px 卡片、24px 标题和 48px 操作按钮；门屏内容分组
间距 40px、双按钮间距 12px。身份卡片复用 `gate-identity.tsx`，小屏纵向排列。
恢复登录状态保留 48px 操作区高度并显示 DS spinner，避免切换时卡片跳动。轴测背景及路径动效已按 owner 反馈移除；登录入口与其他门屏
共用 `gate-ambience.tsx` 的原有顶部浅蓝渐变和底部柔和曲线，
408px / 12% card / 3px blur 的组合和响应式布局由本次规范明确授权。
所有颜色继续取 DS 语义 token；按钮、图标与主题/语言/全屏控件仍直接使用 DS。
此局部 composition 在 DS 提供同等 Ruyin 家族公共登录模板后收回。
2026-11-09 对照实页复核：Footer 改用 12% card 底色，使全页背景在页脚继续可见；
已撤回桌面卡片上移 8px 的补偿；根因是底部介绍区缺少 16px 顶部留白，
中英文行间距应为 10px。恢复主内容上下对称 40px，介绍区按自然内容高度布局，
移动端区块间距为 24px。访客工具直接组合 DS `ShellThemeToggle`、
`ShellLocaleSwitcher` 和 Button；主题图标表示目标主题，全屏采用同款 Phosphor
Regular `ArrowsOutSimple` / `ArrowsInSimple`，行为仍由 DS fullscreen provider 管理。

**权宜位置**：`portals/app/app/(app)/components/gate-ambience.tsx` 的 `GateAmbience()`。
（2026-09-15 从 `sign-in.tsx` 迁入：三张门禁页——引导页、未订阅、已退出——共用同一个
框架，权宜实现因此只有一份，而不是跟着页面复制三份。）

**为什么不算违规的自建组件**：它不复刻、不覆写、不 fork 任何 DS 元素，颜色全部取自
DS token（`text-primary` / `var(--background)`），本地不定义任何色值。设计稿里的
`#2563eb` 与 `#cbdff5` **没有被搬进来**——若照抄，这个产品就把一套调色板钉死在自己
仓里，既不跟随品牌也不跟随主题。

**已知缺口**：设计稿中线条有 18s 漂移动效，本实现是**静态**的。Tailwind 的
`animate-[drift_...]` 需要一条本仓自定义的 `@keyframes`，那是在产品仓里发明动效设计值；
DS 目前只提供 `vx-boot-splash-in` 一条 keyframe，且无任何 `--animate-*` token。
因此动效一并挂在本条债上，而不是偷偷落地。

**为什么不用 `UnifiedAuthPage`**：那是**平台**认证页——桌面端强制渲染营销视觉栏
（`AuthVisualPanel` 在 visual 缺省时填 DS 默认文案），且其存在意义是承载密码 / 手机号 /
社交登录面板。本产品不实现任何一种登录方式，认证是平台的职责，本页全部内容只是一个
按钮。套用该模板等于承诺一个并不存在的登录表单。

**恢复条件**：DS 提供环境背景元素（或 accounts 收敛后重建的认证页样式）时，删除
`Ambience()` 改为消费 DS 元素，并在同一次改动中恢复漂移动效。

### TD-006 - DS 无计数徽标元素，助手入口的待办数用 destructive Badge 顶替

**缺失的元素**：设计系统没有「计数徽标」——挂在图标按钮角上、只承载一个数字、
用高对比实底把"有事等你"从一屏信息里拔出来的那种小气泡。DS 有 `Badge` 与
`StatusBadge`，但两者都是**行内状态标签**，为成簇并排而设计。

**权宜位置**：`portals/app/app/(app)/components/agent-dock-button.tsx`，
右翼收起时 header 上助手图标的角标。

**owner 要求的是实底红**。DS 明确拒绝提供，而且理由写在 `badgeVariants` 的注释里：
destructive 档取 `bg-destructive-muted`（淡底）而非实心红，因为「徽章常成片出现，
满屏实心红会把整页的视觉重心压到异常状态上」。那条判断对**行内状态标签**是对的；
对**角标计数**不成立——角标一屏只有一两个，它存在的全部意义就是打断视线。
两种用途共用一个元素，所以这个分歧现在没有出口。

**为什么不本地覆写**：把 `bg-destructive` 写在调用点上，就是在产品仓里就地重定义
DS 元素的表面色，正是 CLAUDE.md 刚性区禁止的那种偏离。角标的尺寸同理：
`Badge` 定高 `h-control-2xs` + `px-sm`，单个数字渲染成 30x20，比它挂着的 32px
按钮还宽——但那个定高在 DS 里也是有理由的（成簇时要对齐），不该由消费方改掉。

**2026-09-07 更新：垫片已经建了。** owner 第二次提出同一件事（「提示数字现在太大，
颜色没有警示效果」），那就是裁定，不是再讨论一次的信号。上面那段「为什么不本地覆写」
的理由**依然成立且被遵守**——所以垫片不是给 `Badge` 加 className，而是
`(app)/components/count-badge.tsx` 里一个**自己的 span**：它不包 `Badge`、不改任何
DS 元件的表面，颜色全部取自 DS 令牌（`--destructive` / `--destructive-foreground` /
`--card`）。这与 TD-023 的步骤条走的是同一条路子。

实测（2026-09-07）：一位数 16x16 圆形、两位数 19x16 胶囊（原先单个数字 30x20），
实底红 `oklch(0.577 0.245 27.325)` + 白字，10px/600，外加 2px `ring-card` 白圈把
红色与底下的图标隔开。

**溢出规则改了：最多两位，超过显示 `99`，不是 `99+`**（owner 2026-09-07）。徽章高
16px，第三个字形要吃掉三分之一宽度去承载一个没人会因此改变动作的区别；过了九十九，
信息已经是「一次坐下清不完」，确切数字在按钮点开的面板里。`HEADER_TEXT.countOverflow`
（那个 `"99+"`）随之从两个词典里删除。规则有测试守着
（`count-badge.test.ts`），因为线上夹具只有 3 和 9——两位以上的每条路径光看页面都
走不到，这条裁定会无声地坏掉。已按「让守卫失败一次」验过：把上限改回 `99+`，测试
红；改回来，绿。

**恢复条件**：向 DS 提出计数徽标元素（实底、圆形或胶囊、随图标按钮尺寸档走、溢出
规则可配）。DS 提供后，删掉 `count-badge.tsx` 与它的测试，改为消费该元素。

### TD-007 - DS 无正文行宽（measure）token，八处手写 `62ch`

**缺失的元素**：设计系统没有「行宽」token —— 一行正文最多允许多宽。DS 的
`--container-content-narrow-lg`(64rem) / `--container-base-xl`(80rem) 是**版面宽度**，
量的是栏能有多宽；行宽量的是**一行字读起来会不会串行**，两者语义不同，
数值也差一个量级（62ch 约 31rem，narrow-lg 是 64rem）。拿版面宽度当行宽用，
判断正文会拉到 1024px 一行，正是这个 token 要防的事。

**权宜位置**：8 处 `max-w-[62ch]`，分布在
`judgement-workspace.tsx`(3) / `position-brief.tsx`(4) / `signal-queue.tsx`(1)。

**为什么值得要一个 token**：行宽是**排版常量**，不是每个页面各自的选择。现在
8 处都写着 62ch，靠的是抄；下一个人写 68 或 72 不会有任何东西拦他，而串行的
那一屏没人会归因到这里。它和字号档一样属于 T1 排版层 —— DS 已经管了字号、
行高、字距，唯独漏了行宽，而行宽是这四项里唯一与「读得下去」直接相关的。

**为什么不在本仓自造 token**：CLAUDE.md 刚性区规定排版取值属于 DS。产品仓自造
`--yucer-measure` 会让五个门户各有一份行宽，正是 DS 存在的理由所要消除的分叉。

**当前表现**：功能正确，8 处数值一致，但没有任何机制保证第 9 处也是 62ch。

**恢复条件**：向 DS 提出 measure token（建议 `--container-measure` 或
`--spacing-measure`，取值随字号档走）。DS 提供后，8 处替换为该 token 类名。

**2026-08-25 补记 - Tailwind 自带的 `max-w-{档}` 在本应用里是死的。**
DS 把容器刻度发布为 `--vx-container-*`，**没有**同时别名 Tailwind 的
`--container-*`。于是 `max-w-2xl` 生成 `max-width: var(--container-2xl)`，
而该变量为空 —— 实测宽度塌到 40px，八个汉字折成三行。
**正确写法是直接点名 DS token**：`max-w-(--vx-container-2xl)`（实测 672px）。
信号行的项目概要已按此写。这七处 `62ch` 也可以据此收编 ——
`--vx-container-*` 是 rem 刻度不是 ch 刻度，不等于正文行宽 token，
所以本条债不因此关闭，但修的时候不该再写方括号任意值。

### TD-008 - DS 无任何数据可视化元素，战况板图表本地实现

**2026-11-13 关闭：** 全平台页面入口复核确认 `board-chart.tsx` 无任何导入或调用，
旧战况板已由现有业务展示替代，本轮删除该组件。以下保留历史记录；关闭原因是
本地权宜实现退役，不表示 DS 已实现当年的全部要求。


**缺失的元素**：设计系统**一件图表都没有**。`MetricCard` / `MetricGrid` /
`PanelItem` / `FactList` / `LabeledValue` 全部是文字读数；`Progress` 只画一个比例，
且只有一条轨。占比条、条形列表、迷你趋势线一件都没有，无从组合。

**权宜位置**：`portals/app/app/(app)/components/board-chart.tsx`
（`ShareBar` 占比条 / `BarList` 条形列表），由左翼六张卡消费。
**同一条债还覆盖两处更早的手写图表**（随 PR #56 进入，此前未登记）：
`forecast-trajectory.tsx` 的预测柱状图、`judgement-workspace.tsx` 的覆盖率迷你柱。

**为什么不算违规的自建组件**：
· 颜色全部是 DS 语义槽（`primary` / `destructive` / `warning` / `success` / `muted`），
  不定义任何色值，不引入任何调色板条目；
· 间距、圆角、字号全部走 DS token；
· **唯一的计算值是百分比宽度，而那就是数据本身** —— 没有类名能表达连续值，
  硬造一套宽度档反而是在发明尺度。

**分类色是这条债的核心**：无语气的分段（"停滞风险 / 决策链测绘 / 信号分拣" ——
是种类不是好坏）需要彼此可辨。本地实现用**单色阶**（`bg-primary` →
`/70` → `/45` → `/25`）而**不是四个色相**：挑四个可辨的色相就是在设计分类色阶，
而颜色归 DS。单色阶同时也是更诚实的读法 —— 四个颜色会暗示四种含义，
而数据里没有。**修之前所有无语气分段都渲染成同一个 `bg-primary`，
三段的条看起来是一整块，图表的全部内容（怎么分的）不可见。**

**图形选择不在组件里**：`BoardSection.chart` 由 `board.ts` 声明
（`"share"` = 这些数分割同一个总体；`"bars"` = 各自独立、同一单位）。
把互不相关的数画成一条占比条，是在断言一个并不存在的关系，
而组件没有办法知道 —— 这个判断属于取数那一层。

**恢复条件**：向 DS 提出数据可视化族（至少：占比条、条形列表、迷你趋势线，
外加一套分类色阶）。DS 提供后删除本地实现，三处消费点改为消费 DS 元素。

**2026-09-26 DS 14 复核**：DS 已有 `BarChart`，但它是**单序列**（`BarChartDatum`
只有 `key/label/value`），本仓已在 `forecast-analysis` / `collection-overview` /
`delivery-analysis` 三处时间序列上消费它。本条的三处垫片仍不可替换：
`forecast-trajectory` 是四序列同基线分组柱（commit / best case / pipeline / closed
不嵌套，不能堆叠），`board-chart` 的占比条与条形列表是横向件，DS 均无。缺失元素
收窄为：多序列分组柱、占比条、横向条形列表、分类色阶。

### TD-009 - DS 无环形进度元素，信号评分环本地实现

**缺失的元素**：环形／圆形进度。核对 `@vxture/design-ui@3.0.0` 的完整导出表，
进度一族只有 `Progress` 一件，且是线性的 shadcn 条（`bg-accent` 轨道 +
translateX 填充）。donut / circular / radial / ring 一件都没有，
`@vxture/design-system` 同样没有。无从组合。

**权宜位置**：`portals/app/app/(app)/components/score-ring.tsx`，
由 `signal-queue.tsx` 的行首消费; 2026-09-20 起客户详情页 header 的健康评估
维度也在用（`account/[id]/page.tsx`）—— 一度在 `dimension-stat.tsx` 里另建
了一个几乎一样的 `RingGauge` 外加一条重复的 TD 记录，核对现有 TD 列表时
发现同一个缺口已经报过，删掉了那份重复，改为给本组件加一个可选的 `size`
prop（46px，配合 mockup 的 header 徽标尺寸），默认仍是 32px，不影响
`signal-queue.tsx` 这个原调用方。

**为什么不算违规的自建组件**：它**不替换任何 DS 元素** ——
不覆写任何 DS 类名，不遮蔽任何 DS 导出。颜色全部经 `currentColor`
取 DS 语义槽（`success` / `info` / `warning` / `destructive` / `muted-foreground`），
不定义任何色值。尺寸对齐 `PanelItem` 的前导轨 `w-control-md`（32px）。

**为什么需要环而不是数字**：裸数字要求读者在脑子里持有量表 —— 62 算高还是低？
环把量表画出来，所以结论在读到数字之前就已经可读，这正是分拣队列要的。

**顺带修掉的一个真错**：旧代码手工映射色调并判断
`confidenceTone(...) === "danger"`，而 `confidenceTone` **从不返回 danger**，
于是 info 档穿透到 success 的绿色 —— 65 分和 85 分画成同一个绿。
现在色弧与"推荐程度"徽标同出 `confidenceTone`，两者不可能不一致。

**已知限制**：环心数字固定 `text-label-sm`，不随 `size` 放大 —— 46px 那档字
看着偏小，但两位数字撑满一个更大字号需要量出新的行高，还没做；`size` 只
把环本身放大到调用方要的尺寸。

**恢复条件**：DS 提供环形进度（带语义色档与环心插槽）。提供后**删除**本文件，
而不是改造它。

### TD-010 - 规则层的英文理由串直接当界面文案外泄

**症状**：`/delivery` 的「已下调」提示框整条内容是
`1 overdue instalment(s): a project with unpaid instalments cannot be green`
—— 一句英文散文，出现在一个全中文的产品里，而且是提示框的**全部**内容。

**根因是 TD-002 的镜像。** TD-002 说的是中文漏进了要求 ASCII 的 source；这一条说
的是**英文从 source 漏进了界面**。`domains/delivery/lib/revenue.ts:178` 的
`deriveProjectHealth` 直接把理由拼成一句英文散文放进 `overriddenBecause`，而它所在
的文件必须 ASCII-only，所以那句话**永远不可能**是产品文案。

**当前处置（权宜）**：提示框改为「中文规则句 + 机器判定依据」两行，把那句英文降级为
**证据**而不是文案。降级是诚实的 —— 它本来就是规则层的自述，不是写给用户看的话。

**正确的修法**：规则返回**结构化理由**（`{ code: "overdue_instalment", count: 1 }`）
而不是散文，由界面层渲染。牵动 `revenue.ts` / `service.ts` 与两处断言
`/cannot be green/` 的测试（`revenue.test.ts:157`、`service.test.ts:84`），属于
域服务层改动，不在页面重构范围内。

**同类风险**：`deriveProjectHealth` 里还有第二句
`${missed} missed milestone(s)`，同一路径同一问题。改结构化理由时一并处理。

**恢复条件**：规则层改为结构化理由，界面层删除本条的权宜渲染。

---

### 2026-08-29：修完了，但先量出来的数字比记录的大一个量级

**记录说「复发两次」。实际是 21 处，跨 18 个文件。** 没有人数过。

写守卫先于修代码，让它对着现存缺陷失败一次：

```
✖ no rule-layer sentence is rendered as product copy
  account/[id]/page.tsx  account/page.tsx  admin/adoption/page.tsx
  admin/members/page.tsx  campaign/page.tsx  catalog/page.tsx
  components/pipeline-board.tsx  copilot/page.tsx  delivery/actions.ts
  delivery/page.tsx  page.tsx  pipeline/[id]/page.tsx
  pipeline/forecast-action.ts  pipeline/page.tsx  planning/actions.ts
  planning/page.tsx  signal/page.tsx  strategy/page.tsx
```

**每一个页面的加载失败路径都在泄漏。** 被拒的读取渲染出来的是
`missing permission strategy.read`——英文，而且把内部权限码摆给了终端用户。
而正确的句子（`你没有执行这个操作的权限`）在 `GATE_ERROR` 里一直躺着，页面只是没用它。

#### 修法与其中一个必须先解决的连带问题

三部分：`LOAD_ERROR` 字典 + `loadFailureText()`（15 个页面）；三个服务端动作改回
返回 `code`；`deriveProjectHealth` 改为结构化理由 `{ code, count }`，句子进
`healthOverrideText()`。

**连带问题**：那三个服务端动作的消费方（`set-target` / `submit-forecast` /
`delivery-table` 的行操作 toast）**根本没有字典**，直接渲染 `r.error`。改之前显示英文
散文，改之后就会显示裸码——**只是把一种错换成另一种**。所以同时补了
`TARGET_ERROR` / `FORECAST_ERROR` / `PROJECT_ERROR` 三本字典，覆盖这三个域会发出的
全部 code。

**实测**：`/delivery` 的「已下调」提示框，判定依据一行从
`1 overdue instalment(s): a project with unpaid instalments cannot be green`
变成 `1 期逾期未回款——有欠款的项目不能是健康`。

**反证**：把 `signal/page.tsx` 一处改回泄漏写法，守卫立刻点名该文件；改回即绿。

#### 仍然开着的那一半

**97 个违规 code 里，29 个在任何字典里都没有句子。** 这是「code 过界、句子留在字典」
这个约定成立的前提，而它目前只成立了一部分——`useSaveAction` 的兜底是
`errors[code] ?? code`，所以一个没登记的 code 会以裸码形式出现在界面上。

**但不是这 29 个都是缺陷。** 其中 `column_not_writable` / `append_only_table` /
`unknown_table` / `attribution_immutable` / `evidence_immutable` /
`proposal_immutable` / `tenant_required` 是适配层的内部不变量，它们**抛异常而不是
返回给界面**，本来就不需要产品文案。剩下的需要逐条判「这条会不会走到用户面前」。

**下一步不是补 29 句话，是先把这个判据变成机器能问的问题**——否则补完还是不知道
补全了没有。守卫要能区分「能到达界面的 code」和「适配层自证」，那需要一条从服务端
动作出发的可达性分析，不是一个正则。

---

### 2026-08-29（二）：可达性守卫上线，本条收敛

`reachable-codes.test.ts` 把「这条 code 会不会走到用户面前」变成了机器回答的问题。
它静态走真实的链：**绑定点**（`on*={action}`，跟着 prop 转发链 page → Table →
Control）→ **该链上渲染错误的字典**；**action 函数切片** → 调用的服务动词 →
`violation("...")` code（沿同域调用下探数层）。然后断言两件事：

1. 每个绑定点的转发链上必须有字典在渲染错误（自带完整映射的组件豁免，目前只有
   `copilot-chat`——它的 `explainError` 有保证兜底）。
2. 每个可达 code 在渲染它的字典里必须有句子。

近似方向是刻意保守的：函数切片从一个 `export function` 划到下一个 export，动词的
code 集可能混入邻居的。**过近似的代价是多译一句话；欠近似的代价是裸码上屏。**
只有一种可以接受。

#### 首跑抓到的东西，比预想的严重

**七个绑定点整条链上没有任何字典**，其中**四个把结果整个扔掉**：

| 组件 | 症状 |
|------|------|
| `lead-list` | `.then` 只读成功分支——转化失败，界面纹丝不动 |
| `signal-queue` | 回调类型是 `void \| Promise<unknown>`——**类型先把错误扔了**，代码想读也读不到 |
| `proposal-queue` | 结果被丢弃后照样清空选择、关掉确认框——被拒和成功不可区分 |
| `planning-table` | 三处 `void onUpdate(...)`——规则拒绝后菜单一关，行没变化读起来像「产品坏了」 |

另外三个（`pending-reviews` / `health-panel` / `lifecycle-control` 兜底）把裸 code
当句子显示。**无声失败比错句子更糟**：用户重试、怀疑自己点错、最后怪产品。

修法：四个吞失败的组件把回调类型收紧为 `Promise<{ok, error?}>` 并渲染拒绝句；
三本新字典（`SIGNAL_ACTION_ERROR` / `PROPOSAL_ERROR` / `REVIEW_ERROR`）；
`GATE_ERROR` 增通用兜底 `denied: "操作被拒绝"`，所有 spread 它的字典继承——
兜底不再退到裸 code。守卫随后又点名三句缺失（`unknown_forecast_category` /
`quantity_positive` / `currency_mismatch`），补齐。

#### 反证

- 删掉 `lead_converted` 那句 → 守卫点名 `SIGNAL_ACTION_ERROR lacks "lead_converted"`
- 把 `lead-list` 的字典拿掉（回到吞失败） → 守卫点名 `actOnLead in <lead-list>`

#### 验证的边界，如实记

这四条拒绝路径**无法从正常交互自然触发**——行菜单的第一层防守（disabled + hint）
把 terminal 状态挡在点击之前，这是比错误提示更早的一层，也说明这些拒绝只在并发或
权限竞态下出现。两次端到端尝试都被第一层防守拦下（这个拦下本身是产品行为正确的
证据）。修复的正确性由组件模式一致性（与 `set-target` / `record-follow-up` 同型）、
单元反证与守卫覆盖背书，不由一次浏览器截图背书。

#### 顺带发现，未在本次处理

`saveSolution`（`catalog/actions.ts`）没有任何界面绑定——一个没人能走进的服务端
动作。`gated.test.ts` 管的是 action 声明有没有门，`wired.test.ts` 管的是域动词有没有
调用者，**「action 有没有绑定点」两个守卫都不管**。与 TD-016 同族。

**已处理（同日）**：与 offering 相反，判据全绿——solution 的读路径全通（页面读、
面板渲染、种子有两条、报价流程从它出发），规则、动词、action、字典的句子
（`items_required` / `quantity_positive` / `duplicate_product`）**全都早已写好**，
缺的只是表单。建 `SolutionForm`（编码/名称/说明 + 产品行编辑器）。守卫自动接管：
删掉 `items_required` 那句，`reachable-codes` 立刻点名
`CATALOG_ERROR lacks "items_required" (reachable via saveSolution)`——新绑定点
不需要任何登记就进了监控。实测新建 `SOL-PHARMA 医药零售合规方案` 落库进花名册。
顺带把同文件 Product/Price 两个表单的裸 code 兜底（`?? r.error ?? ""`）改为
`?? CATALOG_ERROR.denied`。

### TD-011 - `/account/[id]` 的 key 警告 —— 一次把根因推给上游的误判

**已关闭 2026-08-25。修复在本仓，两行。**

**症状**：`/account/[id]` 开发期报
`Each child in a list should have a unique "key" prop. Check the render method
of 'Section'. It was passed a child from AccountDetailPage.`
指认的「孩子」是页面里的 `<LinkContacts>` —— 一个作为 prop 传给 `DecisionChain`、
再由它放进 `Section` 的元素。

**警告本身指不出正确的位置。** 它报出两个组件：接住 children 的那个（`Section`）
和创建元素的那个（`AccountDetailPage`）。真正**把 children 拼成数组**的那一层
（`DecisionChain`）一个字都没被提到。本条最初据此把根因写成 DS 的
`Section` 用了 `jsx` 而非 `jsxs`，并断言「24 个组件文件全部命中」。**这是错的。**

**证伪（消费端做的对照组）**：

| 对照组 | 结果 |
|--------|------|
| 静态多孩子 → `Section` | 不报警 |
| 中间层拼数组 → `Section` | 报警 |
| 中间层拼数组 → 裸 `<div>` | **同样报警**，DS 不在链路里 |
| 中间层改用带 key 的 Fragment → `Section` | 不报警 |

第三组决定了结论：换掉 DS 组件，警告原样出现。所谓「一行修复」也不存在 ——
DS 源码写的是 `{children}`，`jsx` 与 `jsxs` 由编译器按调用点的字面孩子选择，
不是 DS 能改的一个字符。

**真实根因**：`DecisionChain` 的 `Section` 有六个孩子，其中五个写在本文件里，
第六个 `linkForm` 是页面创建后传进来的。缺 key 的是这一个，而 `DecisionChain`
是唯一有资格给它 key 的地方。

**修法**（`portals/app/app/(app)/components/decision-chain.tsx`，两处返回各一行）：

```tsx
{linkForm ? <Fragment key="link-form">{linkForm}</Fragment> : null}
```

**为什么不能压**：`Section` 里紧挨着的四个兄弟都是条件渲染。少一个，后面的就落进
更早的下标，React 按下标复用实例，state 会串到另一个兄弟身上。实测：改动前
A:0 / B:3，A 消失后 B:0 —— B 的状态被 A 的实例带走了。稳定 key 挡的是这个；
控制台安静只是副作用。`Children.toArray`、外包一层 `<div>`、以及本条原先写的
「24 个文件各包一层」的绕法，都是把这个缺陷藏起来。

**留下的规矩**（比这条债本身更值钱）：**说「根因在上游」之前，先造一个不含上游的
对照组。** 本条的原始版本从产物（编译后的 `jsx(...)` 调用）反推机制，没有做这一步，
于是把自己的缺陷写成了别人的。DS 侧已把同一条判据写进 `docs/070-audit-playbook.md`
§1.4，并在 PR #21 里让 key 警告直接判测试失败。

### TD-002 - 产品界面文案违反 source ASCII-only 规则

`CLAUDE.md`「Repository hygiene」要求 source 文件 ASCII-only。下列文件**违反这一条**，
它们包含中文文本：

| 文件 | 内容 | 加入时间 |
|------|------|----------|
| `portals/app/app/(app)/lib/messages.ts` | 全部界面文案 | 2026-08-15 |
| `portals/app/app/domains/shared/demo-fixtures.ts` | 演示数据的展示文本（客户名、商机名、剧本正文） | 2026-08-15 |
| `portals/app/app/domains/judgement/lib/judgement.ts` | 判断句、事实标签与触发条件的中文表述 | 2026-08-17 |

**为什么存在**：yucer 的主市场是中国企业销售组织（`brand.ts` 的
`defaultLocale: "zh-CN"`，全部产品规格以中文撰写）。界面文案不可能既是 ASCII 又是
这个产品该有的样子。演示数据同理：一份用拼音或英文假名填充的销售数据，无法向目标
用户演示这个产品，也无法被评审。

**2026-08-17 新增第三个文件。** `judgement.ts` 生成判断句本身（"华东零售集团在 negotiate
阶段停了 50 天"），这些句子由规则内插数值构成，不是可查表的静态文案，因此没有随
`messages.ts` 一起外提。它与前两个文件不同：**它含逻辑**，所以此前"两个文件都只含数据"
的收敛论证对它不成立。这一条是本仓自己引入的，不是模板遗留，登记于此以免它被当成
既有状态默认接受。

**已做的收敛**：非 ASCII 文本集中在这**三个**文件里，前两个只含数据、不含逻辑。
因此：

- `app/` 下含非 ASCII 的 source 文件**可穷举**，可用一行命令机器校验；
- 规则层、门控层、客户端、组件、视图映射、演示数据的**装配逻辑**全部保持 ASCII
  （`demo-seed.ts` 只引用 `demo-fixtures.ts` 的导出，自身不含中文）；
- 将来替换只是换一处 import，不需要重写组件或重写种子数据的结构。

**为什么没有就地"修掉"**：可以把文案改成 JSON + `\uXXXX` 转义，那样 100% ASCII 且
仍渲染中文——但那份文案将无法被人类阅读和维护。用一份不可维护的文案换一条规则的
字面满足，是更差的结果。

**偿还条件**（二选一，都不在本仓单方面决定）：

1. 平台仓修订标准，为面向终端用户的文案显式开一个口子，本仓随后镜像；
2. 引入正式 i18n 方案，文案移出 source 树（例如运行时加载的 locale 资源）。

`CLAUDE.md` 明确规定「标准的缺口先在平台仓修，不得在产品仓内自造标准」，所以这里
**只登记，不裁定**。在裁定之前，收敛状态维持不变：新增中文文本只能进入上表已列出的
文件，不得散落到第三处。

**2026-08-29 补记 —— 「可机器校验」原来从未被校验，一查就破。**

登记写着非 ASCII 只在三个文件、「可用一行命令机器校验」。**那行命令从未存在**，
真跑一遍：粗计 **30 个文件**含非 ASCII。与 TD-010 的「复发两次实为 21 处」同病：
没人重新量过的登记会悄悄脱离它描述的代码库。

精确量（只看**字符串字面量**、剥掉注释）后拆成三类：27 个文件是**英文注释引用中文**
（解释设计时引用产品文案或上游文档原文——给维护者读的文档，不是产品文案）；两处是
排版分隔符 `·`；**一处真散落**：`demo-seed.ts` 内联了两个细分市场名——恰好违反本登记
自己写的「demo-seed 只引用 fixtures、自身不含中文」。已归位进 `DEMO_SEGMENTS`。

守卫 `ascii-containment.test.ts` 把该守的那半句变成机器问题：**含 CJK 的字符串字面量
只许出现在四个点名文件里**（判断句文件 `judgement.ts` 在列）。注释不扫——那是文档；
排版符不算——那不是文本。债本身（这些文件该不该存在）仍是平台仓的裁定，守卫只保证
收敛不再无声腐烂。反证两条：种子里塞回内联名、组件里塞一个中文字面量，都被带行号点名。

**2026-08-26 补记 —— 收敛更紧了一格，债本身没变。**

这一天把 16 个组件从「直接 import `messages.ts`」改成走字典
（`useMessages()` / `getMessages()`），并把 `lib/ds-labels.ts`（传给 DS 的那组
文案：`取消` / `更多操作` / `重置筛选` / `已选择 {count} {noun}`）整组并入
`messages.ts`，原文件删除。于是含中文的 source 文件从**四个回到三个**，上表不变。

顺带修掉的是一个此前看不见的缺陷：`ds-labels.ts` 和那 16 个组件用的都是
**模块级常量**。模块级常量在 import 时求值，等于把第一个加载的语言冻住发给之后
所有读者——所以在字典里补英文是不生效的，详情页无论如何都是中文。**接线是一半，
翻译是另一半**，此前只做了后一半。

覆盖率现在可机器校验，两条 grep：

```
grep -c "^export \(const\|function\) " messages.ts      # 分母 67
grep -c "^  [A-Za-z_]*: [{([]"          messages.en.ts    # 分子 65
```

差的两条是 `PREVIEW_FIXTURES` / `PREVIEW_TEXT`，属于 `/product-preview`——按构造钉
在 zh-CN 的夹具页，是演示数据不是产品文案，不计入。

**本条债不因此关闭**：两份字典仍在 source 树里，偿还条件（平台仓开口子，或文案移出
source 树）一条都没满足。变的只是收敛质量——中文的落点更少、更可数。


### TD-003 - 逾期承诺扫描的读后写竞态

`runCommitmentSweep` 先读「已在队列中待裁决」的提案做去重，再写新提案。中间没有事务、
没有锁，数据库也没有约束能兜底——`yucer_agent.agent_action` 上只有两条非唯一索引。

**表现**：两次并发扫描各自读到空的待裁决集合，双双建单。两条逾期承诺变成四条提案，
而**两份账目都报 `{overdue:2, proposed:2, alreadyQueued:0}`**，看起来都很干净。
这是这次自审里唯一一条「两边都不报错」的缺陷。

**修法**：一条部分唯一索引，写成增量：

```sql
CREATE UNIQUE INDEX uidx_agent_action_sweep_open
  ON yucer_agent.agent_action (workspace_id, action_type, (payload->>'commitmentId'))
  WHERE action_type = 'chase_overdue_commitment' AND status = 'proposed';
```

`WHERE status = 'proposed'` 这一半是关键：**全量唯一索引会让人工拒绝之后再也无法就
同一条承诺重新提案**，而那正是这个作业最该做的事——承诺还欠着，就该再问一次。
插入时把唯一冲突映射成 `alreadyQueued`。

**为什么当时先记不修**：定时器在平台侧且唯一，暴露面是运维手动重复触发，不是
系统自己制造的竞态。**不用应用层加锁顶替**——两个副本下那个锁是错的，会给出一种
已经解决了的错觉。

**2026-08-29 已还**，按上面写好的修法原样：增量 `0016_sweep_unique_index.sql`
落那条部分唯一索引；Prisma 端把 `P2002` 映射为静默跳过（输掉竞态不是故障——
对方的提案已经在队列里，那正是调用方要的结果）；内存实现同语义（含 NULL 键不
约束）；`sweep` 的台账把被地板吸收的写计入 `alreadyQueued`，而不是丢在两个计数
器之间。测试三条 + 数据库直连一条（两次同键插入第二次违反、拒绝后可重提、NULL
键两次都落）；反证：拿掉内存地板 → 「the floor must absorb the duplicate」红。


### TD-004 - 能力依赖不钉版本，也收不到弃用信号

`product_251` X-4：「消费方依赖的每个对象（能力、模型、工具）**MUST** 可钉版本并能
被告知弃用。」

本仓 `RunosClient.resolve()` 与 `SkillLoader.load()` 全部落在默认值 `"stable"` 上，
而 `stable` 是**浮动别名**。`types.ts` 声明了 `version_resolved`，没有任何调用点读它；
Runos 提供的 `deprecated` 生命周期字段本仓一处都没声明。

**后果**：运营者把 `stable` 改指到另一个版本时，本仓行为随之改变——**没有代码变更、
没有信号、没有测试变红**。表现是「同样的问题昨天好好的今天不对了」，且无从归因。

顺带记一条**平台侧的债，不是本仓的**：Atlas 的模型面**根本没有版本列**，只有
`model_code` / `is_active`。供应商在同一个 `model_code` 背后换模型行为是常态，而消费方
拿不到任何信号——没有版本可钉、没有弃用期、没有别名可切。本仓按 `endpointCode` 路由
买到的是运营者的间接层，**不是**变更通知。

**修法**（本仓这一半）：`resolve()` 钉解析后的 semver 并读回 `version_resolved`；
声明 `deprecated` 并在解析到已弃用能力时记录；`latest` 加警告——它可能**回拨**
（先注册 2.0.0 后补 1.0.1，Runos 侧语义未裁定）。

**2026-08-29 本仓一半已还，三件：**

1. **版本进审计**。`ToolInvocation` 增 `versionResolved`，invoke 返回的
   `meta.version_resolved` 此前被原地丢弃——「昨天好好的今天不对了」从此能查到
   两次调用各自跑的是哪个版本。
2. **turn 内钉住**。同一 turn 里对同一能力的第二次调用，显式携带第一次被服务的
   版本。`stable` 是浮动别名，运营者中途改指向，此前同一次对话的前后两问可以落在
   不同版本上且无从发现。**第一次调用刻意浮动**——钉的是一个 turn，不是产品；
   下一个 turn 重新浮动。网关不报版本时保持浮动而不是钉一个编造值。
3. **弃用告警**。`resolve()` 读已有的 `state` 字段，命中 deprecated 时告警。
   不编造上游 schema：生命周期就在 `state` 里，此前没人读。

反证两条：去掉钉住 → 「第二次调用必须携带第一次的版本」红；网关不报版本时硬钉
`stable` → 浮动测试红。

**仍开的另一半**：跨 turn / 跨会话的钉住是持久化配置设计（钉在哪、谁解钉）；
Atlas 模型面**根本没有版本列**是平台侧的债，本仓修不了。

### TD-012 - 两张 SCA 的网同时是破的，而它们本该互补

2026-08-27 合并 PR #62 后清点告警时发现。Dependabot 告警 #1
（`deepmerge-ts < 8.0.0`，high，GHSA-ggr8-5vv4-36mx，栈耗尽）于 2026-08-17T14:54Z
建立，而 `main` 一直停在 `3138c04` 带着 `deepmerge-ts@7.1.5`，**十天无人处置**。

它最后是被**顺手**修掉的：有人在做别的事时加了一条 pnpm override，随 PR #62 一起进
`main`（`7.1.5 -> 8.0.1`）。**没有任何机制促成这件事**——这才是要记的部分。

两个洞各自独立，合起来正好把两张网都撤了。

**洞一：npm 侧 Dependabot 从来没成功过。** 证据是运行
[32564752124](https://github.com/vxture/vx-agent-yucer/actions/runs/32564752124)：
每一个依赖都以 `private_source_authentication_failure {source: "npm.pkg.github.com"}`
失败（`pg` / `tsx` / `jose` / `ioredis` / `react` / `typescript` / `@prisma/*` 全部）。

版本探测那一步是**成功**的，`@vxture/*` 的 ignore 也按设计生效。失败发生在
`corepack pnpm update <pkg> --lockfile-only`：pnpm 要重解析整个工作区，其中包含
从 GitHub Packages 取的 `@vxture/*`，而 Dependabot 环境里没有那个 registry 的凭据——
`.github/dependabot.yml` 没有 `registries:` 块。**把 `@vxture/*` 从更新里 ignore 掉，
并不能让解析器不需要它**，这是这条 bug 唯一反直觉的地方。

旁证够硬：本仓迄今产生过的 Dependabot PR 共 9 条（#1-#5、#58-#61），
**全部是 `github-actions` 生态**。npm 那一半产出为零。

**洞二：`audit` 只在代码移动时跑。** `ci.yml` 的触发器是 `pull_request` 加
`push: main`，**没有 `schedule:`**。`3138c04` 上最后一次 ci 跑在 2026-08-17T13:16Z，
而该条公告 14:54Z 才落库——晚了 1 小时 38 分。osv-scanner 当时并没有漏报，它只是
**再也没有跑过**。一条针对**未变动**的 lockfile 新增的公告，在静止的主干上直到下一次
推送为止都是不可见的。

两张网的分工本来是清楚的：`audit` 是**硬门禁**，管「这次改动别引进新洞」；Dependabot
是**连续监视**，管「已经躺在那儿的洞有人盯」。第一张网按设计就不看静止的主干，第二张
网坏了，于是没有任何东西在看。

**为什么不在本仓修。** 两处修法都在模板层：`dependabot.yml` 与工作流触发器语义都是
从 `vxture-template` 原样继承的，而**任何消费 `@vxture/*` 的产品仓都有同一个洞**——
这不是 yucer 的产品决定。按 `CLAUDE.md`：标准缺口先在平台仓修，再镜像回来，不得在
产品仓自造标准。工作流触发器语义另外还明确落在刚性区里。

**修法**（平台仓，`vxture-template`）：

```yaml
# .github/dependabot.yml
registries:
  vxture-github-packages:
    type: npm-registry
    url: https://npm.pkg.github.com
    token: ${{secrets.DEPENDABOT_PACKAGES_TOKEN}}

updates:
  - package-ecosystem: npm
    directory: /
    registries:
      - vxture-github-packages
```

外加给 `audit` 一个定时触发（`ci.yml` 加 `schedule:`，或单独一条只跑 osv-scanner 的
定时工作流），让 SCA 门禁在静止主干上仍然复扫。

**这条有一个本仓改不动的前置**：`DEPENDABOT_PACKAGES_TOKEN` 需要一个带 `read:packages`
的 PAT，配成 org 或仓库级的 **Dependabot secret**（注意不是 Actions secret，两者是
分开的命名空间）。铸 token 是 owner 动作。

**关闭条件**：模板修好并镜像回本仓后，npm 生态产出第一条 Dependabot PR；且能演示
一次「静止主干上新公告触发 `audit` 变红」。在那之前，本仓的 SCA 姿态实际是
「只在有人推代码时检查」，不要按「连续监视」来读。

**补记（2026-08-28，收尾清理未合并 PR 时发现）**：这条公告其实**是**被报出来过的，
而且是四次。#58-#61 四条 Dependabot PR 全部开于 2026-08-22，四条的 `audit`
**全部红**，红的原因逐字就是这一条：

```
| https://osv.dev/GHSA-ggr8-5vv4-36mx | 8.2 | npm | deepmerge-ts | 7.1.5 | 8.0.0 | pnpm-lock.yaml |
```

所以准确的说法不是「没有任何东西在看」，是**看到了、喊了四遍、没人听见**——
因为信号出现的地方是「Dependabot PR 红了」,而那句话读起来像**那条 PR** 有问题，
不像**主干**有一个 high 公告。四条一起红本该是这个误读的解药，结果只是让它更容易
被当成 Dependabot 自己的老毛病而整批忽略。

**这给关闭条件加了一条**：定时 `audit` 的价值不只是「跑到」,是把结论放在**主干**
名下。一条挂在别人 PR 上的红叉，不是主干的健康报告。

**再补一记（2026-08-28，同一次清理）**：这个洞是**双向**的，上面只写了一半。

`main` 的 lockfile 现在只有 `deepmerge-ts@8.0.1`,漏洞版本一行不剩，osv-scanner 连
过七次。而 **Dependabot 告警 #1 仍然是 `open`**——并且：

```
created_at: 2026-08-17T14:54:15Z
updated_at: 2026-08-17T14:54:15Z     <- 同一秒，从未再动过
fixed_at:   null
```

修复落地之后主干推送了七次（#62 / #64 / #63 / #58-#61）,**它一次都没有被重新评估**。
原因和洞一是同一个：npm 侧解析不了这个 workspace，所以 Dependabot 既**看不见新漏洞
进来**，也**看不见旧漏洞离开**。

于是本仓唯一一条打开的高危告警，指的是一个**已经不存在的漏洞**。这比漏报更难处理：
漏报是「列表是空的」,而这个是「列表上有一条，是假的」——下一个人照着它去修，会发现
无处可修，然后学会不相信这张列表。**一张会撒两种谎的告警列表，比没有列表更贵**,
和 TD-011 记的是同一件事的另一面。

TD-012 原文说这条公告是「被顺手修掉的」。准确的说法是：**漏洞被顺手修掉了，告警没有。**

**不在此处手工 dismiss。** 手工关掉它就抹掉了这个洞现在唯一看得见的证据，而
`state: open` + `updated_at` 十一天没动，恰恰是模板修好之后用来验证「Dependabot
重新开始评估本仓」的那个观测点。**要 dismiss 是 owner 的动作，而且应该在模板修好
之后做，不是之前。**

**关闭条件因此再加一条**：模板修好后，告警 #1 应当由 Dependabot **自己**转成
`fixed`（`auto_dismissed_at` 或 `fixed_at` 非空）。它自己关掉这一条，才证明这只眼睛
真的睁开了；由人关掉只证明有人点了按钮。

---

### TD-012 的修复进度（2026-08-28）

按 `CLAUDE.md` 先在模板仓修：**vxtpl#59**,再镜像到本仓。两个洞的进度不同，
分开记，因为「PR 合了」不等于「洞堵上了」。

| 洞 | 状态 | 卡在哪里 |
|----|------|---------|
| 洞二：`audit` 看不见静止主干 | **已修**,不需要任何密钥 | 无 |
| 洞一：npm 侧 Dependabot 认证失败 | 配置已落，**未生效** | 等 owner 铸 token |

**洞二的修法是 `sca-watch.yml`**：每日 cron + 手动触发，对 `main` 当前状态跑
osv-scanner。两个决定值得写下来：

- **它开 issue,不只是把 job 跑红。** 本条 TD 补记的那件事就是证据：门**响过**,
  四条 PR 一起红，读起来却像「那几条 PR 坏了」。结论必须落在**追踪主干问题的地方**,
  否则它不是报告，是一行日志。
- **它在主干重新干净时把 issue 关掉。** 一个能拉警报却不能撤警报的看门狗，
  产出的是一张带假条目的清单，而带假条目的清单会教人不再读清单——本条 TD 上面
  记的告警 #1，正是这个形状。

**新守卫 `check-sca-consistency.mjs`**：把一次扫描拆成两份，买到了覆盖，也造出一种
新的错法——两份会漂移。它断言四件事：同一个 `OSV_SCANNER_VERSION`、同一个
`sha256`（版本不是制品，sha 才让钉版本有意义）、同一串参数（漏掉 `--config` 会让
watch 悄悄不再应用 ignore 基线）、以及 watch 里**不得有任何 job 名撞上五个必需检查
上下文**。五条失败路径逐条反证过，包括 watch 文件整个不存在那条。

**洞一还差一个 owner 动作**：`VXTURE_PACKAGES_READ_TOKEN`,只带 `read:packages` 的
**classic** PAT（GitHub Packages 的 npm registry 不收 fine-grained token）,配成
**Dependabot** 密钥——不是 Actions 密钥，两者互相看不见，这正是本仓已有的
`NODE_AUTH_TOKEN` 帮不上忙的原因。

配好之后**要验，不要假设**：在 Insights -> Dependency graph -> Dependabot 上对 npm
那一项点 "Check for updates",确认 job 日志里没有 `ERR_PNPM_FETCH_401`。
**「配了应该就好了」正是这个洞活到今天的原因**——它从来不报错，它只是不产出。

#### 洞二的修复是**验过**的，不是部署过的（2026-08-28）

这一整轮反复出现的教训是「一个从未失败过的守卫，说不出自己能不能失败」。
新看门狗自己也适用，所以它上线后立刻在一条一次性分支上被**故意触发**过一遍——
把 `pnpm-lock.yaml` 里的 `deepmerge-ts` 文本改回 7.1.5（osv-scanner 只读锁文件，
不安装，所以这就够了）。`main` 全程未受影响。

| 主干状态 | run | 结果 |
|---------|-----|------|
| 干净 | [33148562013](https://github.com/vxture/vx-agent-yucer/actions/runs/33148562013) | 成功，不开 issue |
| 带漏洞 | [33148627015](https://github.com/vxture/vx-agent-yucer/actions/runs/33148627015) | 失败，**开出 issue #67** |
| 恢复干净 | [33148664485](https://github.com/vxture/vx-agent-yucer/actions/runs/33148664485) | 成功，**自动关掉 #67** |

**第三行才是这次最要紧的证据。** 本条 TD 上面记的告警 #1，症结正是「能报不能撤」;
一个只验证了报警路径的看门狗，会长成同一个形状。三行都跑过，才叫这个循环是闭的。

一次性分支 `test/sca-watch-selftest` 已删除，#67 已关闭并在评论里写明它是自测。

### TD-013 - 计数指标装在货币类型里

**缺陷**：`TARGET_METRICS` 有四个值——`revenue` / `new_logo` / `pipeline` /
`margin`，而 `SalesTarget.targetAmount` 只有一个类型 `Money`，携带 `currency`。
`new_logo`（新客户数）是**计数**：十个新客户不是十块钱，也没有币种。

**表现**：`/planning` 的建立目标表单在指标选到「新客户数」时，仍然要求填一个金额，
并把它按货币格式化显示回去。数据库侧 `sales_target` 同样存 `targetAmount + currency`，
所以一条计数目标在库里永远带着一个无意义的币种。

**不是本次引入**：6a-2 把表单接上时发现的既有建模缺口，当时记在
`docs/70-workplan/00-index.md` 的 6a-2 记录里。按 `CLAUDE.md`，技术债登记在本文件，
所以补这一条；工作计划里那段是发现经过，这一条是登记。

**为什么现在不改**：`targetAmount` 是 `sales_target` 的列，改它的形态要走
`db-init` 增量 + Prisma lockstep + 列锁三处联动，而 `attainment()` 有八个调用方
读它。这属于一次有范围的建模修正，不是接线批次里顺手能带的改动。

**修法**（择一，需要一次裁定）：把 `targetAmount` 拆成
`targetValue: number + unit`（`money` | `count`），由指标决定单位；或者把计数指标
移出 `sales_target`，承认它是另一张表。前者保住「一个目标一行」，后者承认两种目标
本来就不是一回事。

**恢复条件**：上述任一裁定落地，且表单不再对计数指标显示币种。

**已关闭 2026-08-28**（ADR-020）。取第一条修法：一张表，单位由指标推导，不存列。

查证时发现登记的这一条只是症状。真正的缺陷是**`metric` 从来没进入达成率计算**：四个
指标共用同一个分子（快照的 `closedAmount`，是金额）。实测一条「新客 10」的目标渲染成

```
| 全工作区 | 新客户数 | ¥10 | ¥2,700,000 | 27,000,000% | 草稿 |
```

——目标带着货币符号（登记的那一条），分子是已成交营收（没登记的那一条），商被当成
百分比展示。四个指标里三个的数是没有意义的。

| 修的东西 | 怎么修 |
|---------|--------|
| 单位 | `TargetValue` 判别联合（money \| count），`unitOf(metric)` 是纯函数。把计数格式化成货币现在编译不过 |
| 币种 | `sales_target.currency` 改为可空，加 CHECK 把它和 metric 绑死（incr/0013）。错误状态不可表示，不只是不鼓励 |
| 收入分子 | `closedAmount`，不变 |
| 管道分子 | 改用 `pipelineAmount`。用成交额去量一个建管道的目标，等于按「已经不再是管道的部分」给它打分 |
| 新客分子 | 快照新增 `new_logo_count`：本期首次赢单的客户数。全工作区判「首次」，再归给那一单所在的作用域——否则同一客户在两个区各算一次新客 |
| 毛利分子 | **没有**。成本尚未进入模型，界面报「需补充成本」（owner 2026-08-28：指标留下，说清缺什么），不再编一个数 |

`new_logo_count` 可空且无默认值。旧快照的 0 是假话：「没人数过」和「数出来是 0」不是
一回事，跟「没提交快照」不等于「达成 0%」是同一条道理。

顺带修好两处同型：战况板配额卡与 `/planning` 首行都用内联 `.find()` 取「第一条已承诺
的工作区目标」，不看指标，然后按货币格式化。提为规则层的 `summaryTarget()`，配单测。
当前数据的行序恰好让收入排在前面，所以它是潜伏而非已发作——把收入目标关掉就不是了。

（当时留下的不一致——新客计数按周期算而金额总额不按——已由 TD-014 于同日消除。）

### TD-014 - 快照按周期标注，却从不按周期过滤

**缺陷**：`planSnapshot` 收下 `period` 并写进行里，但喂给 `rollUp` 的机会列表**不按
周期过滤**。于是一条 2026Q3 的快照，`closed_amount` 是工作区**有史以来**的全部赢单，
`pipeline_amount` 包含预计在任何未来季度成交的机会。

**为什么现在才发现**：demo 数据里恰好只有本季赢单，两个数因此相等。TD-013 要给新客
计数做分子时必须先有「周期覆盖哪段日期」，`periodRange()` 就是那时写的——写完才看清
同一份快照里其他几个数从来没用过它。

**不是本次引入，也不在本次修**：TD-013 的范围是单位与分子选择。按周期过滤金额总额会
改变**当前屏幕上已有的数字**（首页配额卡、`/planning` 达成度、预测轨迹五个点），那是
一次独立的、需要单独验证的修正，塞进一个建模 PR 里不可复核。

**当前的不一致是显式的**：新客计数按周期算（它自身正确的定义），金额总额不按。登记在
这里，让它是有日期的已知项而不是藏起来的矛盾。

**恢复条件**：`planSnapshot` 按 `periodRange(period)` 过滤——成交额按 `closed_at`，
前瞻三档按 `expected_close_at`——且预测轨迹与配额卡的新数字经过实测确认。

**已关闭 2026-08-28**（ADR-021）。范围比登记时查到的更大：不止快照，**每一处标着周期
的汇总都没按周期过滤**。

| 界面 | 原来 | 现在 |
|------|------|------|
| `forecast_snapshot` | 标着 2026Q3，内容是全部历史 | 按周期过滤；解析不出的周期标签直接拒绝写入 |
| `/pipeline` 四个数据块 | 页面有周期选择器，但只有预测轨迹跟着变 | 整页跟着走：数据块、表格、轨迹 |
| 战况板「本季承诺」 | 全书在办 | 本季 |
| 战况板资源仪表 | 池子是全书在办，除数是本季缺口 | 池子也按本季，标签改为「本季资源储备」 |

`inPeriod()` 是 `inScope()` 的姊妹：**赢单按 `closed_at` 归期**（那是事实），
**在办按 `expected_close_at` 归期**（那是预测，也正是预测的全部内容）。

**没有预计成交时间的在办商机不属于任何周期**，被排除并单独计数（`undated`），页面把它
说出来。默认进当前周期等于替人做了一个承诺；静默丢弃则让总额小于它背后的列表而屏幕上
没有任何解释。

**实测**（demo，2026Q3）：

```
承诺 ¥420万 | 乐观 ¥95万 | 管道 ¥48万 | 已成交 ¥270万 | 共 7 条（原 12 条）
本季资源储备 563 万 / 覆盖 20%（原 881 万 / 32%）
预测轨迹末点与四个数据块逐项一致
```

切到 2026Q4 页签：`承诺 ¥0 | 乐观 ¥208万 | 管道 ¥110万 | 已成交 ¥0 | 共 4 条`。
选择器从此真的会移动整页。

**动过一处 demo 数据，明说**：`opp_demo_11` 的预计成交从 +75 天改到 +40 天。所有日期
都是在没人读它们的时候定的，过滤上线后三条管道类商机全在 Q4，管道数据块与管道指标会
永远显示零、无从演示。只移了一条；另外两条留在 Q4 并被可见地排除——那正是这次改动
要展示的行为。

### TD-015 - 覆盖率这道门结构性地不可能工作

**表现**：每个 PR 的 SonarCloud 摘要都写着 `0.0% Coverage on New Code`。仓里有 1048 条
测试，实测覆盖率是**行 91.41% / 分支 87.40% / 函数 79.58%**。

**不是「少传了一个 lcov」**，而这正是这条值得写下来的原因——那个显然的修法是错的，会白
花一天。

`ci.yml` 与整个仓里**没有任何 sonar 配置**（无 `sonar-project.properties`、无扫描器
步骤），但 SonarCloud 已经产出 17 次分析。也就是说它跑的是 GitHub App 的
**自动分析（Automatic Analysis）**。该模式的官方文档对测试覆盖率一节只有一句：

> Code coverage information is not supported.

所以在切换分析模式之前，**加 lcov 一行都不会改变那个 0.0%**。

**恢复条件**（三步，前两步只有 owner 能做）：

| 步骤 | 谁 | 状态 |
|------|-----|------|
| 1. 在 SonarCloud 项目设置里**关闭 Automatic Analysis**（与 CI 分析互斥，不关会冲突） | owner，控制台 | 已完成 2026-08-28 |
| 2. 建 Actions secret `SONAR_TOKEN` | owner，凭据 | 已完成 2026-08-28 |
| 3. `sonar-project.properties` + `sonar` job，把 lcov 指过去 | 代码侧 | 本次完成 |

第 2 步只能由 owner 做，代码侧碰不到凭据。在它完成之前 `sonar` job 会失败——**但它
刻意不在必需检查里**，所以不阻塞合并：把一个**第三方服务**折进必需检查，等于让它
宕机时全仓无法合并。

> **这里原来把 `sonar` 和 `db-contract` 说成「同一个理由」，那个等价是错的**
> （已于 2026-09-01 更正）。`db-contract` 不是第三方服务——它是同一个 runner 里的
> 一个 Postgres service 容器，没有外部依赖、没有配额、没有别人的可用性。它当天已
> 加入必需检查，成为第六项。真正的区别不是「会不会挂」，而是**挂了算谁的**：
> SonarCloud 宕机与本仓的代码无关，`postgres:18` 起不来与本仓的 DDL 有关。

**第一次 CI 分析就证明了这条门的价值。** 切换后 SonarCloud 报出 `coverage = 90.1%`
（node 报 91.41，两者口径略有差别），0.0% 结束。而质量门当场失败：

```
Quality Gate failed
0.0% Coverage on New Code (required >= 80%)
```

它抓到的是**本次新加的 `scripts/ci/lcov-to-repo-root.mjs`，一行测试都没有**。

这不是门太严，而是它从「结构性无法触发」变成了「真的会响」——以前没有覆盖率数据，这个
条件根本不适用，所以它一直是绿的。**正确的回应是补测试，不是把 `scripts/` 从覆盖率里
排除掉**；后者会让这条门重新变成装饰。补完后该文件 85.15%，未覆盖的只剩
`import.meta.url` 那个入口块——进程内无法执行，而子进程执行不计入覆盖率（覆盖率按进程
算），所以 CLI 的决策被提成 `run(args, io)` 由测试直接调用。

**覆盖率表现在写进 GitHub 的 run summary。** 这个数一直存在，但只活在日志里，不翻开
作业滚到底就看不见。它**不是门**——不设阈值，选阈值是 owner 的决定，悄悄加一个等于加了
一条没人同意的规则。

**lcov 的路径必须重写，而且不能用固定前缀。** node 把 `SF:` 路径写成相对它自己的 cwd
（`portals/app`），扫描器则相对仓根解析。显然的一行 `sed 's#^SF:app/#SF:portals/app/app/#'`
对 111 条里的 109 条成立，对**跑出工作区的那两条**是错的：

```
../packages/shared/src/brand.ts
../../scripts/guardrails/check-data-architecture.mjs
```

加前缀之后它们解析不到任何文件，而**扫描器对匹配不上的 lcov 条目不报错，只是当它不
存在**——于是覆盖率被悄悄漏掉，回到 TD-015 的起点，只是换了条路。所以走
`scripts/ci/lcov-to-repo-root.mjs`：真正做路径解析，并且**任何一条改写后的路径不存在就
非零退出**。反证过：喂一个错的基准目录，111 条全部报缺失，退出码 1。

顺带修掉一个新引入的坑：这一步用 `tee` 接管道，所以加了 `set -o pipefail`。没有它，
管道的退出码是 `tee` 的，**一个红的测试套件会报绿**——这是这条必需检查唯一可能说谎的
方式。

（另注：`sed` 的前缀剥离用 `[^ ]* ` 而不是定宽 `....`。node 的行首标记是多字节字符，
`.` 在 C locale 下按字节、在 UTF-8 locale 下按字符，定宽在一种 runner 上对、在另一种
上会吃掉表格两列。）

### TD-016 - 声明了门，背后没有动词

**怎么发现的**：建销售区域时看到 `planning.territory.upsert` 在 action 目录里躺了一整个
批次——带着 `planning.territory`，**19 个冻结功能键之一，PRO 档起售**——而没有服务动词、
没有端口方法、没有界面。一个付费工作区买到了「销售区域」，却只能读它无法创建的行；又
因为 territory 作用域的目标需要 `territory_id`，它连区域目标也设不了。

数据库、授权、列锁、门全都就位，**只有中间那段是空的**。与 ADR-019 的底价同一形状（一个
闭不上的环），只是缺口更靠前一层。

**普查结果**：68 个 action 里，**14 个从未在任何地方被 `can()` 求值**。

| 类别 | 数量 | 说明 |
|------|------|------|
| 外部阻塞 | 4 | `signal.feed.configure`（批次 5，等 arda 契约）、三个 copilot 的（等智能体面） |
| **本条债** | **10** | 门声明在动词之前，没人写那个动词 |

十条：`strategy.plan.create`、`strategy.segment.view` / `.upsert`、
`campaign.execution.upsert`、`account.contact.upsert`、`account.offering.view` /
`.upsert`、`pipeline.opportunity.create`、`delivery.milestone.upsert`、
`delivery.task.upsert`。

**同时确认了令人安心的另一半**：没有一条是反过来的形状——「有界面在写、却没有门」。这两
类看起来相似，严重性差一个量级，所以是分开查的。

**守卫已就位**（`app/authz/gated.test.ts`），四条断言：

1. 每个 action 要么真的在把门，要么在 `KNOWN_UNGATED` 里具名并写明什么能了结它；
2. 白名单里不能留已经接线的（否则名单会慢慢不再描述任何东西）；
3. 白名单里不能有目录里不存在的 action；
4. **每个写操作必须在服务端把门，不能只在界面上把**——一个页面决定要不要画按钮不是门。

第 4 条的第一版按目录判断（`app/domains/` 下才算），当场误报了
`admin.member.role.assign`：它的门在 `authz/admin.ts`，是服务端代码只是住在别处。改成
按 `.tsx`（界面）与 `.ts`（服务端）区分。**一个会误报的守卫比没有守卫更贵**，所以这次
是先反证再采信。

**恢复条件**：十条各自要么实现动词，要么被明确裁定为不做而从目录里删掉。每关掉一条，
`KNOWN_UNGATED` 少一行——守卫的第 2 条断言保证它不会忘。

**已还第一笔**：`planning.territory.upsert`（销售区域）已实现并接线，白名单里没有它。

**已还第二笔 2026-08-28**：`pipeline.opportunity.create`。在此之前**商机只能由线索转化
而来**——`createOpportunity` 的唯一调用方是转化接缝，销售在走廊里听来一单没有地方录。

模型早就裁定过这是允许的，而且写在两个都到不了的地方：`AttributionSource` 里有
`self_sourced`，`resolveAttribution({})` 有一支 basis 直接就是 `"no lead"`。两者都无法
产生，因为唯一的调用方总会传一个 lead。**规则层预备了这个场景，产品从没提供入口。**

归因在规则层结算而不是让调用方留空：`campaign_id` 没有 UPDATE 授权，创建时写下的就是
可追溯性联接永远会报的答案——让同一个函数回答自拓单和转化单，好过让它由一次遗漏决定。

**已还第三笔 2026-08-28**：`account.contact.upsert`。这是这类缺口里最尖锐的一个，因为
**邻居是好的**：`linkContacts` 早已实现并接了界面，所以成员可以在联系人之间连线，却没有
任何路径创建一个联系人。而首页头条「N 决策人未触达」正是从 `contact.decision_role` 算
出来的——**那个数字此前只能描述种子数据**。

身份取 id 不取业务码：一个客户里两个人可以同名，按名字匹配会把同事合并成一个人。编辑
的谓词同时带工作区**和客户**，否则一次编辑会把人悄悄搬到另一个客户名下——而 D4 的每条
判断规则都是透过所属客户去读商机的。

`influence` 可空且不默认为 0：「还没有人判断过」和「判断过，此人没有影响力」是两个事实，
与未设配额不等于达成 0% 是同一条道理。

**这一笔顺带还了 TD-015 留下的那个缺口的一部分。** 上次把覆盖率门划到「被测的那一层」时，
Prisma 适配器**故意留在比率里**，理由是「它是最大的未覆盖块，留着才看得见」。这次它挡住了
PR（新代码覆盖率 79.4%，差 0.6，全部来自 `account/prisma-store.ts` 的 37/57）。

**把它排除掉就是上次拒绝过的那种做法**，所以补了测试：给 `PrismaAccountStore` 加一个
**构造参数**（不是可变全局）注入客户端，生产侧构造时不传、行为不变。被测的不是 Prisma，
是这个文件在 Prisma 前后做的判断——列锁守卫、决定「这次编辑能碰哪一行」的谓词、空值与
实值的映射、以及几个短路（没有联系人就不问关系表，没有项目就不数逾期回款）。

**中间有一步是自找的，值得记下来**：让客户端可注入改动了**每一个方法**，于是整个适配器
都变成了「新代码」，覆盖率先从 79.4% 掉到 75.0% 才回升。那些行本来就没被测，重构只是让
门开始数它们。半个文件用一种机制、半个用另一种去迁就指标，比补完更糟，所以补完了：
`account/prisma-store.ts` 从零测试到 **81.45%**。

其余四个 Prisma 适配器仍然没有测试（46%–58%），注入点的形状现在是现成的。

**已还第四笔 2026-08-28**：`delivery.milestone.upsert`。端口有 `listMilestones` 没有写，
而 `projectView` 一直把里程碑取回来、**没有任何东西渲染它们**——和 6a-3b 之前的分期回款
同一形状。所以交付计划此前只能是 db-init 放进去的样子。

**它不是记账**：`deriveProjectHealth` 读里程碑状态，**一个「已错过」会推翻项目经理上报的
绿色**，而「已完成」的条数就是进度数字。这是产品里唯一会当面反驳一个人上报结论的地方，
而它的输入没人能写。

按 (项目, 序号) upsert——`sequence` 在项目内唯一且无 UPDATE 授权，是锚，与区域代码同型。
顺带把 `MilestoneStatus` 从手写联合类型改成从数组派生（`MILESTONE_STATUSES`），与
`REVENUE_STATUSES` / `STAGES` 一致：手写的数组和手写的联合是两份会漂移的清单。

新增一条 DDL 管不到的规则：**`done` 与 `completed_at` 必须双向一致**。健康规则只读
`status`，所以没有这条就会出现「标了完成、却答不出何时完成」的里程碑；「已错过」同样不
能带完成时间——那是它没有发生的陈述，而它正是推翻绿色的那个值。

### `delivery.task.upsert` —— 已裁定删除（ADR-022，2026-08-28）

查证时发现它和其余几条**不是同一形状**。`project_task` 有表、有列锁、有这个 action，
**其余什么都没有**：没有记录类型、没有端口方法、没有读、没有界面、连一行 demo 数据都没有。
不是「中间缺一段」，是**只有两头**。

建它等于设计一个新功能——任务是干什么的、谁指派、和里程碑什么关系——那是产品裁定，不是
还债。

**owner 裁定 2026-08-28：删。** 表、列锁、action 一起移除（ADR-022）。判据不是「它没用」，
是**这个产品从没说过要管任务**——yucer 是销售超级智能体，任务管理是交付工具的领地。留着
一张七个批次没人碰的表和一道门着空气的门，比承认不做它更贵。

顺带补上一个守卫的盲区：`check-data-architecture.mjs` 只找 `CREATE TABLE`，**不认识
`DROP`**——按 README 规矩「只在增量里删表」的人，第一次删除就会被报成 Prisma 漂移。已改为
按文件顺序读两者。

**已还第五笔 2026-08-28**：`strategy.plan.create`。端口有 list / get / update，`/strategy`
渲染列表并推进生命周期——**所以一个计划可以被批准、启动、结束、归档，唯独不能被创建**。

它上游于不止自己：`sales_target.plan_id` 与 `campaign.plan_id` 都指向计划，没有计划，目标和
战役就没有可挂之处。

**创建不是 upsert。** `plan_no` 虽然是工作区内唯一且不可变，本可以当 upsert 的键——但计划带
生命周期（草稿→批准→执行→结束）。重发一个已有编号会静默改写一个别人已据以批准的计划。
区域和产品没有这种状态，计划有，所以重号是**拒绝**而不是覆盖。

**新计划一律是草稿，状态不是入参。** 审批由 `transitionPlan` 负责，`approved_at` 只有那条
路径会写；让调用方从 `approved` 起步，等于绕过记录这次审批的那次转换。

**已还第六笔 2026-08-28**：`campaign.execution.upsert`。这一条与其余几条不同——**它不是没写完，
它锁着东西**。

`canCompleteCampaign` 在还有执行项未结清时拒绝完成战役，而产品里没有任何路径能把执行项推到
「已完成」或「已跳过」。**一场带任何未完成项的战役因此永远无法完成，对任何人、任何时候。**

动手前先在 demo 数据上量过：`camp_demo_1`（done/done/pending）被 `executions_outstanding` 拒绝，
`camp_demo_3`（done）完成成功。锁是真的，钥匙不存在。

读是免费的：`campaignReturn` 一直用 `campaign.execution.view` 把着门、也一直把这些行查出来，
只是汇总成「N/M 完成」后**把行丢掉了**。把它们带出来即可，不新增一次读——两次读会让两个答案漂移。

新规则：**已完成战役的执行项被冻结**。战役正是据「没有未结清项」才得以收尾的；事后重开一项会让
那次收尾追溯地变成假的，而 `canCompleteCampaign` 再也不会被问一次来发现它。与「已关闭商机的行项
是卖出了什么的记录」同一条。

顺带把 `ExecutionRecord.actionType` 从裸 `string` 改成从 `EXECUTION_ACTION_TYPES` 派生——DDL 有
CHECK 而类型没有，界面本可以提供一个 Postgres 会拒绝的值，只有写入时才发现。

**第二次删除 2026-08-29**：`account.offering.view` / `.upsert`。查下去发现这不是
「中间没写」，是**重复**——`yucer_core.offering` 与 `yucer_catalog.product` 是同一个
概念的两套实现，而且 ADR-014 是在一个错误前提上建的第二套（它断言 baseline 里没有
产品目录，baseline 里有，同一批文档里就写着）。`product` 是严格超集，`offering` 零外键、
零服务、零界面、零种子、零行。删之，见 ADR-023。

留着的代价不是不整洁：两张表都能给我们卖的东西定价，一旦有人往 `offering` 写价格，
它就与底价规则读的 `price_book_entry` 分叉——**底价错了就是错误的一批单子跳过签字**，
正是 ADR-019 要防的那件事从一扇没人记得开着的门进来。

顺带修了守卫豁免里的一句假话：`strategy.segment.view` 的理由写着「no segment table」，
而 `yucer_gtm.market_segment` 表、列锁、Prisma 模型齐全，缺的只有服务。

**已还第七笔，本条结清 2026-08-29**：`strategy.segment.view` / `.upsert`。

这一对不是重复，是真空缺，而且已经有两个活的引用者——`campaign.segment_id` 是真外键，
`account.segment_code` 按业务号指向它。动手前在运行时量过：

```
account segment anchors (n=7):
  MIDMARKET  x4     ENTERPRISE x3
campaign segmentId: CAMP-0001/2/3 全部 null
strategy 端口方法表：一个 segment 方法都没有
```

**七个客户的业务号指着一张问都问不出来的表。**

**代码是身份，所以它锁。** `campaign.segment_id` 有外键兜底，`account.segment_code`
只是个字符串、背后什么都没有——改名会静默打断后者，数据库不会抗议，也没有任何页面
会显示出缺口。列锁从另一侧说了同一件事：`segment_code` 没有 UPDATE 授权。界面上
编辑既有段时代码字段 `disabled`，三处一致。

新规则：**已收尾或已归档计划的市场切分被冻结**。计划正是据这份切分收的尾、战役也是
据它瞄的准，事后重切会让那些战役的依据追溯地变成另一回事，而不会有任何东西被再问
一次。与「已完成战役的执行项」同一条。

**实测**：`/strategy` 的细分市场表出现 `ENTERPRISE 在册客户 3` / `MIDMARKET 在册客户 4`
——正是那七个先前悬空的锚；新建 `SMB` 落库并显示 `在册客户 0`（没人在打的切分是一个
发现，不是该藏起来的行）。

**四条反证**：写门换读门 → viewer 那条与 `gated.test.ts` 同红；拿掉计划冻结 → 冻结那条红；
upsert 改用 id 而非代码 → 「同代码不得建出第二条」红；计划读取丢掉 workspace 作用域 →
跨租户那条红。

**`criteria` 字段刻意未做**：DDL 里它是 industry/size/region 过滤器，但今天没有任何东西
读它——客户的细分代码是人工指派的。做成自由 JSON 编辑框是假功能；它值得一次单独的
设计（那是客户自动归类的入口）。留空 `{}` 是诚实的。

至此 `KNOWN_UNGATED` 只剩 4 条外部阻塞项（signal feed 等 arda 合约、copilot 三条等 agent
plane），**没有一条是「声明了门却没人写动词」**。TD-016 结清。

## TD-017 - 四层密钥防护里有两层从未上电

**发现 2026-08-29。** 推送时 GitHub 提示默认分支上有一个 high 漏洞，查下去
漏洞本身是陈旧告警（见下），但顺手查仓库安全设置时 GitHub 自己回答：

```
GET /repos/vxture/vx-agent-yucer/secret-scanning/alerts
-> 404 "Secret scanning is disabled on this repository."
```

`CLAUDE.md` 的密钥卫生章节写的是这两项在公开仓上“免费且已完全启用”、这一层
在这里“反而更强”。**免费不等于开着。** 文档把一个从未查过的设置当事实写下，
比不写更坏——它让每个后来读到的人停止检查。

同一次排查里又掉出第二层死的，而且它有**三个各自独立、各自静默的失效点**：

| 失效点 | 表现 | 范围 |
|--------|------|------|
| `core.hooksPath` unset | 钩子根本不跑 | 每个 clone 各自 |
| `.husky/pre-commit` 模式 `100644` | git 明确忽略它（`hook was ignored because it's not set as executable`） | **整个仓库，所有 clone** |
| `gitleaks` 未安装 | 跑了，但“警告并通过” | 每台机器各自 |

三个全中。第二个最坏：模式位记在 git 里，所以**这一层对每一个 clone 都是死的**，
从模板实例化那天起。前两个不发一声，第三个只发一行警告——而那行警告在模式位
修好之前根本不会被打印，因为钩子压根没被执行。

“警告并通过”是故意设计（不能把新 clone 卡死），代价是一个从没装过它的人永远
静默通过。

四层里只有第 2 层（CI gitleaks，必需检查）和第 4 层（公开仓保留全部权利的姿态）
是真在的。

### 处置

- 层 1：2026-08-29 开启 `secret_scanning` 与 `secret_scanning_push_protection`。
  开启后全历史扫描结果为 **0 条告警**，与 gitleaks 一致——没有已泄露的凭据。
  `secret_scanning_validity_checks` 的 repo 级 PATCH 被接受但未生效，疑需先在组织级打开，仍关。
- 层 3：已 `git config core.hooksPath .husky`，并把 `.husky/pre-commit` 的模式
  从 `100644` 改成 `100755`（`git update-index --chmod=+x`，对所有 clone 生效）。
  反证：改模式前提交毫无输出，改后打印
  `WARN: gitleaks not installed; local secret scan skipped (CI gate still applies).`
  ——管路通了。2026-08-29 装上 `gitleaks 8.30.1`（brew）后**已实测拦截**：
  暂存一个 `ghp_` 形状的假 token 并正常提交，输出

  ```
  WRN leaks found: 1
  gitleaks found a suspected credential in staged content; commit blocked.
  ```

  HEAD 未移动，提交没有发生。**这是这个钩子有史以来第一次真的拦住东西**——
  它能拦靠的是模式位、`core.hooksPath`、二进制三件同时到位，缺任何一件都还是
  静默放行。层 3 **closed**。
- `CLAUDE.md` 已改成记录事实，并写下两个核验命令。

### 真正的缺陷不是两个开关

两个开关一分钟就能拨。缺陷是“这个守卫存在”从来只是写在文档里的一句话，
没有任何东西去问过它。与仓内已有的原则同形：**没失败过的守卫说明不了它能失败**，
而这两层更糙——它们根本没上电。层 3 已于 2026-08-29 反证成功（见上）。**层 1 仍未被反证。**
两次尝试都停在同一处：要单独测 push protection，必须先用 `--no-verify` 越过刚刚
修好的层 3，而"写一个凭据形状的字符串 + 关掉本地安全钩子"在外观上与绕过防护
无法区分，被安全策略拦下——这个判断是对的，不绕。gitleaks 自己提示的另一条路
（在 `.gitleaks.toml` 里加 allowlist）同样是为放行一个密钥而改动安全配置，形状
一样，也不走。

**因此层 1 的状态是"已启用、未证明"**，需要 owner 亲手做一次，或接受它未经反证。
留作未完成项。

#### 2026-08-31 复核与一次失败的反证

owner 指示由助手来验证。**复核（只读）**：`secret_scanning` 与
`secret_scanning_push_protection` 仍为 `enabled`，全历史告警 **0 条**，
`secret_scanning_non_provider_patterns` 与 `secret_scanning_validity_checks`
仍为 `disabled`。

**反证尝试失败，而且是探针选错，不是防护失效。** 在一次性分支上提交了一个
`ghp_` + 36 个 A 的形状串（`--no-verify` 越过本地钩子——被测的是远端控制，不是
本地钩子），推送**成功**。这不能推出「push protection 没在工作」：推送后
**告警数仍为 0**，说明扫描器根本没把那串当成 token。**GitHub 的 PAT 格式带
校验和**，全 A 必然校验失败，所以那是一个扫描器有理由忽略的字符串。
分支已即刻删除，远端只余 `main`，无残留告警。

**要真正反证，需要一个能通过服务商校验的串**——也就是伪造一个校验和合法的
凭据形状产物。那与「形状串」是两回事：一个能通过服务商校验的串，在扫描器眼里
就不再是"假的"。这条线是此前拒绝时划的，理由仍然成立，所以到此为止。

**层 1 的状态因此更新为：已启用、经 API 复核、未反证**，并且多了一条事实——
未被识别的字符串不会被拦，这是正确行为，但对已识别的字符串什么都说明不了。

**这次尝试本身也值得记**：PAT 带校验和是公开文档写着的事，助手本应在推送之前
就据此判断探针无效。先动手后推理，在一个安全测试里尤其不该发生。

### 同时查实的两件相关事

**deepmerge-ts 那条 high 告警是陈旧的，不是真洞。** 三路印证：`package.json` 有
override `deepmerge-ts@<8.0.0 => >=8.0.0`（落在 `bd961b5`，08-27）；`pnpm-lock.yaml`
解析到 `8.0.1`、pre-8 条目计数为 0；osv-scanner 的 `audit` 对同一份锁文件是绿的。
告警建于 08-17，`fixed_at: null`、`updated_at` 仍是 08-17——**修复到位两天，
Dependabot 从未重估。** 排除了一个可疑项：`.claude/worktrees/` 下陈旧工作树的锁文件
里确实躺着 `7.1.5`，但它未被跟踪且被忽略，GitHub 看不见。已于 2026-08-29 13:44 UTC 关闭（`dismissed` / `inaccurate`，附证据说明）。

顺带：`dependabot_security_updates` 之前也是 disabled，2026-08-29 开启
（`PUT /repos/<owner>/<repo>/automated-security-fixes`）。SCA 三机制表里"有没有
更新版本、并且给你一个 PR"那条臂到此才真正接上——它此前和层 1 是同一种病：
表里写着，实际关着。

**`sca-watch` 从未自主跑过。** 只有 08-28 三次手动 dispatch，零次 `schedule`。
cron 是 `17 6 * * *`（06:17 UTC），文件 08-28 06:35 UTC 落地，当天那班已过；
08-29 那班截至 12:09 UTC 未见。

**已结清 2026-08-30，而且上面那句「应跑未跑」是我判早了。**

```
2026-08-29T12:41  schedule  success   (11 秒，无告警 → 主干干净)
```

它跑了。**我 12:09 UTC 查的，它 12:41 UTC 落地——早查了 32 分钟就下了结论。**
教训不在机制，在核查方法：判「计划任务响没响」必须把 GitHub 的调度迟延算进去，
而这里的迟延是**小时级不是分钟级**。

**真正该记的是迟延本身：cron 写 06:17 UTC，实际 12:41 UTC，迟 6 小时 24 分。**
工作流注释说选非整点分钟是为了避开 GitHub 的 :00 高峰——从这次看，那没多大用。
对一个日频公告巡检这是可接受的（公告不是分钟级的，TD-012 的失败是十天不是六小时），
但**「每天 06:17」是虚的，真实语义是「每天，某个时候」**。谁按 cron 字面去对时间都会对错。

08-30 那班截至 08:23 UTC 仍未出现（已过 2 小时 6 分），与 08-29 的迟延量级一致，
不构成新的失效证据。

告警的抬起与撤销能力已于 08-28 用 issue #67 自测证明过（建了又关）。本项结清：
**这个机制活着，只是不准时。**


## 平台接通体检（2026-08-30）

owner 授权的全面检查：每个平台合同面，查「代码、配置、文档三方是否说同一件事」，
本地可测的拒绝路径全部实测。结论先行：**入站合同面全部健康；修了三处出站/观测缺陷。**

### 健康的面（查过，不只是没报错）

| 面 | 实测 |
|----|------|
| C3 webhook | `POST /provisioning/webhook`（平台注册的投递地址 `/api/webhooks/vxture` 是同一处理器的再导出，2026-09-14）无签名 → 401 `WEBHOOK_SIGNATURE_INVALID`；幂等（delivery id）、序列水位（`seq <= lastSeq` 忽略）、双密钥轮换（`_NEXT`）齐全有测试 |
| 内部作业 | `/api/usage/flush`、`/api/arda/sync`、`/api/jobs/commitment-sweep` 无 token → 403 `JOB_TOKEN_INVALID` |
| 作业调度（2026-09-14，ADR-033） | 容器自带时钟：`commitment-sweep` 15 分钟、`usage-flush` 5 分钟，`instrumentation.ts` 启动；部署阶段默认开；Redis 锁一周期一次；`/api/status` 的 `jobs` 报每条作业上次账目。生产 09-10 到 09-14 三条路由从未被调用，且 sweep 路由空 body 曾是静默 no-op——两者都在这次修 |
| 计量（2026-09-14） | `yucer.copilot.turns` 在 `runCopilotTurn()` 两门放行后、调模型前记 1（`usage/lib/copilot-turns.ts`）；池耗尽 → `QUOTA_EXCEEDED` / 409；无池不门控。口径见 `20-specs/40-capability-matrix.md`「计量」 |
| 自证（2026-09-14） | `GET /api/platform-check`（页面 `/platform-check`）：C1 发现+JWKS、C2 活体拉取+`Cache-Control`、C3 上行缓冲态、C3 下发验签自测+近期投递、换票就绪、三平面可达；全部只读、不花配额；门控同 `/api/status`（`STATUS_PAGE`）。与平台线对量时互发链接，不互发截图。C3 重放探针（清单第 5 条）等 yucer 有第一个登记的计数指标再开 |
| C2 entitlement | 未认证 → 401；resolver 在 `PLATFORM_API_URL`+token 齐时走 platform、否则 mock，status 如实报告。2026-09-14 起：部署阶段（`DEPLOY_STAGE`=production/beta）无配置时**拒绝启动** mock，`ALLOW_MOCK_ON_DEPLOY=on` 为显式且自报的过渡（`lib/deploy-stage.ts`，范本同款）；C3 上行按通则改为「永远 200、`gated` 在体内」，409 化石分支已删；`tenant.*` 事件同样驱逐 C2 缓存 |
| C1 OIDC | 配置装配集中在 `auth/lib/config.ts`，issuer 缺省 accounts.vxture.com |
| /api/health | 200，带产品身份 |
| usage flush 主链 | 200→flushed、409（配额尽）→ 终态+失效 C2 缓存、其余→留桶重试 |

### 修掉的三处

1. **`local_usage.checkpoint` 水位表从未被写**。DDL 在 baseline 里就把它叫
   「product-local flush watermark」，flush 只翻 `raw.flushed`，「这个 workspace 的
   这个 metric 最后一次成功上报是什么时候」——平台说 usage 缺失时的第一问——在任何
   行上都没有答案。`markFlushed` 签名从裸 key 改为带 (workspace, metric) 的行，
   Prisma 端 upsert 水位（每 (ws,metric) 一行去重），内存端同语义。反证：拿掉水位
   写入 → 「flushed metric must carry a watermark」红。真库测试进 `adapters-prisma`：
   两次 flush 同 (ws,metric) 只有一行。
2. **status 仪表对三个 plane 全盲**。仪表存在的意义就是「这个产品接没接上平台」，
   却对 Runos（能力）、Atlas（模型）、arda（共享数据）一个字说不出。补 `planes`
   区块（configured + baseUrl + mcpPath；base URL 是 tailnet 内部标识符，非密钥，
   无泄漏测试不变式照守），并加**服务端**活性探测——三个 plane 在 tailnet 内，
   浏览器侧的 channel probes 够不到；判据是连接层（任何 HTTP 响应=可达，含 404/405；
   连接失败/超时=不可达），1s 超时与 DB/Redis 探测同款竞态清理。
3. **`isProduction` 双重断线**。layout 读 `APP_ENV === "prod"`：键没有任何配置声明
   （骨架和 status 都是 `NEXT_PUBLIC_APP_ENV`），值也不是声明键的取值
   （`production`/`beta`）。两头都错，生产环境会显示它存在就是为了隐藏的构建徽标。
   由「声明 vs 读取」的 env 全量对账掉出来。已三方对齐。

### 判为非漂移的

`APP_VERSION` 由 compose build arg 注入（`${APP_VERSION:-dev}`），不属 .env 骨架；
资源类键（`APP_CPUS` 等）是 compose 消费的；`OIDC_*`/`RUNOS_*`/`ATLAS_*`/`ARDA_*`
经 `env.X` 解构读取，第一轮 grep 的「未读」是误报——对账工具要认三种读法。

### 本地测不了、等部署后验的

真实平台可达性（tailnet + 凭据）：status 页部署后一屏给答案。`production` 环境的
7 个部署 secrets、`YUCER_WEBHOOK_BASE_URL` 平台侧注册、共享 edge 域名——见
`50-deployment/20-github-bootstrap-checklist.md`，owner 侧待办。


### TD-018 - L1 规范 X-3 的审计记录表本仓从未建过

`product_251` X-3：管理面写操作与消费面调用都必须产生审计记录，字段名固定为
`eventId · occurredAt · actorId · actorConsole · objectType · objectId · action ·
outcome`，消费面另加 `taskId · costAmount · costUnit`。

2026-08-17 的自陈（`10-standards/10-l1-api-conformance.md`）把这条记成「与
`product_200 §4.1` 的用量上报信封各说各的」，判为需要平台裁定的权威冲突，发去了
[vxture-platform/vxture-platform#22](https://github.com/vxture-platform/vxture-platform/issues/22)。

**2026-09-01 按《产品接入通则》复核，这是范围划错，不是真冲突**——通则的三产品
通道矩阵明写那张表「逐格取自 `product_200_integration` 的登记表，未改写」，即
`product_200 §4.1`（C3 上行的传输信封）与 X-3（本仓自己要留的审计事件记录）本来
就不是同一层的两份文档。`grep -r audit` 本仓零命中：不是字段名对不上，是这张审计
记录表从未存在过。`usage/lib/flush.ts` 的 `gated` 只是一次调用返回值里的内存汇总，
从不落盘。

**修法**：新建一张审计事件表（或等价的结构化日志落点），按上面的字段集实现。
两处容易踩的点，通则已讲清楚：`actorConsole` 是既有身份字段的改名（铸造 OBO 换票的
工作台 RP，`act.sub`），不是新列，本方自产写填进程常量，非控制台后台通道填 `NULL`，
不得硬编；`costUnit` 是开放词表，产品自己声明单位，不要求全平台一套 schema。

本仓侧判定已变更，不再等待平台裁定谁覆盖谁；C3 的用量信封本次不动。**已回帖
[vxture-platform/vxture-platform#22](https://github.com/vxture-platform/vxture-platform/issues/22)
（2026-09-01）**——最初记的 `vxture/vxture-platform#269` 是旧仓号，该仓已迁至
`vxture-platform/vxture-platform` 且旧编号重排，此问题在新仓是 #22。

**2026-09-01 已还**：`incr/0023_audit_event.sql` 新开 `local_audit` schema，
`event` 表按上面的字段集实现，append-only（无 UPDATE 无 DELETE 授权）。接进
两个面：

- **管理面**：`authz/admin.ts` 五个动词（授予/收回角色、停用/恢复成员、设数据
  范围）——每条的 gate 早退路径**也**记一条 `denied`，域校验失败（如
  `last_admin`）记 `error`，写成功记 `success`。只记成功答不出「谁试过被拒」，
  X-3 点名的正是这一半。
- **消费面**：一次 copilot turn 的非流式路径（`turn-service.ts`）与流式路径
  （`streaming-turn.ts`）都接了——后者原本会被漏掉，因为它不经过 `runTurn`，
  单独直连 Atlas 的 `chatStream`。`costAmount` / `costUnit` 取 Atlas 的
  `usage.totalTokens`；此前 `turn.ts` 每次 `chat()` 都拿到这个数字却原地丢弃，
  新增的 `TurnResult.totalTokens` 累加器覆盖主循环每一轮**和**截断分支那次额外
  调用（写了专门的测试证明截断分支没被漏计）。流式路径缺 `usage` 帧时报
  「没有花费」而不是编一个零。

`actorConsole` 统一填 `"yucer"`（本仓自产写的进程常量，无 OBO 中继路径）。

1489 tests pass（新增 21 条），六项守卫全绿，生产构建通过。详见
`70-workplan/00-index.md`「补上 X-3 的审计记录表」。

### TD-019 - 八个 prisma-store.ts 从未跑过真实数据库，两个都是真 bug

覆盖率审计（`70-workplan/00-index.md`「测试覆盖率审计」）用函数级覆盖率查出：
`audit`、`authz`、`catalog`、`delivery`、`pipeline`、`planning`、`provisioning`、
`signal` 八个域的 `prisma-store.ts`，函数覆盖率全部是字面意义的 0% ——不是低，
是从未被调用过。只有内存 mirror 被测过；Prisma 适配层从建成那天起就没有一行代码
真正跑过。

这不是纸面问题。给八个文件各补一套 `*.db.test.ts`（对真实本地 Postgres 跑，DDL
按 `db-contract` 的顺序应用），跑出来直接命中两个内存 mirror 从来不会犯、因而
永远测不出来的生产缺陷：

1. `planning/prisma-store.ts` 的 `createTarget()` 从未把 `status` 写进
   `data` 对象，新建的 target 无论请求什么状态都落在数据库默认值 `draft`。
   目前唯一的真实调用方 `planTargetCreation()` 恰好总是传 `draft`，所以是
   潜伏的，还没炸；已修。
2. **同一文件的 `upsertTerritory()` 完全没有写 `regions`**——`update` 对象
   字面量里根本没有这个键。根因更深一层：`prisma/schema.prisma` 的
   `Territory` model 自 incr/0017 把 `regions` 加进 DDL 以来就从未跟着改，
   Prisma 客户端里这个字段压根不存在。这意味着**在任何真实的 Prisma 后端
   部署里，通过管理/服务流程配置的辖区区域从未真正写入过**，本 session 早
   前建的按区域路由线索、按区域推导数据可见范围两个功能因此静默失效。已修
   （`prisma-store.ts` 补写入 + `schema.prisma` 补字段 + `prisma generate`）。

`check-data-architecture.mjs` 为什么没拦住第 2 条：它自己的文档字符串写明
只做**表级** DDL/Prisma 锁步检查，不做列级——这是该守卫已知且记录在案的能力
边界，不是它的 bug。列锁 mirror（`column-locks.ts`）恰好早就正确写了
`"yucer_gtm.territory"` 需要 `regions`，只是应用代码和 Prisma schema 两处都没
跟上，说明列锁 mirror 与 DDL 真值这两个方向的核对，和 DDL 与 Prisma schema 的
表级核对，是三条各自独立、互不覆盖的检查线。

对齐 `10-standards`「两个守卫」小节的记法：这是第三个——`check-data-architecture.mjs`
证明 DDL 表集合 == Prisma 表集合，不证明每张表的每一列都在两边一致。

新增 8 个 `*.db.test.ts`，共 94 条测试，全部对本地真实 Postgres 通过；连同已有
的 db 测试合计 157 条。六项守卫全绿，生产构建通过。

### TD-020 - 没有任何一次运行能测出本仓的真实覆盖率，而 CI 发布的正是瞎的那一半

TD-019 补完 8 个 prisma-store 的测试后重新做覆盖率审计，暴露出一个比原问题更
结构性的事实：**本仓的单元测试套件与 db 测试套件在同一个进程里互斥，不存在
「跑一次读一个数」这个选项。**

- 设了 `DATABASE_URL`：store 工厂从内存镜像切到 Prisma 适配器，单元套件当场
  **失败 50 条**——单元夹具用的是 `"ws_1"` 这类假 id，而真实列是 UUID 类型。
  （已核实为既有性质，非 TD-019 引入：`authz/admin.test.ts` 与
  `audit/lib/prisma-store.ts` 最后一次改动都在 #145。）
- 不设 `DATABASE_URL`：157 条 db 测试全部自跳过。

`ci.yml` 把 `test-coverage` 与 `db-contract` 拆成两个 job 正是因为这个，拆得对。
问题在于**喂给 SonarCloud 的只有 `pnpm test:lcov` 这一半**，而那一半恰好是所有
Prisma 适配层都不执行的那一半。后果实测：

| 文件 | 真实（两轮合并） | CI 发布的那一半 | 低报 |
|------|------|------|------|
| `authz/prisma-store.ts` | 100% | 7.7% | -92 |
| `provisioning/lib/prisma-store.ts` | 100% | 12.5% | -88 |
| `account/field-prisma-store.ts` | 94.7% | 7.1% | -88 |
| `catalog/prisma-store.ts` | 91.2% | 4.8% | -86 |

共 **11 个文件被低报 40 个百分点以上**（9 个 prisma-store，加上只有 db 测试才
会走到的 `shared/allocate.ts` 与 `shared/db-chain.ts`）。

**这不是理论问题，它已经产生了一次误判**：PR #149 新增 94 条测试，SonarCloud 以
「0.0% Coverage on New Code (required >= 80%)」判 fail。它没测错——在它看的那次
运行里，这 94 条一条都没执行。六项必需检查全绿（`db-contract` 独立复核通过），
SonarCloud 不在必需集内，故未阻塞合并。

**为什么这次没有当场修**：合并两份 lcov 需要按 `FN`/`FNDA` 名对取 max，这既要
改 `ci.yml`（多一个带 `DATABASE_URL` 的覆盖率产出），也要改
`scripts/ci/lcov-to-repo-root.mjs`（或新增一个合并脚本），还要决定
SonarCloud 读哪一份。属于 CI 契约变更，不该塞在一个测试 PR 里顺手做。

**修法（待办）**：`db-contract` job 增加 `--experimental-test-coverage` 与 lcov
产出，新增一个按 `FN`/`FNDA` 取 max 的合并步骤，让 sonar 读合并后的那一份。在
那之前，**任何人引用本仓的覆盖率数字，都必须说明是哪一半**——单说一个数就是
TD-019 那次「敷衍」的同一个错误，只是换成了工具替人犯。

当前真实数字（2026-09-02，`7ab639d`，两轮合并、函数级、剔除 i18n 模板 lambda）：
**86.7%（1366/1575）**，0 个文件为 0%。完整表格见
[Coverage Audit](https://claude.ai/code/artifact/c91f3a2e-a458-465f-be2c-b1cbf6999dce)。

剩余同形缺口：`copilot/prisma-store.ts` 23.8%、`strategy/prisma-store.ts` 36.4%
——最后两个没有 db 测试文件的适配器；另有 `authz/scoped-stores.ts` 34.1%，未覆盖
的是决定「一个成员到底能看见哪些行」的作用域包装层，形状不同，值得单独看。

#### TD-020 已还（2026-09-02）

三处改动，合起来让 CI 读到的是两轮的并集：

1. `portals/app/package.json` 新增 `test:db:lcov`——与 `test:db` 同样的文件、
   同样的环境、同样的退出码语义，只多一份覆盖率报告。`test:db` 保留给本地。
2. `db-contract` 改跑 `test:db:lcov` 并上传 `coverage-db` 制品，`if-no-files-found:
   error`。**路径改写故意不放在这里**——`lcov-to-repo-root.mjs` 对解析不了的路径
   会非零退出，而这是必需检查：DDL 的判定不能挂在一个覆盖率报告的细节上。所有
   可能对报告作出判断的步骤都放在允许失败的 `sonar` 里。
3. `sonar` 改为 `needs: [test-coverage, db-contract]`，下载两份、改写 db 那份的
   路径、用新的 `scripts/ci/merge-lcov.mjs` 合并，`sonar-project.properties`
   指向 `coverage/merged.info`。

`merge-lcov.mjs` 的合并语义：计数相加（同 `lcov -a`），**汇总行
（LF/LH/FNF/FNH/BRF/BRH）重算而不是相加**——它们数的是去重实体，相加会把两轮都
覆盖到的文件（也就是绝大多数）翻倍；`BRDA` 的 `-`（从未求值）与 `0`（求值未命中）
区分保留。另有一道守卫：**任何一份输入若没有贡献任何 SF 记录就拒绝写出**。这是
本次最值得设的一道网——db 那半若哪天悄悄产出空文件，合并仍会「成功」，Sonar 会
读到与 TD-020 之前一模一样的数，于是这条 TD 会在「已修」状态下继续为真。一个能
悄悄停止生效的修复比不修更糟。

**没有选 `reportPaths` 逗号分隔两个路径**（那是本文件的一行版本）：扫描器对
「同一文件出现在两份报告里」的合并语义本仓无法验证，若是「后者覆盖前者」而非
「命中相加」，两套测试都碰到的每个文件都会悄悄丢掉离线那半的覆盖——正是
`lcov-to-repo-root.mjs` 当初存在的同一种无声错误。自己合并的规则可以写下来、
可以测、可以在进扫描器前检查输出。

**本地按 CI 的步骤原样跑过一遍验证**（不是推上去碰运气）——合并前后各文件的行
覆盖率：

| | 改动前（仅离线半） | 改动后（合并） |
|---|---|---|
| `authz/prisma-store.ts` | 52.7% | 98.2% |
| `delivery/prisma-store.ts` | 49.8% | 98.0% |
| `catalog/prisma-store.ts` | 57.2% | 97.5% |
| `account/field-prisma-store.ts` | 46.9% | 98.8% |

`SF:`/`end_of_record` 配平，路径从仓库根全部可解析，无文件丢失。

**上线后实测，以及一处必须记下来的预测偏差。** 合并落到 main（`47ace361`）后，
SonarCloud 的项目级覆盖率从 **89.4% 升到 92.4%**（前一次分析 `46df6965` 是
TD-020 的纯文档 PR，两次之间唯一影响覆盖率输入的就是本次合并）。

本地replay 当时算出的是「91.83% → 95.63%」，**和 Sonar 实际报的数不是同一个数，
当时把它写成了「Sonar 读到的」，这是错的**：本地那个比值的分母只有 lcov 里出现过
的文件，而 Sonar 的分母是全部可分析行（`lines_to_cover` 28098），**包括那些从未
出现在任何 lcov 里、因此整份算作未覆盖的文件**。方向和幅度对得上（+3.8 对 +3.0），
绝对值不对得上，因为两者根本不是同一个比值。

留着这段不是自我检讨，是这条 TD 的同一课在更小的尺度上又出现了一次：**一个没说
清分母的百分比，即使算得对，也会被读成另一个数。** 引用本仓覆盖率时，除了说明是
哪一半（离线／db／合并），还要说明是哪个分母（lcov 内文件／Sonar 全量可分析行）。
`merge-lcov.mjs` 自带 10 条测试（`portals/app/app/lcov-merge.test.ts`，按
`lcov-paths.test.ts` 的写法直接 import 流水线里真正运行的那个脚本）。

顺带修掉 `sonar-project.properties` 里一处已经过期的注释：它写着 Prisma 适配器
「currently have no tests at all」，这在 #148 / #149 之后不再成立。把适配器留在
覆盖率比例内正是让这个缺口一直可见、并最终被补上的原因，所以剩下的 copilot 与
strategy 依然留在比例内。

### TD-021 - Dependabot 在修复落地之后仍然新建告警，且从不自行复评

2026-09-03，默认分支上挂着四条 Dependabot 告警（三高一中）。四条**没有一条**指向
本仓实际装着的版本：

| 告警 | 通告区间 | lockfile 实际解析 | 落入区间 |
|------|----------|-------------------|----------|
| fast-uri SSRF（GHSA-fph4-wmhf-6fwf） | `>=3.1.2, <3.1.6` | 3.1.7 | 否 |
| fast-uri host confusion（GHSA-5jgf-p345-68v8） | `>=3.1.3, <3.1.6` | 3.1.7 | 否 |
| mysql2 凭据泄露（GHSA-3f6p-5ww8-9rcr） | `<3.22.0` | 3.24.2 | 否 |
| mysql2 解压炸弹（GHSA-rgwj-5xj2-c3m3） | `<=3.23.0` | 3.24.2 | 否 |

**时间线是关键，四条里有三条是在修复之后才建立的。** mysql2 的 override 在
`91b2f89`（#118，09-01 02:12 UTC）落地，两条 mysql2 告警分别建于 09-02 01:59 与
09-03 07:37；fast-uri 的 override 在 `4fde913`（#161，09-03 04:33 UTC）提到
`>=3.1.6 <4`，其中一条 fast-uri 告警建于 07:12。只有 03:53 那条 fast-uri 在建立时
是有效的，40 分钟后被修掉，此后再没有被重新评估。

**独立复核。** `audit` job（osv-scanner v2.4.0，硬门禁）在 main `46641a7` 上绿灯，
跑于 09-03 11:10 UTC，**晚于全部四条告警**。`.osv-scanner.toml` 的忽略基线是空的，
四条 GHSA 一条都不在里面——所以这个绿灯是真干净，不是被压下去的。两个扫描器读同
一个 `pnpm-lock.yaml`，给出相反答案，后跑的那个说没有问题。

**mysql2 这两条另外还够不着。** 本仓是纯 Postgres：`provider = "postgresql"`、运行
时走 `PrismaPg` adapter、源码里 `mysql` 零匹配。`mysql2` 是 `prisma` CLI 的传递依赖
（Prisma CLI 打包了它支持的所有引擎驱动），而 `prisma` 在 **devDependencies**，不进
生产镜像。两条通告都需要真的向 MySQL 服务器发起连接才可能触发。顺带一提，告警把
它标成 `scope: runtime`，这是错的。

**这是第二次，不是第一次。** 告警 #1（deepmerge-ts，建于 2026-08-17）在 08-29 被以
`inaccurate` 关闭，理由逐条同构：override 解析到已修版本、零个旧版条目、osv 绿灯、
「告警建立后从未在修复落地后重新评估」。本轮四条已按同一先例关闭。

**根因未查实，这是这条 TD 存在的理由。** 一个看起来能精确解释四条的猜想是：
`package.json` 的 override 键名形如 `"fast-uri@<3.1.6"`，若 GitHub 的依赖图解析器把
键当成「包@版本」来读，就会认为我们装着 `fast-uri` 版本 `<3.1.6`、`mysql2` 版本
`<3.23.1`，正好落进那四条区间，一条不多一条不少。**但这个猜想无法从现有数据证实**：
Dependabot 的告警 API 不返回它认为我们装的是哪一版（`dependency` 块只有
`manifest_path` / `package` / `scope` / `relationship`）。曾试图用「出过告警的包都在
overrides 名单里」来佐证，那是被混淆的——**一个包有 override 正是因为它当初出过
漏洞**，因果方向相反，该推理已作废。写在这里是为了记下它已被排除，避免下次有人重
走一遍。

**风险。** 危害不是这四条本身，而是信号可信度。CLAUDE.md 的 SCA 一节把 Dependabot
列为三个机制之一，负责回答「有没有更新的版本」。当它稳定地产出与 lockfile 不符的
高危告警，两个方向都会坏：真告警会被当成又一次噪声略过，而每一轮陈旧告警都要人手
工重查一遍 lockfile、时间线和 osv 结果才能定性——这次就花了这么多。TD-012 记的是
「只剩一个机制在跑」的代价；这条记的是「机制在跑但读数不可信」的代价。

**偿还条件（按优先级）：**

1. 确认 GitHub 侧是否把 pnpm `overrides` 键计入依赖图。可行的判据是构造一个最小复
   现仓：只放一个 override 键指向某个有已知通告的区间，而解析版本在区间之外，看是
   否产生告警。这能一次性证实或推翻上面那个猜想。
2. 若证实，向 GitHub 报告，并在 CLAUDE.md 的 SCA 一节写明「本仓的 Dependabot 告警
   在使用 overrides 的包上不可直接采信，须先比对 lockfile 解析版本」。
3. 若推翻，改查依赖图快照的刷新时机——为何在 lockfile 已更新数小时后仍按旧版匹配。

在 1 完成之前，处理办法维持现状：逐条比对 lockfile 实际解析版本 + `audit` 结果，确
认不落入区间后以 `inaccurate` 关闭并在注释里留下证据。**不要用 `dismissed_reason`
的其他取值**——`inaccurate` 才准确描述「告警说的事实不成立」，而 `no_bandwidth` 或
`tolerable_risk` 会把一条假告警记成一笔接受了的真风险。

### TD-025 - DS 没有大屏这一类元件：分级地图、蜂窝底、折叠托架

2026-09-07，全国销售态势屏接入平台时确认：DS 里没有「展示大屏」这一族的任何一件。
逐件核过，不是找得不够仔细：

| 缺的元件 | DS 现状 | 垫片位置 |
|---|---|---|
| 分级统计地图（choropleth） | 有 `BarChart`，没有任何地理件，也没有连续色阶 token | `(screen)/components/national-screen.tsx` 的 `<svg>`，几何在 `(screen)/lib/china-geometry.ts` |
| 蜂窝底纹 | 没有图案/纹理件 | `national-screen.css` 的 `.screen-hex`，内联 SVG data-URI |
| 折叠托架 | 没有「把侧栏收起」的边缘控件 | `.screen-arc`，一个 `clip-path` 画的按钮 |

**三件都只用 DS 令牌，不改任何 DS 元件的表面。** 颜色全部取自
`@vxture/design-tokens` 3.0.0：中性档做底与文字、`sky` 做主色、`amber` 做速率档、
`red` 做危险。色阶走 sky-900→sky-300 —— **DS 没有任何 sequential scale token**，
这是本条里最实在的一处缺口，因为分级统计图离了连续色阶就只能自己排。

**一处族系替换，属于「DS 没有临近值」那一类**：这块屏是青色系，而 DS 的色族只有
amber / emerald / neutral / purple / red / sky。**sky 是最近邻**，所以全屏的青都落到
sky 各档。DS 的品牌色 `--vx-color-brand-600`（`#1e51ff`）是靛蓝，用它是另一块屏。

**恢复条件**：DS 提供地理/分级图元件与连续色阶 token 后，删掉这三处，改为消费该
元件；`china-geometry.ts` 作为数据仍需保留（它是投影后的几何，不是样式）。已作为
DS 请求上报（元素缺失，非本仓自建风格）。

### TD-024 - FilterBar 的视图切换无法本地化，DS 的默认值也与它自己的文档相反

2026-09-07，按 owner 的表格操作行规范给线索管理接上 `FilterBar` 后，量 DOM 时读到
两个 ToggleGroupItem 的读屏名是 "List view" / "Card view"——一个全中文界面里的两个
英文可及名。追到 DS 源码，是两件事叠在一起：

1. `ViewModeSwitch` 有 `labels` / `ariaLabel` 两个文案出口，**但 `FilterBar` 一个都
   不透传**。`FilterBarProps` 里没有对应的属性，所以经由 `FilterBar` 用到视图切换
   的调用方（本仓全部列表页）拿不到出口。
2. `ViewModeSwitch` 的 d.ts 写「默认中文，做 i18n 的消费方传入」，实际发出的是
   `labels?.list ?? "List view"`。默认值不是中文。**文档说的和代码做的是反的**，
   所以就算发现了 1，也会以为默认值本身没问题。

只影响读屏名，视觉上看不出来——这正是它能一直在的原因。

**缺失元素**：`FilterBar` 向 `ViewModeSwitch` 透传 `labels` / `ariaLabel`；以及
`ViewModeSwitch` 的默认值与其文档对齐。**垫片位置**：无，也建不出来——文案出口在
DS 内部，调用方没有任何入口能改到它，本仓不 fork DS。**回收条件**：DS 补上透传后，
在每个 `FilterBar` 调用点从 `DS_LABELS` 传入这两个名字（`DATA_TABLE_LABELS` 已经
是这个走法）。已作为 DS 请求上报（元素缺失，非本仓自建）。

### TD-026 - DS `ViewModeSwitch` 的图标写死，装不下"清单 / 树"

2026-09-10，成员管理页按 owner 要求提供清单视图与组织视图（树状表），切换控件
按 owner 指示走 DS 的 list/card 切换组件"换个图标即可"。DS `ViewModeSwitch`
的文件头写明"只有两个目的地、图标固定、语义固定"：值域是 `list | cards`，图标
是 `list` 与 `squares-four`，没有图标属性。组织视图是树，不是卡片格，用九宫格
图标指代它是指错东西。

**缺失元素**：`ViewModeSwitch` 的第二档可换图标（或一个"两目的地、可指定图标"
的开关）。**垫片位置**：`(app)/components/member-view-switch.tsx`——与 DS 该件
同一组合（单选 `ToggleGroup`、`icon-md` 档、`lg` 图标、DS 自己的选中态四个类、
空值守卫），仅第二档图标为 `tree-structure`，不改任何样式。**收回条件**：DS
提供图标属性后，删掉该文件改为消费 `ViewModeSwitch`。

### TD-023 - DS 没有步骤条 / 时间轴件

2026-09-06，交付计划按 owner 裁定改为「行内展开成流程图,不是表格」时发现:DS 里
没有 stepper / timeline / 步骤条这一族。最接近的 `LevelMarker` 是 L1-L5 的等级底座,
它的文档明确写着那套渐变材质"除了它以外的地方不该出现",不能借用。

**缺失元素**:一个有序步骤条——节点按序排列、节点间有连接线、节点状态可着色(完成 /
失败 / 未开始),支持横向滚动。**垫片位置**:
`(app)/components/delivery-plan-flow.tsx`,用 DS 的 `Icon` 与意图色令牌
(`--success-border` / `--danger-surface` / `--border` 等)组合,不改 DS 样式、不重写
任何 DS 元件。**回收条件**:DS 提供步骤条后,把这个文件换成对它的薄封装(注入里程碑
的域语义),连接线的着色规则要保留——那条线是"项目实际走到哪"的读法,不是装饰。
已作为 DS 请求上报(元素缺失,非本仓自建)。

**2026-09-20 追加第二处垫片**:客户详情页阵地清单的商机行按 mockup 补一条阶段
进度点(`account-lifecycle.tsx` 的 `StageTrack`),比原垫片轻得多——无连接线、无
节点文案,只是按 `openStageOrder(catalog)` 位置着色的一排小圆点,同样只用 DS 意图
色 token,不新开一条 TD。DS 出了步骤条以后跟 `delivery-plan-flow.tsx` 一起回收。

### TD-022 - DS DataTable 操作列的「固定 64px、锁定」是文档，不是实现

2026-09-05，产品配置页两张同构表按 owner 要求逐列对齐时量出：DS `DataTable` 的
行操作列，d.ts 写「固定 64px、钉在最右、横向滚动时锁定不动」，实际发出的类是
`min-w-control-3xl`——**只是最小值**。sticky 钉列在；固定宽不在。序号列倒是真固定
（`w-control-3xl`，token 实测 56px，与文档的 64 也不一致）。列宽档（xs/sm/md/lg）
同样全部是 `min-w-*`：在浏览器 auto 表格布局下实际列宽随单元格内容漂移，两张列
结构相同的表渲染出不同的列位；切到 `table-fixed` 后 min-w 又整体失效，操作列反而
吞掉一份均分宽度。

**缺失元素**：一个宽度可确定的表格列约（fixed 布局下仍生效的列宽，以及与文档一致
的定宽操作列）。**垫片位置**：六个表格组件外层包装
`[&_table]:table-fixed [&_thead_th:last-child]:w-control-3xl` 及逐列宽度——
`catalog-type-config.tsx` / `catalog-status-config.tsx` / `product-roster.tsx` /
`price-book.tsx` / `solution-roster.tsx` / `segment-roster.tsx`，只用 DS 自己的
token，不改 DS 样式。逐列宽度**一律从左数**（nth-child）：左侧的占位列与序号
列总在，而操作列对一个无写权的读者不渲染，从右数会让每个宽度错位一列
（2026-09-05 评审）。**回收条件**：DS 让 ACTION_COL 按文档发定宽、或列宽档在
fixed 布局下可用；届时删掉这六处包装即可。已作为 DS 请求上报（元素缺失，非本仓自建）。

**2026-09-07 升级 design-ui 9.1.0 后复量：修好了一半。**

- **已修**：`ACTION_COL` 现在发的是 `w-control-3xl px-md text-right`——`w-` 定宽，
  不再是 `min-w-`。当初「sticky 钉列在、固定宽不在」的那一半没有了。
- **仍未修，且成因比原先记的更具体**：`w-control-3xl` 仍是 **56px**，而 d.ts 依旧
  写「固定 64px」。追到 design-tokens 3.0.0 的源码，这不是笔误而是**密度档错配**：
  `--vx-spacing: 0.25rem`，`--space-control-3xl = calc(var(--vx-spacing) * N)`，
  三个密度档的 N 分别是 12 / 14 / 16 —— 也就是 48px / 56px / 64px。文档写的 64
  只在 `density-comfortable` 下成立，而本仓跑的是 `:root` 默认档（layout.tsx 没有
  任何 `density-` 类），所以是 56。owner 裁的是 64。`EDGE_COLUMNS` /
  `ACTION_COLUMN` 垫片**继续保留**，它垫的是这 8px 的密度差，不再是「定宽本身
  不存在」。**顺带一条判据**：以后再看到 DS 文档给某个 control token 写死 px，
  先问它说的是哪个密度档。
- **仍未修**：列宽档 `xs/sm/md/lg` 依然是 `min-w-*`（见 9.1.0 的 `WIDTH`），
  auto 布局下仍会随内容漂移。本条的第二半原样成立。

**2026-09-07 补一条同型**：八张表的标题格换成 DS 的 `TableTitleCell` 后量到，它
的两行同样是 `min-h-control-2xs` / `min-h-control-3xs`，而文件头写的是「两行的行高
钉死（主 20px、辅 16px），不随内容撑」。实测 26px / 22px——`min-h` 是地板不是钉子，
行高照旧由字号 token 决定。本仓无可观测缺陷（每行走同一个 token，所以行与行仍然
齐平），不另开 TD，记在这里是因为它与本条是同一个毛病：**DS 的文档说「固定」，
代码发的是 `min-*`**。看到 d.ts 写「固定」时要去量，不要信。

**2026-09-26 升级 design-system 14 / design-ui 11 后复量：定宽那一半关闭。**

- **已修**：`EDGE_COL` / `ACTION_COL` 现在发 `w-table-col-fixed min-w-table-col-fixed`，
  token 是 `--spacing-table-col-fixed: calc(var(--vx-spacing) * 16)`，默认密度下
  64px——与 owner 裁定的 64 一致。实测 `/catalog`、`/admin/org`、`/admin/roles`、
  `/admin/permissions` 在 1920px 与 1280px 下，把 `EDGE_COLUMNS` / `ACTION_COLUMN`
  两个类从 DOM 里剥掉后每一列宽度逐像素不变。两个常量连同 19 个调用点一并删除；
  需要**更宽**操作列的表（行内带关键操作）照旧自己写 `last-child` 宽度。
- **仍未修**：列宽档 `xs/sm/md/lg` 依然是 `min-w-[120px]`…`min-w-[200px]`，
  `table-fixed` 下不生效；逐列 nth-child 宽度与「标题列留 auto」规则照旧，
  `table-fittings.test.ts` 的守卫改为对所有 `table-fixed` 表生效（原先按是否导入
  两个常量判定）。**回收条件**只剩这一半：列宽档在 fixed 布局下可用。

### TD-027 - DS 图标表里 `role` 是 `UsersIcon` 的别名，跟 `users` 撞成同一个图标

2026-09-12，owner 发现导航里"组织管理"（`users`）和"角色管理"（`role`）两个不同
的图标名，画出来是同一个人形轮廓 —— 两个名字，一份视觉身份，读者分不清点进去是
哪一个。追到 `@vxture/design-ui` 的图标注册表（`dist/chunk-VNPOYRXT.mjs`）：

```
user: UserIcon,
role: UsersIcon,
buildings: BuildingsIcon,
users: UsersIcon,
medal: MedalIcon,
```

`role` 从未拿到自己的 SVG，直接钉死指向 `UsersIcon` —— 跟 `users` 逐字节同一个
`<path>`。这不是本仓哪处传错了名字，两个键就是在注册表里各自都合法，只是背后
共用了一份图形。

**缺失元素**：`role`（或"角色/身份"这一类概念）自己的一枚图形，不与
`users`/`user` 共用。**垫片位置**：`admin-nav.ts` 的 `roles` 导航项、
`/admin/roles` 系列四个页面的 `ViewHeader`、`role-panel.tsx` 表格里角色名称
的 `TableTitleCell`，一次改全，不留一处仍指 `role` 的旧值（旧值本身没有坏，
只是跟 `users` 是同一张脸）。

垫片图标选了三轮：第一轮 `medal`（勋章/职级底座）虽然视觉独立，但
`role-groups-config.tsx` 的职级词表页已经把这枚图标用在"职级"这个更窄的
概念上 —— owner 复核后否了，连带否了 `certificate`/`shield`（两个都有明显、
具体的语义，容易被以后某个真正需要"证书"或"安全"这个含义的功能占用）。第二
轮改用 `rows`（一排横线，纯结构性，不含任何"角色/权限/身份"这类强语义）——
owner 复核后仍然否了，理由反过来：太素，没有实际身份感，希望换一个 DS 真正
支持、又带"人的身份"这层意思的图标。第三轮定为 `role`/`users` 所在的同一个
"Users & organizations" 分组里的 `user-circle`（一个人形轮廓套一个圈，跟
`user-switch` 已占的"账户中心"链接是不同页面场景，不算撞）。

**给 DS 的具体修复方案（owner 指出，2026-09-12）**：不必凭空画一个新图标——
`@vxture/design-ui` 本来就依赖 `@phosphor-icons/react`（`role`/`users` 背后的
`UsersIcon`/`MedalIcon` 都是从它导入的），而这个包里已经有一枚现成的
`IdentificationCard`（`node_modules/@phosphor-icons/react/dist/index.d.ts`
里的 `export * from './csr/IdentificationCard'`），是"角色/身份"最贴切的语义，
零新增依赖。DS 那边要做的只是把注册表里的 `role: UsersIcon` 改成
`role: IdentificationCardIcon`。

**本仓这边确认过不能自己垫上 `IdentificationCard`**：owner 追问过"能不能本仓
先自定义用上，等 DS 补齐后再统一换回"——排查后发现三处真正画图标的都是 DS
自己内部固定的组件（左栏 `ShellSidebarNav`、`ViewHeader`、`TableTitleCell`），
`icon` 属性的类型是闭合的 `IconName` 联合，不接受 `ReactNode`，从组件外部完全
没有注入点；要用上 `IdentificationCard`，唯一的路是把这三个组件在本仓各抄一份
重写 —— 而它们在全应用处处都在用，不只是角色管理这一处，抄一份等于额外背上
三份随时会跟真 DS 走偏的分支代码。owner 认可这个成本不值，改走 DS 已支持的
`user-circle`。**收回条件**：DS 给 `role` 注册 `IdentificationCard`（或任何
专属图形）后，把这三处换回 `icon="role"`。

### TD-028 - 已应用的增量被原地修改，没有任何守卫

2026-09-14 在生产 twin 上演练 db-init 时发现：`incr/0051_org_structure.sql`
在生产于 09-10 应用之后，被 PR #244 原地改了根节点代码（`hq` ->
`headquarters`），同一 PR 同步改了 `lib/org.ts` 的镜像。账本（ADR-032）每个
文件只应用一次，生产模板表因此停在旧值，「表与镜像一致」的 db 测试对生产形态
的库必败；`incr/0069` 补上了那次改动本该有的增量。

**缺口**：CI 里没有任何东西比较一个增量与它已经上线的版本——db-contract 在
空库上按 HEAD 顺序全跑，改过的增量和没改过的一样绿。**收回条件**：一条守卫，
对 PR 中 `incr/` 下已存在于 `main` 的文件有改动即失败（注释也算，宁可多拦），
或者 db-init 记录每个文件的内容哈希并在 verify 时报告漂移。两者都是新机制，
等 owner 裁定；本条只登记。

**2026-11-06 修复**：按本条既有收回条件实现 `check-incr-immutable.mjs`。
`static-checks` 在 PR 对比 base SHA，在 main push 对比 before SHA；必须能读取
基准，否则失败，不静默跳过。对已有 SQL 的注释修改、删除、重命名均拒绝；
新增 SQL 允许。独立临时 Git 仓测试覆盖上述正反例，测试也在 CI 执行。
不改历史 DDL、不修改部署账本、不放宽已有 grant/Prisma 检查。
PR #582 已合并，六项必需检查、SonarCloud 与 CodeQL 均通过，本条收回条件已满足。

### TD-029 - `next dev` 自 v0.1.6 起全站 500，生产不受影响

**症状**：本机 `pnpm dev` 之后，**任何**路由（含 `/`）都返回 500，页面是 Next 的
`_error`，报 `Module not found: Can't resolve 'stream'`；把 `ioredis` 排除之后换成
`Can't resolve 'fs'`，来源变成 `pg`。两者的 import trace 相同：

```
instrumentation.ts -> app/jobs/scheduler.ts -> app/jobs/lock.ts       -> ioredis -> stream
instrumentation.ts -> app/jobs/scheduler.ts -> app/jobs/workspaces.ts -> app/authz/store.ts
  -> app/lib/db.ts -> @prisma/adapter-pg -> pg -> fs
```

**定性**：既有缺陷，不是某次改动的副作用。2026-09-15 在 `origin/main` 的 5b49887 上
复现过，与工作分支表现一致。起点是 v0.1.6 的容器内调度器（ADR-033）——在那之前
`instrumentation.ts` 不引任何 Node 专用库。

**为什么生产没事**：`next build` 只为 Node 运行时构建 instrumentation，`ioredis` 与
`pg` 在那里都能解析。`next dev` 还会为别的运行时编译同一个入口，那里没有 Node 内置
模块。所以 v0.1.6、v0.1.7 的生产部署一路正常，坏的只有本机开发服务器。

**已排除的修法**：

1. `next.config.mjs` 的 `serverExternalPackages` 只对 Node 服务端编译生效——加
   `ioredis` 能消掉第一个错，下一个 `pg` 照旧（两种组合都实测过）。
   `instrumentation.ts` 里的 `await import()` 已经在 `NEXT_RUNTIME !== "nodejs"`
   后面，那是运行时守卫；webpack 仍然静态分析这条边。
2. 把 (1) 走到底：`serverExternalPackages` 逐层展开 `pg`+Prisma adapter 与
   `ioredis` 各自的完整传递依赖（脚本按 `package.json` 做 BFS），一路能消到只剩
   `redis-parser`——单独加它这一个包名（无论放在数组哪个位置）会让同一次构建里
   *所有其他*已排除的包一起退回最初的 `ioredis -> stream` 报错，换成同槽位的
   `denque` 对照组则完全正常。没能查出根因（pnpm store 里没有重复版本，
   `package.json` 无异常，不是顺序或位置问题），判定为不值得继续为一个包在一种
   打包器配置下的行为下注，遂放弃整条 `serverExternalPackages` 路线。

**已修复**：问题的公共根子不是某个包，是「Node 内置模块在非 Node 运行时根本不
存在」——与是哪个包、隔几层无关。`next.config.mjs` 新增一段只在
`nextRuntime !== "nodejs"` 时生效的 `webpack()` 钩子：`resolve.fallback` 把裸
说明符形式的内置模块（`stream`、`fs`、`crypto`……）标记为不必打包；`node:` 前缀是
URI scheme 而非说明符，`resolve.fallback` 认不到它（会另触发
`UnhandledSchemeError`），额外 `push` 一个 `config.externals` 匹配器把它转成
`commonjs node:x`（`config.externals` 在 Next 自己的 webpack 配置里已经是数组，
只能追加，整体替换会打出 `[TypeError: q is not a function]`）。Node 运行时构建
（生产实际用的那份）完全不进这个分支，未受影响：`pnpm build` + `next start` 单独
复测过，`/api/status` 的 `appEnv` 正确落在 `production`，本机登录旁路照常被拒。
详细推导写在 `next.config.mjs` 该段的注释里。

**本机验证**：清 `.next` 冷启动 `pnpm dev`，`/`、`/account`、`/national` 等全量路由
逐一 curl 200，`/api/status` 报 `appEnv: development`；`tsc --noEmit`、
`pnpm test`（307 条用例）、`pnpm build` 生产构建、五个 guardrail 脚本全部重跑通过。

### TD-030 - 权限目录文档的「19 项」表头落后于种子

**发现于**：补 D9（产品目录能力分区）文档缺口时，核实 `50-role-permission-catalog.md`
那句「域前缀与八个能力分区一致」是否还成立——不成立，`catalog.*` 三条权限
（`incr/0010`）早已存在。顺带发现表头的计数也是同一批留下的旧值。

**现状**：`## 权限目录（19 项）` 这个标题写的是 D9 加入*之前*的数字。此后至少
`incr/0010`（`catalog.*` 三条）、`incr/0011`（`account.interaction`）、
`incr/0012`（折扣签字）、`incr/0059`/`0061`/`0063`（阶段与商机类型相关）陆续新增，
`incr/0064` 退役过其中两条——加加减减之后表格实际有 27 行 `perm_code`,但没人回去
改过这一行标题里的数字。

**为什么这次不顺手改成「27 项」**：`incr/0001` 之后的每一个相关增量都要逐条读实际
DML（含 `0064` 的退役）才能确认净数,一次带过容易把一个同样错的数字换成另一个。
表格本身（逐行的 `perm_code`）才是权威，这条债记的是**表头的汇总数字**该由谁、
在加不加权限的哪个批次里维护。

**收回条件**：下一次改动本文件的权限表格时，顺手数一遍 `perm_code` 的行数，
把标题换成真实值,并把这条 TD 关掉。

**已关闭（2026-09-22）**：逐条核对 `authz/catalog.ts` 的 `PERM_CODES`（26 项）、
`ROLE_CODES`/`PRESET_ROLE_ORDER`（31 个预置角色）、`ROLE_PERMISSIONS`（420 条授权），
重建了权限表（补齐 6 条缺失项）和角色表（从 7 → 31）。历史变更日志中的计数
（如 incr/0046 时的"25 条"）保留为当时快照，不回改。

### TD-031 - DS `ShellUserMenu` 的姓名槽位固定窄宽，中文姓名会被截断

**发现于**：接入通则 2026-09-16 修订（artifact v24）要求身份显示名一律从
access token 读（`name`/`preferred_username`），且明确写「名字换行不截断」。
把 `AuthUser.displayName` 接进 `@vxture/design-system` 的 `ShellUserMenu` 之后
（本仓 `app-shell.tsx`），本机用 `YUCER_DEV_SESSION` 实测：`displayName` 本身
一路正确（RSC payload、accessibility tree 均是完整的"本地评审用户"），但
弹出面板里渲染姓名的那个 `<p class="truncate text-label-lg ...">` 节点固定
宽度约 70px——6 个汉字的 `scrollWidth` 到 96px，超出的部分被 DS 自己的
`truncate`（`text-overflow:ellipsis`）吃掉，界面上看到的是「本地评...」。

**为什么不在本仓修**：这个 `<p>` 是 `@vxture/design-system` 内部渲染的节点，
不是本产品拼出来的——`ShellUserMenu` 只接受 `displayName: string` 一个值，
没有暴露任何控制这个槽位换行/宽度的 prop。按 CLAUDE.md 的规矩,产品不得
改 DS 样式,缺失的能力是发给 DS 的请求,不是本仓自己拿 CSS 去覆盖的理由。

**目前的实际影响**：真实姓名通常是 2-4 个汉字（远短于本仓拿来实测的
`DEV_REVIEWER_NAME`「本地评审用户」，6 字），多数情况下不会撞到这条限制；
但更长的姓名（含 `preferred_username` 回退到账号名、或英文全名）仍会被截，
且截断是静默的——用户看不出这是不完整的名字还是完整的短名字。

**收回条件**：DS 给 `ShellUserMenu` 的姓名槽位加上换行或自适应宽度（或提供
可控制的 `nameWrap`/`maxNameWidth` 之类的 prop）之后，本仓这一侧不需要
任何改动——`displayName` 数据本身已经是对的，只等 DS 把它完整画出来。

### TD-032 - 身份卡片人员/租户两格视觉上不一致，代码与 computed style 却查不出差异

**现状**：owner 视觉上认为 `no-subscription.tsx`/`no-roles.tsx` 卡片里「人员」
（头像+姓名/手机号）与「租户」（图标+组织名/工作区名）两格字体、字号看着不一致，
且在 tenderforge 同一账号的参照页上没有这种观感。逐项核对下来，两处找不到任何
代码层面的差异：

- 本仓两格的 `font-size`/`font-weight`/`font-family`/`letter-spacing`/`color`
  逐字节相同（`identity-summary.tsx` 的 `PersonSummary`/`TenantSummary` 本就
  共用同一套 class）。
- 跟 tenderforge 线上页面（同一账号）做 `getComputedStyle` 直接比对，两边的
  这四行文字、头像/图标尺寸（均 40×40）、cell 间距（均 10px）全部一致。
- owner 自己核对代码后也确认「代码是一样的」。

**为什么先不追**：两次独立核实（本侧 computed style 比对、owner 自己读代码）
都得到"代码没有差异"的结论，怀疑是渲染环境导致的观感差异（中英文混排在同一
声明字重下，CJK 系统字体不一定有对应的真实中等字重，浏览器/操作系统各自的
字体替换和亚像素渲染都可能造成这类感受差异），而非这批改动引入的真实 CSS
缺陷。owner 决定这个细节先放一放，不阻塞其余任务（2026-09-16）。

**收回条件**：如果能拿到具体是"哪个操作系统/浏览器/缩放比例"下出现这个观感，
用那个确切环境复测一次；或者干脆是本侧遗漏了某条会影响渲染但不会体现在
`getComputedStyle` 里的属性（如 `font-feature-settings`、`text-rendering`、
子像素级别的 `-webkit-font-smoothing`），需要更细的取证才能定位。

~~### TD-033~~ - 撤销，与 TD-009 是同一条

2026-09-20 报了这一条（DS 没有环形进度件，客户详情页 header 另建一个
`RingGauge`），核对 TD 列表时发现 **TD-009 已经把同一个缺口记过了**
（2026-08-25，`score-ring.tsx` 的 `ScoreRing`）—— 两条 TD 记的是同一件事，
是本侧核对不够仔细，不是 DS 真的有两个不同的缺口。已经删掉 `RingGauge`，
改为给 `ScoreRing` 加一个可选 `size` prop 直接复用；这一条不留独立记录，
后续同类缺口先并入 TD-009，见那条的更新。

### TD-034 - DS `Section` 没有收起态：收起后仍留标题分隔线与空正文区

**发现于**：owner 2026-09-23 报告客户评估（L5）卡收起后「有一条线，下面有些空白」。
随后要求客户详情页左栏与中间区所有板块都能展开收起，收起后彻底收起、标题下一行
小字写仍需关注的重点。

**缺什么**：`Section` 不接受收起态，也不把 `divider` 转给 `SectionHeader`——level 2
标题总带底部分隔线（`border-b pb-md`），正文容器（`flex flex-col gap-md`）无论有没有
子元素都渲染，并与标题之间隔一个 `gap-md`。只清空正文时，分隔线、间距和卡片内边距
都还在。

**垫片位置**：`portals/app/app/(app)/components/collapsible-section.tsx` 的
`COLLAPSED_CLASS`——仅在 `data-collapsed="true"` 时去掉标题容器的 `border-b`/`pb`，
并隐藏最后一个子 `div`（空正文区）。它依赖 DS `Section` 内部「标题容器在前、正文
容器在后」的结构；DS 改了这个结构，垫片会静默失效（收起后重新出现线和空白），不会报错。

**同一处的第二个垫片（2026-09-23）**：DS 标题行是 `items-start`，图标带 `mt-2xs` 下移、操作区
钉在底部（`self-end`）——没有副标题时图标与标题错位，按钮位置随标题高度变化。
`HEADER_ALIGN_CLASS` 让图标、标题块、按钮共用一条中轴（单行时一行居中，两行时跨两行居中），
同样依赖 DS 内部结构。

**收回条件**：DS 的 `Section` 提供收起态（或至少转发 `divider` 且在无子元素时不渲染
正文容器）之后，删掉 `COLLAPSED_CLASS`（DS 若同时提供标题行对齐选项，一并删掉 `HEADER_ALIGN_CLASS`），改用 DS 自己的能力；`CollapsibleSection`
其余部分（切换按钮、收起时的摘要行、默认展开）不受影响。

**2026-10-20 全平台面板补充**：`PanelCard` 同样固定绘制标题虚线与正文容器。
`lib/collapsed-panel.ts` 的 `COLLAPSED_PANEL_CLASS` 共用于逾期承诺与信号分组：
仅当正文的直接 `CollapsibleContent` 关闭时隐藏正文容器、去掉标题虚线和下内距、
去掉卡内段间距。展开时恢复 DS 原样。判断工作台含始终可见的操作区，不应用
整块正文隐藏。DS 提供原生收起态后撤除该垫片。

### TD-035 - 放行仍在产品内按配额池判断，与「配额归平台」的裁定不符

**发现于**：deal batch 0b（2026-09-25）实现 `yucer.advisor.runs` 时。owner 2026-09-24 裁定
（YC-042 §04）：「计量归你，上报；你不做配额管理，你也不知道配额是多少。配额和用量是平台下发的。」

**2026-10-22 裁定与修复**：owner 在平台 #329 明确两个独立业务计数均为
`zero_cost / pool / divisible`、月重置、软限，不新增价格或配额池。
`admitMetric()` 不再读取余额拒绝；既有功能、权限门及 Atlas 模型成本不变。
既有 `report` 上报契约已够用，无需为该债务新增 C2 放行字段。

**验收边界**：代码与回归待本次 PR/CI、生产发布验收后闭环；当前不声称已在产。

## 2026-09-27：「已上报 DS」的更正

TD-023 / TD-024 / TD-025 等条目多次写着「已上报 DS」，DS 14 适配第 5 批复核时查了
`vxture/vxture-design` 的 issue 列表：**这些条目从没开过 issue**（该仓当时只有本方 4 个
无关 issue）。「已上报」只存在于本仓的登记里——正是 `80-liaison/00-index.md` 记下的那个
错误：更正写在写的人会看到的地方，而不是读的人会看到的地方。现已汇总成一个 issue：
[vxture-design#111](https://github.com/vxture/vxture-design/issues/111)（14 项，三类：缺元件、元件缺开关、缺 token），上表所有 DS 相关条目都指向它。

### TD-036 - DS 字号最小档 12px，mockup 的 10.5-11.5px 次级字没有档

**发现于**：DS 14 适配批次 3（2026-09-26）清理手写像素尺寸时。DS 14 的字号阶梯
（`text-body-*` / `text-label-*` / `text-title-*` / `text-overline` / `text-code-*`）
实测最小是 12px（`body-sm` / `label-sm` / `overline` / `code-sm`），12 与 14 之间
也没有档。

**已收回的部分**：`text-[12px]` 与 `text-body-sm` 完全等价，8 个文件里的写法已全部
换成 DS 档（行高随之落到 DS 的 17.8px 节奏，原来继承 14px 正文的 18.9px）。

**仍在的垫片（点名）**：商机 / 客户详情页按 owner 的 mockup 实现的次级字——
`text-[11px]`（17 处）、`text-[11.5px]`（5 处）、`text-[10.5px]`（1 处）、
`text-[13px]`（`action-card.tsx` 结论行，1 处），以及大屏 / 演示的
`text-[0.6rem]`–`text-[0.6875rem]`（8 处）。所在文件：`account-lifecycle`、
`action-card`、`advisor-finding`、`change-history`、`commitment-list`、
`contact-roster`、`deal-panels`、`deal-score-config`、`exit-checks`、
`interaction-timeline`、`line-editor`、`stage-track`、`wallet-share` 与 screens。
mockup 的数字是承重的（owner 2026-09 判：改成近似档即篡改设计），owner 2026-09-24
允许为打磨写自有样式，前提是点名——这里就是点名。

**缺失元素**：一个 11px 左右的 caption 档（元信息、徽标、时间戳一类），以及 13px
的强调正文档。**收回条件**：DS 给出这两档后逐处换成 DS 类，删掉本条。待在批次 5
随 DS 缺口清单一并上报。

### TD-037 - DS 15 顶栏有三处没跟上新档位：产品名、工具箱、头像

**发现于**：DS 15 升级（2026-10-08）上线后，owner 看顶栏：字体明显大、右侧图标太大。
对照 `design-system 15.0.0` 源码与 03-patterns-guide section 7.1 逐件量过。

**根因**：DS 15 把单行控件收成 16/20/24/28/32px、排版收成 `heading-1/2/3` 与
`body` / `label` 角色，但顶栏里三个件仍是旧尺寸：

| 件 | DS 里写死的 | 同一顶栏里其余控件 |
|----|-------------|--------------------|
| `ShellProductTitle`（名称 / 类型） | `text-xl font-semibold`（20px） | 同族 `ShellHeaderTitle` 是 `text-heading-3`（14px） |
| `ShellToolbox`（帮助 / 消息 / 设置） | 20px 图标、28px 点击区 | `ShellIconButton` 24px 按钮、16px 图标 |
| `ShellUserMenu` 的头像 | `size-icon-xl`（32px），放在 24px 的按钮里，溢出 | 按钮 24px |

`ShellLauncher`（DS 自带）同样把 `Icon size="lg"`（24px）塞进 24px 的按钮；yucer 用的是自己的
`DomainLauncher`。2026-10-20 owner 要求恢复协调的 launcher 尺寸，核对 DS `ShellLauncher` 源码后，改为同样显式使用 `Icon size="lg"`（24px）；不再沿用通用按钮默认的 16px。

**已收回的部分（我们自己的用法）**：等级标签从 `StatusBadge size="sm"`（20px）改为
`xs`（16px，DS 12 起这才是"标题旁短角标"）；租户按钮去掉图标（03 section 7.1 与 Figma
都不带）；九宫格图标当时回到默认 16px（2026-10-20 已按 DS 专用 launcher 恢复 24px，见上）。注意 03 section 7.1 与 13.5 的更新记录仍写"等级用
`size="sm"`"，那是 `sm` 还是 16px 时写的，现已过期。

**当前垫片（2026-11-06 owner 更新尺寸）**：Header 所有交互控件统一 32px；图标按钮为
32px；launcher 与 AI 图标为 24px，侧栏开关及工具组图标为 16px。Header 本身高度保持 DS 默认。尺寸使用 DS 的
`control-xl`、`icon-lg` 与 `icon-sm` token；产品名 18px、销售智能体说明 16px，名称、说明与档位均垂直居中；档位角标尺寸保留原规范。
集中在 `components/header-ladder.ts`，登录态与门屏共用：
- `PRODUCT_TITLE_ON_LADDER`：名称 `text-lg`（18px）、类型 `text-base`（16px），档位包装器 `items-center`，与文字垂直居中。
- `HEADER_ICON_CONTROL`：所有图标按钮外容器 32px；launcher 显式 lg 图标，AI 通过 `HEADER_LARGE_ICON` 为 24px；侧栏保留 DS 默认 16px。
- `TOOLBOX_ON_LADDER`：工具箱 border-box 32px、图标 16px；组内 `gap-2xs`（4px），外内距与负外距清零，保留 DS 整组悬停效果。
- `AVATAR_ON_LADDER`：触发按钮 32px，恢复 DS 原生 32px 头像。
- `HEADER_TEXT_CONTROL`、`HEADER_SEARCH_CONTROL`：租户按钮、搜索框为 32px。

右侧搜索 / AI / 工具组 / 头像各组间用 `gap-md`（16px），左侧组内沿用 DS `gap-xs`（8px）。
只改尺寸与布局间距，不改颜色或结构。**收回条件**：DS 组件支持上述统一尺寸后删除对应垫片；
既有 DS 缺口追踪 vxture/vxture-design#111，产品尺寸要求以本次 owner 指令为准。


**2026-11-07 用户面板回归 DS**：已在上游 vxture/vxture-design#113 修复并发布
`design-system 15.0.1`（UI 12.0.0 / tokens 4.0.0）。单行操作与偏好控件统一
32px，偏好行间距 8px，奖章容器 24px、图标 16px；未获得奖章仍显示中性图标，
不再额外降低透明度。产品直接使用 `ShellUserMenu`、`ShellPanelSlots` 和
`ShellPreferencePanel`，移除用户面板内部 CSS 垫片。五个奖章位不虚构已获得状态；
姓名、电话、邮箱由真实登录资料提供，缺失字段不伪造。此修复不核销其余顶栏尺寸垫片。

**2026-11-09 signed-in header follow-up**

Owner requested the public-header interaction treatment for the signed-in tools:
transparent group and button surfaces at rest; DS `accent` / `accent-foreground`
for hover, focus and pressed states. `components/header-controls.module.css`
scopes this adjustment to the existing `ShellHeaderTools`; sizes and tool
behavior stay with the DS. This extends the previous size-only exception.

DS 15.0.1 `ShellSearchBox` concatenates the modifier and key without a separator
and provides no display-label slot. `components/header-search.tsx` keeps that
component and its keyboard handling, hides only its original key hint, and
composes a DS `Kbd` with `Ctrl + K` or `Command + K` (rendered with the Mac
command symbol). Remove the wrapper when the DS offers formatted shortcut labels.

Organization identity source verified in `vxture-platform/vxture-platform`:
`GET /api/me/organization` returns the official `tenantName`, the short
`displayName`, and `logoHash`. `GET /api/me/tenants/:tenantId/logo?v=:hash`
serves member-visible custom logos. The Console `AuthMiddleware` accepts only
its own RP session (cookie or `X-Vxture-Session`), not a product access token.
These APIs and data exist; exposing a bounded product read requires platform
integration work, not locally guessed claims or a cross-product session copy.

The trigger keeps the fixed `buildings` icon. The panel imports the platform's
DS `tenant-default.png` directly (the old local copy differs), using the square
organization shape and platform `TenantAvatar` failure icons: `building-office`
for personal scope and `buildings` for organization scope.

Platform follow-up: [vxture-platform#638](https://github.com/vxture-platform/vxture-platform/issues/638)
requests the supported product presentation channel. Per the owner's fallback
scope, Yucer now consumes the proposed optional `active_org_display_name` and
`active_org_logo_url` from verified claims when present. These are explicitly
pending platform confirmation, not claims advertised by today's IdP. Missing or
blank short names fall back to `active_org_name`; the expanded panel retains the
full name. Missing/invalid logo URLs use the platform DS default. No extra API
call, Console credential, or direct platform database access is introduced.
The local-only dev session accepts `YUCER_DEV_ORG_DISPLAY_NAME` for reviewing
short-name/full-name differences. Production tokens currently use the fallbacks
until the platform releases the presentation fields.

### TD-012 - 2026-11-06 组织凭据复核更正

补充 admin:org 权限后，组织 Dependabot secrets API 确认 `NODE_AUTH_TOKEN`
存在且 visibility=all（更新时间 2026-08-15）。仓库级列表为空不能推断组织级缺失。
原配置引用 `VXTURE_PACKAGES_READ_TOKEN`，任务 41775291990 明确返回该名字的
Secret Not Found；修复为引用现有组织 NODE_AUTH_TOKEN，不读取或复制秘密内容。
这是 Dependabot 命名空间中的 secret，并非假定 Actions secret 可以自动共用。
配置落地后仍需实际 npm 更新任务验证读取私有包成功，尚不提前宣布完全核销。


### TD-012 - 2026-11-06 运行验收完成

PR #583 修正组织 secret 引用，#586 显式保留 npmjs 默认源与 @vxture scoped registry。
Dependabot npm 任务 [42209048119](https://github.com/vxture/vx-agent-yucer/actions/runs/42209048119)
成功，生成 #587–#596 共 10 条更新 PR，达到配置上限。私有包读取 HTTP 200；
主干 CI 42209042178 成功。配合此前成功的日频 sca-watch 42195782176，
本条两条扫描链路均已恢复，关闭。新依赖升级仍需独立兼容性验收，不能视为已合并。


**2026-11-15 G1–G7 复核**：产品图形调整为固定 32px，文字、档位保持；
产品与租户组内固定 8px，工具组恢复 DS 原生固定 4px（移除随 compact 变为 2px 的 gap-2xs）。
恢复 ShellHeaderTools 整组 hover/focus 底色，消息展开保持 accent；右侧组间距直接复用 ShellHeaderActions。
ShellProductTitle 没有 logoSize，使用命名尺寸适配的单处子图形选择器，已在
[vxture-design#111](https://github.com/vxture/vxture-design/issues/111#issuecomment-6906834478) 留痕。
Header 窄屏分行只负责组合布局，覆盖助手使用真实高度；检查清单见
[60-header-groups](../70-workplan/60-header-groups.md)。

### TD-038 - DS 组合操作行缺少统一尺寸参数

**状态：临时绑定，待 DS 补齐。** 2026-11-10，owner 要求业务操作统一为 32px / 24px，同一操作行同高。

DS 15.0.1 的 `FilterBar` 内置 32px `ViewModeSwitch`，但输入框、原生筛选和重置按钮为 24px；它没有统一 size 参数。`TabsList` 固定 28px，内部标签减去 padding 后为 20px。单个 Button 的 `size` 已提供需要的 `xl`/`md`，无需改造。

临时位置：`components/business-controls.tsx` 与 `business-controls.module.css`。组合操作行只通过 DS `--space-control-xl` 绑定高度；图标重置按钮宽度同步。同一包装中的 `ViewHeader` 使用原生 divider/padding，页级动作绑定 32px。`TabsList` 选 DS `h-control-xl`，内标签自然为 24px。颜色、圆角、阴影、交互与字阶不改。业务内显式的小档按钮直接迁移到 DS `md`，页级新建/保存等使用 `xl`。

退出条件：DS `FilterBar` 支持共享尺寸并向输入/筛选/重置/视图切换传递，`TabsList` 支持组高尺寸，`ViewHeader` 支持动作尺寸。届时删除局部尺寸 CSS，包装只保留语义默认值。本条不声明上游已提供上述参数。


2026-11-11 补充（owner 明确要求全局三点操作统一）：`design-ui@12.0.0` 的
`ActionMenu` 内置触发器固定为 `icon-md`（24px）/16px 图标，没有尺寸入口。
复用同一处 `business-controls` 适配器，仅以 `--space-control-xl`（32px）和
`--spacing-icon-md`（20px）绑定触发器和 SVG 的宽高；所有业务 `ActionMenu`
与 `RowActions` 统一经过此入口。菜单项、弹层、焦点、禁用与危险操作二次确认均保留
原 DS 行为。未修改平台或 DS 仓库。退出条件补充：DS `ActionMenu` 支持触发器和
图标尺寸 token 后，删除对应 CSS，直接传 DS 参数。


同日补充（owner 全平台去掉序号列头的 `#`）：DS `DataTable` 将该字符写死，
`DataTableLabels` 暂无 index heading 入口。统一在 `business-controls.DataTable`
保留原序号列与 64px 宽度，只隐藏该表自身的序号表头；位置由选择列、展开列、前导
占位列的原生参数确定，使用直接子代选择器，避免影响嵌套子表。所有 32 个业务文件
通过同一包装；原生 Table 的空表头与权限树自有编号表头直接清空。没有删去序号数据、
选择框、折叠列或操作列。退出条件：DS 增加可空 index heading / label 参数后删除
对应局部可见性 CSS，改用 DS 参数。本条是 owner 明确指定展示要求的暂行适配。


2026-11-13 全平台复查：owner 明确指定常规操作 32px / 12px，少量紧凑操作
24px / 12px，重点按钮可 14px。原组合行规则扩展到同一 CSS module 的根级
`controls` 作用域，由 RootLayout 的 body 引入，覆盖 body 下挂载的 DS Drawer、
DialogForm、ConfirmDestructive 与 Popover。只绑定 DS 单行操作 slot、组合组高和
字阶 token；不遍历全部原生 button，不改变卡片/整行点击的自然高度，多行输入不压高。
`InputGroup` 调整外组，内输入保持 100%，避免原适配只抬高 input 后溢出。

显式约定：`data-control-size="compact"` 为 24px；`preserve` 保留已确认的独立场景
（公开访问状态页 CTA 48px）；常规控件默认为 32px；主新建 xl/default、提交及显式
`data-control-emphasis="primary"` 为 14px。原 md 不再隐含紧凑，防止遗漏的默认档位
在不同页面继续漂移。Tabs 组 32px、内部 24px；SegmentedControl 组 32px，滑块
保留 DS 原生内嵌结构。Checkbox/Radio/Switch 图形、结构触发器、菜单行和大屏空间
折叠手柄按真实语义检查，不强行变为单行按钮。Launcher 条目仍遵守已确认的 40px。

本次未修改 DS 源码，没有复制组件，继续复用 TD-038；退出时还须上游支持产品级
控件密度/字阶策略及 portal 一致传递，再移除根级适配。入口与原生控件分类使用
`pnpm lint:page-surfaces` 反向检查全部 page 和并行 slot；运行检查脚本、逐页清单、
明确例外与验证边界见 `docs/70-workplan/45-page-controls-audit.md`。


2026-11-15 补充：资料创建/编辑页与操作行分开表达字阶。`data-business-form` /
`data-business-fields` 显式标记输入范围，标签绑定 DS body-small / muted-foreground，
输入、选择与正文内容绑定 body / foreground。继续复用 TD-038 的统一 token 适配，
不修改 DS 源码或添加私有字阶；退出条件补充为 DS 支持资料表单的 label/value 字阶策略，
并能对组合字段与 portal 保持一致。筛选与普通按钮仍按原 12px 规则。

2026-11-21 补充：数值输入按 DS body（14px）/foreground/label 字重统一，
显式数值角色 `data-number-role="value"` 同样适用；计算结果 `result` 和单位 `unit`
按 body-small（12px）/muted-foreground/常规字重。组合输入附加区统一为 12px。
只读不等于计算结果，锁定的业务目标仍为主值；不改变统计大数字、错误或超额警示。
此规则在根级覆盖页面及 portal，报价小计/合计、方案合计预览和规划估算共用，
不复制 DS 组件，继续沿用 TD-038 的退出条件。

2026-11-18 补充：有实际批量、比较或定价分析用途的清单可用
`business-controls.DataTable` 的 `compactSelection` 合并序号与勾选。
当前 DS 没有合并入口，暂用公开 `columns` 渲染 DS Checkbox；宽度使用原生
64px 表格列 token。仅表格普通单元格代理到本行复选框；链接、菜单、文本
选择及展开型表格保留原交互。退出条件：DS DataTable 提供共用的序号/勾选
槽位及可选的普通行点击行为，届时移除产品适配和对应样式。


### TD-039 - DS Progress 缺少语义颜色和多档节点接口

2026-11-12 owner 要求区域进度区分保底、正式目标和挑战。当前 ProgressProps 仅继承
Radix Root，指标填充固定 bg-primary，没有 tone / indicatorClassName / milestones。
临时绑定位置为 `components/attainment-progress-bar.tsx`：保留原生 Progress 的轨道、
填充、动画及无障碍，单处子元素选择器将业务档位映射到 DS warning / info / primary /
success；刻度只按真实目标金额定位，分隔线与间距使用 DS token，不复制进度组件。
退出条件：DS 提供指标语气与多档节点 API 后删除子元素选择器及本地节点组合，
直接使用正式 API。本次未修改平台或 DS 源码，不声称上游已经提供这些接口。


### TD-040 - 智能助手框架组合与表面变体

2026-11-15 按 owner 提供的智能助手设计规范 v1.0 实施。DS 15.6.1 缺少 Header
border-only、ShellDock surface-3/工作区全屏及统一助手组合契约，已提交
[vxture-design#144](https://github.com/vxture/vxture-design/issues/144)。

临时绑定位置：components 下 assistant-panel、assistant-conversation、
assistant-interaction、workspace-insets.module.css 和 AppShell 的 DS props。
只组合已有 DS Header/ShellDock、DropdownMenu、Collapsible、Textarea、Card、
DialogForm、ConfirmDestructive，使用公开 T2 token；不复制演示 CSS 和依赖源码。
Robot 暂从已安装同源 Phosphor 导入，不自绘图形。

退出条件：上游提供公开 API 后删除局部表面和消息输入组合，改为共享助手组件。
业务对象、风险与权限绑定仍归聿策所有。验收矩阵与服务端明确后续项见
[55-assistant-design-v1](../70-workplan/55-assistant-design-v1.md)。

### TD-041 - 小聿安全 Markdown 内容渲染

2026-11-25 核对安装的 design-ui 12.5.1，公开声明没有 Markdown／RichText／Prose 组件。
已提出 [vxture-design#150](https://github.com/vxture/vxture-design/issues/150)。
临时位置：`components/xiaoyu-markdown.tsx` 及同名 CSS module，组合 react-markdown、remark-gfm
和 DS Table；字体、颜色、间距使用 DS class/token，不复制 DS 源码，不添加本地设计 token。
原始 HTML、危险链接、远程图片及自定义样式不渲染。业务引用可见文字另行解析，链接目标仍保留内部键。
退出条件：DS 提供安全富内容组件后替换本地渲染组合，保留业务引用解析与授权边界。


### TD-042 — FW 整页外壳与已批准业务 Header 的适配边界

2027-01-02 DS/FW 融合F02，固定官方 FW2.4.0。现 ProductShellPage 的 Launcher 标签／描述只支持
字符串、工具区固定语言／全屏，与本产品已批准的五域指标明细、帮助／消息／设置、助手待办数和
并行原生表单编排不相同；标准scope需F03的正式租户协议。直接套模板会移除现有能力。
暂保留 AppShell 的 DS ShellViewport／Header slot 组合，通用偏好、首屏脚本、工具、导航和页面
模板均接正式 FW 导出，不 fork 源码、不复制样式、不以此宣称标准整页替换完成。

退出条件：FW公开整页组合可保留业务指标明细和可配置工具编排，且Yucer正式scope协议就绪，
经过五域／窄屏／键盘／草稿存续验证后替换相应产品组合。产品领域布局与数据服务仍由Yucer维护。
相关实施与准确验收状态见[195](../70-workplan/195-ds-framework-foundation-upgrade.md)。


### TD-043 — FW 身份协议与产品单会话调度的兼容适配

2027-01-02 F03，官方FW Server2.4.0的BoundOidcClient已接登录准备、回调交换、验证和续期，
本地同类OIDC实现已删除。整页BoundPlaneApp／RegisteredPlaneApp默认采用被动central检查与token到期续期；
Yucer还需明确前台活动、强制组织context刷新、原Redis字段／撤销索引，以及状态与context的fenced write。
直接替换整页默认会话会丢掉现有语义或引入第二写入者，故保留产品唯一login-state／store调度，
由正式OIDC host提供已验证协议结果。退出导航继续用可信注册配置，避免discovery故障阻止用户退出。
这是已记录的产品适配，不把协议接入写成整页会话host全量替换，也不复制FW协议或保留失败fallback。

退出条件：FW正式整页host端口能够表达前台／后台活动、组织context同步和既有Redis写入围栏，
或有经验证且保留草稿／撤销语义的单一路径迁移方案，再收敛保留的调度组合。
必须重验单次state、并发续期、跨workspace旧请求拒绝、暂时不可用恢复、退出与迟到回调；
真实多身份生产条件不足仍单列194／AI-R04。验证与实际阶段见[195 §12](../70-workplan/195-ds-framework-foundation-upgrade.md#12-f03-正式-oidc-协议-host-与原会话兼容验证)。
