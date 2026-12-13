# 187 AI05-D 异常计量与端到端对账

更新：2026-12-13，America/Los_Angeles。用户批准本批两仓固定只读诊断、独立审查及正常PR／CI／合并。
承接[186取消恢复](186-ai05c-cancellation-observability.md)与[183后续批次](183-xiaoyu-acceptance-followup-batches.md)。
AI05-C五项当前单账号只读范围、最终独审及文档PR898／精确main dca199f2检查完成。
生产Yucer v0.1.182／693d8ace、Atlas v0.10.5／076f87ac；本批未发布应用。
两仓固定诊断各dispatch一次／attempt1，经stonesmoker本人production审批后均成功执行并清理。
四条成功用量与费率复算通过；四条精确时间回链失败，取消usage保持unknown，D全批未结案。

## 本批五项与进度

| 编号 | 交付 | 当前证据 | 状态 |
| --- | --- | --- | --- |
| D01 | 固定五调用基线、异常矩阵与C样本身份 | 原五调用32428tokens／525757microCredit保留；矩阵列出成功、取消、传输重试、fallback、部分失败、丢响应、回放及取整；两次后台记忆身份按源码派生精确匹配 | 基线／矩阵通过，不代表全部异常场景通过 |
| D02 | 正常运营读取；必要时固定范围只读诊断 | Opera原运营登录恢复，固定task读到5条且已到末尾；缺失原始事实的两仓诊断已获授权、独审并正常合并；本机Docker及正确角色SQL通过 | 通过：精确主干／production本人审批／各一次固定生产查询及清理均完成 |
| D03 | 优先复用既有样本，避免重复收费 | C的三次前台调用及两次后台记忆共5条已关联；本批新模型发送0次、业务写入0次 | 样本复用进行中；其他必验异常场景仍未通过，未追加收费探针 |
| D04 | 四维token、费率、取整与回执逐项对账 | 两次前台成功13286tokens＋两次后台记忆6014＝19300；原始四维、绑定费率、幂等与商业回执已读回，成功部分656062microCredit；四条ID匹配而精确时间回链失败 | 四条成功四维／费率／换算及wholeDue对应回执通过；精确时间回链失败、取消unknown，完整结转未核实 |
| D05 | 独立差异审查与结案 | D专属独审通过，新增9项PG反例、4项清理退出码及触发器漂移反例通过；两仓PR及精确主干原门、实际Sonar均通过；工程与必验矩阵独审通过 | 工程独审通过；生产固定样本差异已冻结并通过最终独审；本次文档检查收尾中，全矩阵未完成 |

## 正常运营页面已核事实

固定原task32d80b0b，仅通过正常Opera `/ops/logs` 的任务筛选与“复制该行”读取；
模型deepseek-v4-flash／provider deepseek，结果为四条success和一条CLIENT_ABORTED error。
任务筛选已到末尾，没有点击模型自检、计量重放或业务保存。

| 请求用途 | 入／出tokens | 合计 | 解释边界 |
| --- | --- | --- | --- |
| 首次前台成功 | 5325／1346 | 6671 | 首次取消样本提前完成的无结论记录保留 |
| 首次成功后记忆提取 | 2770／1 | 2771 | memoryRoot和首个model调用键经源码两层SHA256派生，与复制的请求键精确相同 |
| 实际在途取消 | 页面显示0／0 | unknown | 取消轮次没有provider usage；页面零值不能证明底层列为0、免费或已结算 |
| 明确恢复前台成功 | 6414／201 | 6615 | 新request／logical／attempt，与旧停止独立 |
| 恢复成功后记忆提取 | 3242／1 | 3243 | 同样精确匹配revision9的memory调用键，单独计入 |

成功部分input17751／output1549／total19300，包含后台记忆，不能只用前台13286作为任务总量。
计量汇总页也显示5次／错误1次、同组数字；但该汇总复制行不含taskId，不能仅凭数字相等证明其作用域。
日志本身的固定task筛选和五个精确请求键是本次关联依据。页面展示时间并非本机时区，不混减时间计算延迟。

