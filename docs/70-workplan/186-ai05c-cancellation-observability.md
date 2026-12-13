# 186 AI05-C 在途取消、恢复与调用观测

更新：2026-12-12，America/Los_Angeles。承接[183后续批次](183-xiaoyu-acceptance-followup-batches.md)
与[185成果续接](185-ai05b-result-continuity.md)。用户要求继续划分下一批，既有全流程推进授权仍有效。
用户于2026-12-12批准推进。C02两仓工程改造已正常合并并上线，C01正常入口与调用身份读回已核；
C03首次发送提前完成的无结论记录保留；用户另行批准的一个取消样本已实际停止，
C05一次明确恢复成功且全刷新后保留。C01至05当前限定范围证据及最终独立审查通过；
文档按原PR／精确主干检查收尾，不额外发布应用。
供应商停止确认与取消用量均为unknown，平台账本对账留给D；生产业务写入0次。

## 当前检查点：真实取消与恢复及最终独审通过

| 项目 | 已核实结果 | 边界 |
| --- | --- | --- |
| Yucer代码与检查 | PR897正常合并main693d8ace；精确PR／main六项必需检查通过，真实数据库652项／0跳过；最终本机构建88页 | PR Sonar OK，覆盖92.1%，26项维护提示；主干Sonar仍ERROR，原5个BUG／10个VULNERABILITY逐键不变，失败条件相同，覆盖91.0%升至91.1% |
| Atlas代码与检查 | PR156正常合并main076f87ac；精确PR／main五项必需检查及Sonar通过；最终精确PR镜像在CI内部网络及PG18中实际启动，healthz／readyz通过且清理完成 | 私有Sonar项目public API404，不冒称直接API分析读回；早期拉取失败证据保留 |
| 独立审查 | 用户明确授权的审查发现1项P1与3项P2，均修正并复审关闭；最终182项定向／196项影响回归及类型通过 | 工程审查及隔离反例不替代真实供应商验收 |
| Atlas生产 | release49000148477生成v0.10.5／076f87ac；owner本人批准deploy49000167126，主机health200与readiness ready各两次；本人批准只读49003545353，实际容器digest30955137与已独立核验的manifest／config一致 | 原部署verify只输出provenance present，不打印完整health JSON；本机tailnet读取超时，未冒称独立完整health JSON读回 |
| 配套数据库 | Atlas14：本人批准48986557681成功，列权限115／115；Yucer0150：本人批准49000183205成功，1 applied／150 already recorded | 不改变旧turn终态触发器、原授权规则或业务数据 |
| Yucer生产 | v0.1.182／693d8ace，独立build49000713275／1与本人批准deploy49003840027／1成功；审批后同artifact／tag／SHA复核通过、按digest启动、两次health200；独立公网身份及buildTime匹配 | GitHub日志掩码遮盖部分manifest／config字符串，不能称日志完整展示；原始registry字节另行独立核验 |
| Yucer精确镜像 | manifest97a87f39／configd4f58d5f；10层、12个blob、87142400字节归档完整校验；官方Docker29.10.1导入、原验证器内部网络隔离启动和两次health通过；容器／网络／任务配置删除、owned-image CLEAN | 首次docker pull180秒超时未创建容器／网络，失败保留；未重建镜像、未改daemon或剪除共享缓存 |
| 镜像扫描 | Yucer配置HIGH／CRITICAL，实际SARIF0条；Atlas实际41条：26 MEDIUM／12 LOW／3 UNKNOWN，较v0.10.4新增4个libc6的CVE／包组合（1 MEDIUM／3 UNKNOWN），HIGH／CRITICAL为0 | 原report-only政策保留；不把7个仅版本变化的组合称作新增漏洞，不宣称全面无漏洞或其他等级已被排除 |
| 真实取消 | 首次提前完成记录保留；用户批准额外一个样本后，精确在途attempt经一次停止，Yucer interrupted、Atlas aborted，原成功答复保留，无后续模型／工具事件 | 供应商remoteStopAcknowledged与取消usage均unknown；不宣称供应商停算或零费用，D尚待对账 |
| 明确恢复 | 原task内新request／logical／attempt成功，cancelRequestId为空；全刷新恢复原答复和新答复，三turn／五message，无自动重发及业务动作 | C05最终独立审查通过，文档按原PR／精确主干检查收尾；本次只读样本没有旧grant，授权负例沿用隔离测试，不冒充多身份生产验收 |

原始上限为一次取消加一次明确恢复；首次提前完成后，用户明确批准额外一个取消样本。
额外发送1次、停止1次、原恢复发送1次均已用完，不再追加模型请求；每轮240000ms／40000tokens／64calls预算不变。
实际停止前已观察精确attempt的adapter_fetch_started且上游仍running；首次提前结束仍保留无结论，不追认为通过。
供应商停止确认保持unknown，不把传输中断或无usage记作远端已停止或零费用。
DS17.1.0／UI14.1.0／tokens6.0.0及依赖锁未变，平台仓不修改或发布。

正常登录后只读核对：Accounts显示Stone Smoker；控制台原Ruyin Studio／default workspace的
Yucer Business订阅为2026/11/11至2026/12/11、已过期，业务工作台Yucer入口禁用；
Yucer首页及重新检查均显示尚未开通。不同组织显示名称不足以证明tenant ID变化。
代理未点击续订、未改变订阅或费用，也未创建替代测试空间；用户随后确认恢复，正常Yucer页面
已读回Ruyin Studio／default workspace。原阻塞证据为C01-normal-session-subscription-expired.json。

私有证据根/private/tmp/yucer-ai05-C-20261212/，关键回执：
code-review/independent-final-review.json；evidence/code-review/release-preparation-readonly-review.json；
evidence/code-review/v182-official-load-review.json；production-promotion-v182/及
release-verification-v182/ai05-runtime-693d8ace-648b0721/isolated-runtime-verification.json。
这些路径是私有验收证据位置，不是仓库内公开业务资料。

## 历史首次样本：提前完成，取消无结论

原空间恢复后，正常UI只点击一次发送，2026-12-12 19:05:48.345 UTC。
原task32d80b0b／request78d95e8a／turnd598e250，logical9ff7b540与attempt e9ea7d23精确关联。
首次运行读取为running／sequence2，只有preflight及turn_started、上游尚不可读。
持久上游事件显示adapter_fetch_started19:06:53.466563至provider_returned19:07:01.538751，
约8.072秒；代理下一次分步核对已到19:08:41.467，未观察到合资格的在途窗口，没有点击停止。
Yucer sidecar19:07:11.998成功终结、turn19:07:12.050成功、原完整答复保留，cancelRequestId为空。

本次是观测窗口错过，不能据此判断取消成功或失败。当时C03记无结论、不自动重发，C04取消行为及
C05取消后恢复前置未满足、恢复额度未用。持久主调用prompt5325／completion1346／total6671，
未截断、toolRounds0、calls／drafts／references／steps／receipts／grants均空。
独立post-commit memory调用尚未枚举，不把6671tokens解释为同task所有调用总量或账单。
供应商remoteStopAcknowledged仍为unknown；本轮未尝试停止，不作远端取消或零费用断言。
证据C03-first-sample-inconclusive.json来自正常UI及同owner JSON页面的只读读取。

随后准备并独立审查连续DOM观测与精确条件下的一次停止：绑定原task和新request，实时上游running且
最新阶段adapter_fetch_started时复核相同attempt，再点击一次；终态或未知点击不重试。
循环每次以50秒为边界，总360秒／900次读取，原模型预算不变；边界在两次UI操作之间检查，
单个等待中的UI调用可能延长实际耗时，不宣称可中断的硬50秒计时器。
该方案准备时额外样本尚未授权；用户随后明确批准，实际执行结果如下，未自动扩大原上限。

## 批准的额外取消与原额度恢复：当前生产结果

用户明确批准额外一个只读取消样本，原一个恢复额度保留；授权回执与原方案／控制器指纹已冻结。
同一原task32d80b0b，额外正常发送1次、停止按钮点击1次；连续观测读取754次，未超过900次上限。
停止前正常UI精确显示request f471227c、logical bd9c947c、attempt580c242e，
上游running且最新阶段adapter_fetch_started；没有通过后台fetch或直接写接口触发停止。
最初折叠运行详情无法匹配时只展开该正常UI再继续，未增加发送或停止次数。