## 固定只读诊断与授权后工程进展

用户已明确批准本批文件、独立只读审查、提交／推送／PR／原CI及正常合并，并批准两仓各一次固定只读生产诊断。
不重复索取这些范围授权；实际production闸门仍由owner本人在GitHub操作，代理不代批。
现有文件：

| 仓库 | 候选文件 | 读取内容 |
| --- | --- | --- |
| Atlas `vxture-foundation/vxture-atlas` | `.github/workflows/ai05d-metering-diagnostic.yml`、`scripts/ops/ai05d-fixed-metering-readonly.sh` | 固定task、tenant／workspace／product、时间窗与五个request；usage_source、NULL用量、缓存拆分、billed字段与已跟踪attempt终态 |
| 平台 `vxture-platform/vxture-platform` | `.github/workflows/ai05d-metering-diagnostic.yml`、`deploy/scripts/43-diagnose-ai05d-metering-readonly.sh` | 同五个request的原始四维、费率窗口／作用域、精确转换、幂等／raw及商业回执、全精度与仅ID回链对照 |

Atlas另在原`check-workflows.mjs`允许表登记一行，严格限定新工作流为dispatch-only。
原守卫确实先拒绝未登记工作流；保留失败记录，未删检查或扩大触发器。
独审发现Atlas临时目录清理失败可能吞掉退出码，已修复并通过四项正反例；远端清理失败保持非零。

| 仓库 | PR／精确审查head | 正常合并main／原CI | 当前状态 |
| --- | --- | --- | --- |
| Atlas `vxture-foundation/vxture-atlas` | PR158／88112bbae09f4c6525e0c55cffe025c41816c30c | 400b3aa529b2122582a3e48bec69e6ae32c6fa5a／49088505245 | PR及精确main五必需检查、实际Sonar通过；合并tree与审查head相同 |
| 平台 `vxture-platform/vxture-platform` | PR795／aee0fe6f39fa39c17db18b80ca5259084f57dd6e | cecdeee3f663b6d2d7030c10cd3b7081a3714305／49087830596 | PR及精确main五必需检查、实际Sonar通过；合并tree与审查head相同 |

两仓在核对main未移动、完整CI／实际Sonar通过、required reviewer仍为stonesmoker后，各dispatch一次：