| 层次 | 已核实结果 | 明确边界 |
| --- | --- | --- |
| 控制与Yucer | stop_requested 2026-12-13 04:58:36.655216 UTC；stop_observed 04:58:37.475530；transport aborted 04:58:37.498310；sidecar／turn均interrupted，cancel e16b0fe1，assistantMessageId为空 | 服务端事件序号1至7连续；停止请求落定至worker观察820.314ms，不混减浏览器时钟 |
| Atlas／adapter | 同attempt在04:58:33.435838 adapter_fetch_started，04:58:37.590963 aborted；provider deepseek／model deepseek-v4-flash／providerAttempt0 | Atlas事件1至4连续；这是派发后传输／adapter链路停止证据，供应商停算确认仍unknown |
| 旧结果与后续 | 原成功turn d598e250及2222字答复保留；取消turn70bbaf99无答复，calls0、toolRounds0，无取消后新模型／工具事件，执行steps／receipts／grants为空 | 仅覆盖已观测取消轮次，不声称已枚举tenant后台全部独立调用；未回滚或重复A／B业务动作 |
| 用量 | 取消轮次没有provider usage，原始totalTokens标量0按unknown解释；首轮成功主调用6671tokens | unknown不等于零费用、无reservation或已结算；独立post-commit memory不并入主轮次，平台账本待D核对 |
| 明确恢复 | 仅一次正常发送，新request dcf68ed8／turn c425f429／logical d7fccd47／attempt84a44971；Yucer及Atlas succeeded，cancelRequestId为空，05:03:49.598 UTC终结 | 新请求不复用旧停止身份；恢复prompt6414＋completion201＝6615tokens，只是前台主调用用量，不是task总账单 |
| 刷新与持久化 | task revision9、checkpoint lastSeq5，三turn／五message；原答复和新341字答复同时保留，全刷新后恢复完成、输入可用，无运行中请求 | automaticModelRetry=false、automaticBusinessSubmit=false；页面短暂“正在恢复任务”最终正常完成，不把瞬态当永久故障 |

证据C03-extra-sample-owner-authorization.json、C03-C04-authorized-stop-evidence.json、
C05-recovery-final-evidence.json按前后指纹关联。后者为正常CUA页面观测摘要转录，不冒充原始服务日志。
额外取消和原恢复额度均耗尽；本批不再发模型、不追加业务写入、不复用旧平台诊断授权。
最终独审C03-C05-final-scoped-review.json（f8d20ed9）通过，20份指纹匹配；
当前只读取消／恢复范围C01至05证据通过，五份台账按原PR／精确主干检查收尾。
供应商ACK／取消用量unknown是已明确分类的C边界，
不因此追认D计量通过，也不删去首次取消无结论、早期CI／镜像拉取及历史Sonar失败。

## 本批目标与历史调查基线

以下调查基线记录本批实现前的状态；当前发布与未验项以文首检查点为准。

用户可以明确停止当前AI轮次，看到“已请求停止”与实际终态的区别；停止后不再发起后续模型或工具，
原结果与用量可追溯，后续继续使用新请求键且不恢复旧授权。普通板块切换继续保留后台任务。
取消完成、供应商是否实际停止、用量是否完整分别判断。

| 项目 | 当前核验 | 仍待核验 |
| --- | --- | --- |
| Yucer主干 | e5ecaed455e260df838b367183aa0924cae3cb88，PR890文档收尾完成；应用树与生产相同 | C02实现候选待完整工程门 |
| Yucer生产 | 公网health200：v0.1.181／7ba0c2e6／build2026-12-10T13:19:22Z；本次18:08:16UTC读回 | 当前登录成员的实时控制入口 |
| Atlas发布 | v0.10.4／a70b4daaad447f09ac3eb0191f6518be2ec87900，tag及main一致；最近成功deploy48067764994 | 本轮未直接读取tailnet运行时，不把GitHub成功部署替代当前实际health |
| Atlas精确源码 | 本轮按完整SHA读取并验证9个Git blob；runtime、观测、reqlog、provider关键文件与旧调查快照相同 | 供应商实际行为、运营后台运行事件可读性 |
| 运营入口 | 用户完成原运营账号登录，Super Admin正常读取/ops/logs；可按任务过滤、复制单行请求ID；状态仅success／error／timeout | 未找到精确transport attempt或实时provider-start事件入口；不由终态列表推断在途 |
| 已完成批次 | AI-00审计、AI-01至04共54项能力实施、AI05-A六项及AI05-B五项当前范围完成 | 不是全部生产场景或AI-05父批通过 |

本次只读证据在/private/tmp/yucer-ai05-C-20261210/：yucer-public-health.json、atlas-tag-v0104.json、
atlas-main.json、atlas-source-manifest.json、atlas-recent-deploy-runs.json及source-audit-and-plan.json。
Atlas根目录无AGENTS.md已由完整Git tree核实；CLAUDE.md按精确SHA读取。未修改Atlas或平台仓。
登录后的正常浏览证据为C01-operator-log-correlation.json；没有使用终端凭据或绕过认证。

## 现有能力缺口

1. Yucer持久任务详情有task、turn、requestId和最终usage；Atlas logical call在模型调用前派生，
   传输重试复用logical ID，但transport attempt只在内存计数。嵌套模型有独立调用上下文，不能用顶层次数猜全部ID。
2. Atlas的provider-start日志位于调用adapter前，证明到达派发点；现有/capability/logs读取终态reqlog，
   不提供该精确attempt此刻在途的证明。聚合in-flight与“思考中”不能作为取消时机依据。
3. Yucer运行时禁止普通change；“标记中断”需取得同一session lease，用于遗留running恢复。
   直接复用它会与当前工作者持有的lease冲突。仅abort浏览器POST也不能直接宣称供应商已取消。
4. agent_task_turn有数据库触发器，禁止running→running以及终态后更新；0139增加artifacts未放宽此规则。
   因此不能把实时观测直接写入运行中artifacts，也不能通过放宽触发器来绕开该约束。
5. 现有失败artifacts只记录有界数字和固定类别；modelUsage只在收到成功响应后添加。
   缺少usage行不等于零费用。取消后真实已发生费用不能因为前端丢弃答复而清零。

## C01已完成的真实入口核对

用户完成运营登录后，从正常/ops/logs按原task a699过滤到9条历史请求，本轮只复制其中4条。
原turn fc491的3个logical call ID按现有派生规则精确匹配；输入／输出及总tokens与原持久
modelUsage逐项相同，合计21845。另1条2703tokens的请求精确匹配task revision13的独立
memory提取根；它由成功提交后的after触发，不属于主轮次21845，也不是未知重复调用。
这是已有样本的标识／token关联，不是D04金额／账本／缓存维度对账或新增模型验收。

现有请求菜单只提供复制行，筛选状态为success／error／timeout，页面没有暴露实时provider-start
或transport attempt。服务状态页是产品目录视角，搜索atlas无匹配，不能据此判断Atlas故障或运行版本。
日期按UI原样记录，本轮未直接核实UI时区；不靠猜时区或仅靠时间邻近建立关联。
当前C01只完成已有终态调用关联，不能因此通过C03前置条件。

## 五项任务及交付

| 编号 | 本项交付 | 验收标准 | 当前进度 |
| --- | --- | --- | --- |
| C01 | 精确版本、身份、调用标识和正常观测入口基线 | task→turn→logical call→transport attempt→provider候选→终态能关联；区分已部署证据和当前运行时读回 | 当前范围通过：两仓生产身份、正常成员读取和额外样本精确在途attempt关联已核 |
| C02 | 最小观测与明确停止能力；按Yucer和Atlas分别形成候选 | 固定安全字段、明确事件位置、跨实例可用、取消幂等，旧终态不改；完整隔离反例及必要真库验证后走各仓PR／CI | 工程、独审、精确必需检查、真库、镜像与配套DDL／应用发布完成；能力上线不代替C03至05验收 |
| C03 | 一次有界、无业务写入的真实在途取消样本 | 精确attempt有provider派发事件且尚无终态才取消；记录停止请求、工作者观察、上游传播和终态；提前结束记无结论，不自动重发 | 当前范围通过：首次无结论保留；单独获批额外一次发送／一次停止，Yucer interrupted与Atlas aborted同attempt对应 |
| C04 | 取消结果、后续动作和部分用量核对 | Yucer终态恰一次、取消生效后无新模型／工具；已发请求可能有费用；gateway、adapter、供应商及usage分别判定 | 当前范围通过：取消终态／无后续调度／原结果保留；供应商ACK及取消usage明确unknown，计费对账转D而非记零 |
| C05 | 一次明确恢复与独立审查、批次矩阵 | 原取消轮次保留；新请求／attempt独立，旧响应不能覆盖，旧授权不继承；真实与隔离证据分别列明 | 当前限定范围通过：一次恢复成功且刷新持久化，新旧身份独立、无自动重发、无旧grant；最终独审及矩阵通过，文档按原PR／精确主干检查收尾 |