| 仓库 | 固定诊断运行 | 精确SHA | 当前执行状态 |
| --- | --- | --- | --- |
| 平台 `vxture-platform/vxture-platform` | [49089186745](https://github.com/vxture-platform/vxture-platform/actions/runs/49089186745) | cecdeee3f663b6d2d7030c10cd3b7081a3714305 | success／attempt1，production由stonesmoker本人批准，查询及清理通过 |
| Atlas `vxture-foundation/vxture-atlas` | [49089213218](https://github.com/vxture-foundation/vxture-atlas/actions/runs/49089213218) | 400b3aa529b2122582a3e48bec69e6ae32c6fa5a | success／attempt1，production由stonesmoker本人批准，查询及清理通过 |

已通过GitHub approvals只读记录核实：两次production审批均为stonesmoker本人approved。
代理审批次数0；每仓dispatch计数1／attempt1，查询与清理步骤success；未重跑或再次dispatch。
没有应用release/tag/deploy，生产应用仍为文首版本。

两工作流仅workflow_dispatch，固定expected_sha核验main，contents:read，保留production本人审批。
查询BEGIN READ ONLY、短statement／lock timeout、最后ROLLBACK；无任意SQL、任务或URL参数。
Atlas只用现有atlas_svc，通过现有数据库容器读取；认证失败即拒绝，不降到postgres数据库owner，
不改HBA或角色。平台只用reporting_ro，无owner兜底；不改旧五调用诊断文件，也不复用已耗尽授权。
两仓都只暂存本run／attempt文件并清理，不覆盖部署目录，不发模型，不重放计量，不发布应用。
不输出prompt／回答、原始异常、访问URL、headers、厂商回执正文或凭据。

本地17项PG18.6实际查询验证通过：缺失仍为NULL／空、固定五键顺序、四维与费率复算、
精确微秒回链与毫秒截断反例、取消unknown、错角色拒绝、费率窗口、微credit向下取整、
重复raw／Atlas记录显式暴露、错租户／空间过滤、只读写入拒绝与两脚本额外参数拒绝。
使用按精确DDL相关列构造的隔离fixture，不能当作全量DDL或真实生产数据验收；本地数据库已停止。
两份YAML与嵌入shell、固定SQL允许列表及gitleaks通过；这组本地静态校验本身不证明远端认证／执行。
生产完整外壳与认证结果另据本批实际运行，不能倒推当时本地静态验证覆盖了它们。

本机Docker Desktop引擎冻结后通过官方stop/start恢复，未reset／prune或改配置、卷。
官方PG18镜像与现有Atlas v0.10.5镜像通过逐层摘要校验后由官方Docker加载。
仅internal网络、无公开端口／生产凭据／供应商调用；两份精确SQL在容器PG中以各自正确角色执行，
现有Atlas镜像加全量DDL及无外连fixture实际启动，healthz200、readyz200且status=ready。
初次启动竞态与空配置ready受阻记录保留；补齐既有fixture后的成功不抹去旧失败。
全部本批容器与internal网络清理成功。镜像未改动，不生成另一份应用镜像。
完整脚本外壳依赖生产固定容器、socket认证及reporting_ro环境文件；本地仅验证提取后的精确SQL和应用镜像，
不能据此宣称完整远端外壳、生产认证或生产记录已验证。

Atlas Node24.12.0／pnpm11.21.0 frozen依赖与锁文件不变：1785项service测试通过、10项条件DB跳过，
类型／lint／build及十项guardrail通过；原audit四维含12守卫突变、12service突变、1554断言及4平台声明检查，
无finding／unreadable。真实Docker查询与17项PGfixture、独审9项反例分别记录，不能把条件跳过算通过。

## 固定五条生产结果与差异

两个完整脚本外壳、生产既有角色认证、精确source SHA／脚本摘要与只读事务守卫均随实际run成功；
Atlas使用atlas_svc，平台reporting_ro，查询输出readOnly=true、固定平台scopeMatched=true、Atlas taskScopedRecordCount=5。
未降为owner，未改HBA／角色／配置；各一次运行和清理success不能替代下列计量结果判断。

| 顺序／用途 | Atlas输入总量／输出 | 平台非缓存输入／缓存读／缓存写 | microCredit复算 | wholeDue／商业事件 | 精确时间回链 |
| --- | --- | --- | --- | --- | --- |
| 1 首次前台成功 | 5325／1346 | 4941／384／0 | 344420 | 1／1，回执及pool覆盖1一致 | 失败；仅ID匹配 |
| 2 首次成功后记忆 | 2770／1 | 1746／1024／0 | 59015 | 0／0，没有商业事件符合当前wholeDue | 失败；仅ID匹配 |
| 3 在途取消 | NULL／NULL | 平台无raw／幂等记录 | unknown | 无commercial事件；wholeDue为NULL | 不适用，无原始事实 |
| 4 恢复前台成功 | 6414／201 | 6030／384／0 | 228054 | 0／0，没有商业事件符合当前wholeDue | 失败；仅ID匹配 |
| 5 恢复成功后记忆 | 3242／1 | 682／2560／0 | 24573 | 0／0，没有商业事件符合当前wholeDue | 失败；仅ID匹配 |

四条成功input含缓存17751、output1549、total19300，与Opera正常固定task及Yucer前台合计一致。
平台四维非缓存input13399／output1549／cacheRead4352／cacheWrite0，相加19300；无重复计入缓存。
Atlas cacheWrite原始NULL保持，不改原回执；按已发布splitUsage空值默认0比较平台维度。
每条raw唯一、幂等attempt_count=1、attempt_index=0，raw与幂等换算值相同，无本固定范围内重复记录。

绑定的不可变rate四条均存在，生效时间窗及provider／model作用域匹配：
input33333、output133333、cacheRead667、cacheWrite33333 microCredit／1000tokens；无额外计费单位。
按四维整数乘价之和除1000向下取整，逐条344420＋59015＋228054＋24573＝656062microCredit。
这是成功部分已确认的0.656062 Credit，不包括unknown取消费用；不是供应商货币账单，也不是全任务最终费用结案。
Atlas billedAmount在本路径计数单位为token，四条分别6671／2771／6615／3243，不能直接与Credit比较。

首条wholeDue=1，平台商业幂等回执、唯一ai.credit事件、反向关联和pool实际覆盖均为1；Atlas也有商业回执标志。
其余成功wholeDue=0、商业事件／回执为空，与仅推进小数结转的契约相符。
首条自身344420micro仍产生1整数Credit，与共享workspace×product的先前结转相容；
查询没有读前态和完整空间流水，不能独立证明跨阈值因果、宣称多扣或把0.656062和1的差直接当误差。

### 关联缺陷与根因边界

四条成功均rawBacklinkPresent=true、rawFactCount=1、rawIdOnlyMatches=true，
但rawBacklinkMatches=false：按ID＋完整created_at复合条件无法回到原始行。
这是实际生产观测的关联缺陷；原始事实、当前四维换算和首条商业事件仍存在，不能据此推断财损。
已读源码`token-usage.service.ts`的INSERT RETURNING created_at经JavaScript Date再回填，
本地真实PG反例复现微秒被截断后精确join失败。当前生产输出未包含回链两端created_at，
因此微秒根因是源码／本地复现的归因，不能写成“直接测得生产两端微秒差”。
本批未修生产代码、回填历史关联或重放计量；该缺陷进入下面的独立修正包。

### 取消与日志遮罩

取消条usageSource=absent、cancelledBy=client、status=error，input／output／total／两缓存／billedAmount均NULL；
生命周期为原attempt580c242e的aborted。平台固定范围没有raw、幂等或商业事件；
可说“尚无此请求的平台计量事实”，不能说“供应商未计算／免费／最终已结算”。供应商ACK仍unknown。
两个成功前台的原transport attempt均succeeded；两记忆没有lifecycle行，输出原样保留，不补造事件。

GitHub自动遮罩影响Atlas ordinal2请求键中段以及ordinal5 startedAt秒字段，原日志／JSON含`***`并完整保留。
第二条按固定SQL的ordinal、原已知请求键、正常Opera精确ID及平台完整请求键关联，
不能宣称Atlas遮罩键已逐字读回；第五条遮罩时间不恢复、不参与延迟计算。没有为绕过遮罩重跑诊断。

### 后续修正与补验工作包（仍属D，未自动扩大授权）

1. D04关联修正：在平台候选中保留数据库timestamp全文精度写回；用真实PG验证末尾微秒非000、毫秒对齐、
   正常新写与幂等恢复，默认只修后续写入。历史回填单独准备范围，不修改append-only原始事实、不重复扣费。
   本批只读授权不涵盖此应用修正；先准备具体差异／验证，再按平台G6取得该修正授权。
2. D03隔离异常补验：以实际服务及PG验证传输重试、fallback、已报告部分用量、丢响应／同键重放、
   取整与结转阈值，按logical／transport／report／commercial层记录。纯本地反例不标作生产验收。
3. D03／04必要真实样本：先复用可授权的既有记录；仍缺的生产证据逐项固定对象、调用上限、费用和停止条件，
   另取具体范围，不在生产盲目故障注入、自动重放或新发模型。没有明确调整原必验范围前，不将其改成递延。
4. D05最终独审与E05：固定样本独审、缺陷修正和原矩阵逐项证据分别通过后，才可评估全D与父批结案；
   AI06的六项真实身份／beta递延和B性能缺口继续保留。

## 必验异常矩阵与未完成项

| 场景 | 已有生产样本 | 当前缺项 |
| --- | --- | --- |
| 正常成功／后台记忆 | 2前台成功＋2记忆，共19300tokens；旧五调用基线保留 | 四维／费率／换算及wholeDue对应商业回执已核；精确时间关联缺陷未修 |
| 实际在途取消 | Yucer interrupted、Atlas aborted、无后续调度 | NULL／absent及平台无raw事实已读回；供应商ACK仍unknown，不能由传输取消推断 |
| 传输重试 | 固定五条未观察到此样本 | 实际logical／transport身份及重复上报对账 |
| 备用模型／provider | 五条均为同一provider／model | fallback多attempt各自用量与最终扣费证据 |
| 部分失败／已报告部分用量 | 取消unknown不能替代partial usage | 已知部分维度及失败计量事实 |
| 丢响应／同键回放 | 本批没有重放计量 | 同键恢复后事实唯一、无重复扣减证据 |
| 小数取整／结转边界 | 首条生产wholeDue1／商业事件1；本地整数计算反例 | 实际跨结转阈值及完整因果轨迹，不能用单次micro复算替代 |

上述后五类仍为必验未完成项。固定样本独审通过，仍未授权缩小D退出标准。
当前不得新增收费探针、故障注入或计量重放；按上述工作包准备下一具体范围。

## 当前证据与剩余范围

持久私有证据根`/Users/stonesmoker/.codex/ai05d-evidence-20261213/`；
原临时检出元数据／依赖消失后已迁至持久目录并核验指纹，不依赖失效的旧临时路径。
Atlas检出`/Users/stonesmoker/.codex/worktrees/ai05d-atlas-reconciliation/vxture-atlas`；
平台检出`/Users/stonesmoker/.codex/worktrees/ai05d-platform-reconciliation/vxture-platform`；
Yucer文档检出`/Users/stonesmoker/.codex/worktrees/ai05d-yucer-reconciliation/yucer`。

关键回执：
`D02-opera-fixed-task-readback.json`、`D01-memory-call-identity-proof.json`、
`fixed-query-realpg-validation.json`、`workflow-static-validation.json`、`source-snapshot/manifest.json`、
`local-docker-verification.json`、`atlas-reviewed-local-gates.json`、两仓`*-main-identity.json`及`*-main-gates-current.json`。
独立回执`independent-review/D-diagnostic-applied-files-review.json`（28dc44bafd43f2f1220a173c749d96f91c8f0064345c3d627e4a3c6a669c7cb2）
及`D-durable-source-identity-addendum.json`（7bcf61a90a042431439b946245345bbe46a72dfc72054366abf26a72f6093a0e）。
候选/source均记录指纹；源码快照12份Git blob已核对内容SHA。本地工程通过不等于生产对账通过。
工程与必验矩阵复核`independent-review/D-engineering-ready-and-mandatory-matrix-review.json`
SHA256为aca66d5c37d249f8fd4809e89f7c5ab06b4fbe90c76cb1ebe3cee4d6f981cac0；
两仓`*-production-diagnostic-dispatch.json`及`*-production-diagnostic-owner-gate.json`保留唯一dispatch和审批前waiting历史。
`production-results/`保存两仓原始run日志、`*-run-evidence.json`（本人审批／精确SHA／attempt1／清理）、
`*-fixed-result.json`及`fixed-production-reconciliation.json`；`reconcile-fixed-production.py`仅本地复算，无外部调用。
原始记录不修改遮罩，复算派生输出明确NULL默认值／身份映射／精确时间关联缺陷及完整结转证据边界。
固定样本最终差异独审`independent-review/D-production-fixed-sample-differences-review.json`，
SHA256为ab5b7c900c105f161483490d5933a80f9da0c753410f890ad984cc5c305f38fa：
两次本人审批／精确源／attempt1／完整外壳／原结果日志与JSON／独立整数复算均核对，
确认四条关联缺陷及取消unknown；D05仅固定样本差异审查完成，不表示全D或父批通过。

已完成AI-00审计、AI-01至04共54项能力任务、AI05-A六项／B五项／C五项当前范围。
D五项仍执行中，E05父批结案待D；AI06六项真实多成员／空间／租户与beta继续递延。
供应商停止确认、取消usage和平台计量是否一致分别判断；未经原始对账不宣称零费用或结案。
其他必验异常场景当前仍未覆盖，不能因复用的五条记录核对通过而自动缩小矩阵。