顺序为C01→C02→C03→C04→C05。C02内部按下列三个可审阅交付推进，不增改原五项任务数：

- C02.1：冻结两仓字段与状态契约、存储选择及升级顺序；先核对可复用的安全事件设施。
- C02.2：分别实现运行事件和停止控制，验证当前权限、跨实例传播、终态竞争及用量unknown。
- C02.3：两仓各自完成影响回归、独立审查、原CI、精确main及必要镜像验证；上线仍遵守各自本人production审批门。

## C02接口与状态设计要求

本节为实现约束。现有设施不满足在途控制，候选选用两个独立Postgres sidecar；具体字段与接口见下节。
按各仓DDL／权限／镜像规范实施，不修改旧turn终态触发器。
单进程Map不能作为跨实例取消的唯一依据；普通浏览器断连也不能作为唯一控制通道。

### 调用标识

| 标识 | 含义与要求 |
| --- | --- |
| taskId／turnId | 真实持久任务与轮次；读取及停止均核对当前tenant／workspace／actor归属 |
| clientRequestId | 用户一次发送的稳定请求键；与turnId不同，未知响应只核对原键 |
| logicalCallId | 每次逻辑模型调用的既有幂等身份；嵌套模型单独记录，不改变现有派生与计费键 |
| transportAttemptId | 每次实际HTTP尝试的独立身份，重试可有多个；必须由服务端产生并能传递关联 |
| providerAttempt | Atlas同一logical call下的provider候选；不可与transport retry混称 |
| cancelRequestId | 一次明确停止动作的幂等键，绑定确切task／turn或已验证的发送键，不命中后续新轮次 |

新增标识只能作为关联字段，不成为新的授权依据，也不用于复用旧grant。未知ID和错作用域请求不泄漏他人任务是否存在。

### 事件与停止结果

事件只含合法作用域下的随机／既有opaque ID、序号、阶段、服务器时间和固定结果枚举；可有必要的数字用量。
不记录prompt、回答、工具参数、业务正文、URL、headers、token、原始异常或abort reason。
事件总量、单次读取、保留期和轮询均须有明确上限，并处理终态与读取的竞态。

阶段至少分清：发送预检、logical调用建立、transport开始、Atlas接收、provider派发、adapter发起、
停止请求落定、工作者观察停止、transport结束、provider终态及turn终态。
仅在真实代码位置记录相应事件；供应商未提供确认时remote_ack保持unknown。

用户界面采用“停止生成”；确认停止请求后显示“已请求停止”，收到持久终态后再显示“已停止”。
当前工作尚不能确认时显示“正在核对停止结果”，允许只读核对，不自动重新发送。
“正常完成”与“取消已落定”竞态由服务端原子判定，完成先胜出时保留完成结果，不追改为取消。
停止动作针对运行任务，普通“暂停任务”及遗留状态“标记中断”继续各自承担原有含义。

停止控制必须可以与持有session lease的工作者并行提交，不能先等待同一lease才能发出取消。
工作者在模型／工具边界检查当前停止状态，并把同一取消信号传播到Atlas传输；已开始的非可取消操作如实记在途／未知。
停止不回滚已经提交的业务动作，不把旧成功receipt改失败，也不产生新的业务写授权。
运行观测须标明foreground turn、nested call与post-commit memory等purpose／root，不能把同task的所有调用
当成同一轮。取消未完成轮次应阻止它调度新的memory提取；已提交成功轮次的独立后台提取继续遵守
现有生命周期契约，停止新轮次不得误伤此前已完成工作。

## 隔离验证矩阵

| 场景 | 必须证明的行为 |
| --- | --- |
| 发送预检期间停止 | 不意外启动新模型；尚未有turn时也精确绑定原发送键，不影响下一次请求 |
| provider派发后停止 | 正常停止入口、工作者、Atlas premature-close／signal及adapter传播可关联 |
| 停止与成功同时发生 | 终态恰一次；成功／取消不能同时交付或互相覆写 |
| 重复停止／丢响应／同键恢复 | 返回同一停止结果；不创建第二个控制动作或重新执行模型 |
| 迟到模型答复 | 终态或新轮次已变化后，旧回答、forms和工具不能写回当前轮次 |
| 同任务新轮次继续 | 新clientRequestId、logical call及attempt；旧停止信号不误伤后续轮次 |
| 普通SPA切板 | 后台任务继续，返回需重新复核权限；不把切板改成停止 |
| 跨成员／空间／租户负例 | 未授权读／停均拒绝；隔离测试不冒充真实多身份AI06验收 |
| 多实例／工作者退出 | 控制不依赖单个进程；实际未知状态保持未知，不伪造已停止 |
| 部分usage／无usage | reported／partial／unknown明确区分；unknown不记零费用 |
| 观测故障／事件量上限 | 不泄漏正文，不静默谎报完成，不无限轮询或追加模型 |
| 事务与来源／权限变化 | 实际服务角色下验证归属、权限和原终态约束，禁止绕过数据库触发器 |

实现测试须有能击中旧缺陷的反例；纯文档计划只运行格式／编号检查。
Atlas行为变更按其规范做去掉修正的失败验证及Docker启动；结构变化做真实PG18重入及atlas_svc验证。
Yucer变更运行影响测试、真实服务角色用例、类型／构建；不以条件跳过代替真库验收。

## 真实样本与发布顺序

C01完成现有入口和当前身份核对后，再确定两仓是否都需改动。C02契约与候选可本地准备；
涉及Atlas修改时在该仓独立分支、PR和发布，不把Atlas工作流改成Yucer模式。平台本轮不新增诊断或发布。
新增平台原始计量查询如后续确实需要，由D02形成新的精确只读范围；旧固定五请求授权已用尽。

原生产样本上限为一轮取消及C05一轮明确恢复；首次提前完成后，用户另行批准额外一轮取消，
该额外轮与原恢复额度均已使用完毕。沿用现有每轮240000ms／40000tokens／64calls预算，
不为验收扩大预算。具体输入、关联ID、允许工具及禁止业务写入在发送前固定。
如果调用在观察或停止前已正常结束，记录无结论，不能自动再发一个收费样本凑通过。
既有A保存、B01原续跑、B02继承及原五调用计量不重复。

真实取消报告分别列出：浏览器／控制请求、Yucer终态、Atlas／adapter传播、供应商确认及usage。
A端传输取消与B端provider链路证据不足时，不宣称真实上游取消通过；供应商未提供远端停止确认必须显式写unknown。
C05完成后把同一logical／transport／provider身份和usage交给D，减少额外费用。

## C02历史候选与早期工程进度（2026-12-12）

本节保留独审及最终修正前的检查点和失败，不能用于判断当前head或发布状态；当前结果见文首。

涉及仓库：Yucer `vxture/vx-agent-yucer` 与 Atlas `vxture-foundation/vxture-atlas`。
平台仓不改动、不发布、不追加旧五请求诊断。DS17.1.0／UI14.1.0／tokens6.0.0和依赖锁不变。

- Yucer新增0150及Prisma镜像：任务／请求键sidecar记录独立停止闩锁和有界安全事件，
  真实服务角色仅限列更新，无DELETE。原turn触发器不放宽。完成事务先锁sidecar，
  停止先落定则拒绝答案／forms提交；成功先落定则停止返回原成功。
- 当前成员与owner／workspace复核后提供`GET/POST /api/copilot/tasks/{id}/run`。
  POST有同源与实际流式body大小检查；重复停止保留首次cancelRequestId；控制失败保持未知。
  工作者按1秒顺序轮询，模型／工具边界沿用取消signal；单机Map仅用于隔离适配器。
- Atlas新增14号DDL、同OBO actor／product／tenant／workspace精确读取的
  `GET /v1/calls/lifecycle`。只有显式header标记的非流式chat启用；stream+标记拒绝。
  记录received／provider_dispatch／实际fetch后adapter_fetch_started及终态；不记录正文或凭据。
  logical计费键不改，每次HTTP retry独立transport UUID；嵌套visit advice保留自身callTaskId／purpose，
  完成后的memory提取不混入主turn。供应商remoteStopAcknowledged始终unknown。
- 已派发后观测失败采用不可自动重试的CALL_LIFECYCLE_UNAVAILABLE，禁止fallback；
  已报告用量先计量，不因观测缺失清零。未知用量保留未知。
- UI提供停止生成／停止请求已提交／结果未知，独立运行信息可折叠查看精确请求／attempt及上游阶段。
  普通保存、继承等busy状态不展示停止生成；普通SPA切板保留原后台执行，不把导航视作取消。
- 事件数组上限Yucer256／196608字节、Atlas128／65536字节。终态事件超过30天进入回收候选，
  下次新tracked run最多清理100行，SKIP LOCKED；无流量时不保证定时清理。
  固定SECURITY DEFINER函数只允许抹去合资格events，保留不可重用的opaque身份与终态墓碑；
  Yucer墓碑随父任务管理员生命周期删除，Atlas墓碑不作为计量账本或删除财务记录。

已有本地证据：Yucer首轮全量4426通过／652条件DB跳过／0失败；新增真实PG18服务角色测试
验证两种并发锁顺序、停止回滚答案与forms、终态冻结及跨实例归属；客户端／HTTP影响回归通过。
Atlas全量1782通过／10条件集成跳过／0失败；新真实PG18服务角色与两次DDL应用通过，
新HTTP签名token负例及本地真实socket取消通过。新增回归移除修正后均实际失败并恢复精确源字节。
这些结果均不是生产或供应商取消验收。最终变更后仍须重跑相应检查、Docker启动、独审、PR及精确main门。

证据根`/private/tmp/yucer-ai05-C-20261212/`，源码/DDL已形成草稿[YucerPR897](https://github.com/vxture/vx-agent-yucer/pull/897)与
[AtlasPR156](https://github.com/vxture-foundation/vxture-atlas/pull/156)，跨仓范围登记AtlasIssue155。
Yucer生产构建88页、动态HTTP16项、真实13套服务角色121项／0跳过、终态事件回收真库验证通过。
后续stop/failure一致性修正161项影响测试与真实PG／类型通过。CI曾检出重复import及新增复合owner外键
检查登记缺项，分别修复639d／e346，新外键归属约束完整保留；最新应用提交7cdb8ae9待其原CI。
Atlas0349df01精确head五项必需CI、真实Sonar质量门、镜像构建／扫描通过；newcoverage90.4%、
dup0、newissues0来自GitHubSonarcheck，私有项目publicAPI404，未冒充API分析读回。
必需本地audit四维度无发现；原生PG语义23模型／329列无错误。
本机Docker29daemon正常，但官方基础镜像及精确PR认证拉取长期未完成，缓存重试180秒超时；
实际容器启动待完成，原PR154专用隔离job不适用于PR156，未将其SKIPPED视为通过。
独立只读审查授权已请求且仍待回复，未创建子代理；生产未变。
C01仍缺新生产在途入口读回；C02未发布，C03至05未执行。没有新增收费请求或生产业务写入。

## 当前进度与后续批次

| 批次 | 状态 |
| --- | --- |
| AI-00 | 审计完成 |
| AI-01至04 | 54项能力实施完成并上线 |
| AI05-A | 6项当前限定范围完成 |
| AI05-B | 5项当前单账号范围完成；最终独审、PR890及精确主干检查已收尾，历史Sonar ERROR保留 |
| AI05-C | 五项当前限定范围证据、最终独审及矩阵通过；文档按原PR／精确主干检查收尾；供应商ACK／取消usage unknown，账本对账属D |
| AI05-D | 5项待执行；优先复用C样本，保留原五调用通过基线 |
| AI05-E | 工程门随各修正执行，E05父批结案待C／D |
| AI-06 | 6项真实多成员／工作空间／租户／beta验收递延 |

性能后续P01至P03独立保留：v181实际响应324154ms，其中117707ms未被现有服务observer覆盖。
本批阶段事件可为定位提供数据，但不把取消建设等同性能达标，也不把全部延迟归因于来源检查。
