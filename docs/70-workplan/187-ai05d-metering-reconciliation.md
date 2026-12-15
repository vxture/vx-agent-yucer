# 187 AI05-D 异常计量与端到端对账

## 当前范围验收：四项生产用量及D05独审通过（2026-12-15）

本轮仅核对用量。Yucer v0.1.184／393f9f97（build49544972706／1、deploy49546521994／1）
及Atlas v0.10.8／f26b479f（release49539323772、deploy49539365944／1）已由stonesmoker本人批准上线。
精确镜像、隔离启动和实际主机health通过；Yucer公网版本／提交／构建时间一致，无本批DDL变更。
Yucer最终PR906六门和实际Sonar通过（新增覆盖90.9%），真实PG652项通过；精确main六门通过，
main实际Sonar仍原15项BUG／VULNERABILITY、增减0，另有一项MINOR写法提示，不称全绿。Atlas PR166／精确main五门和Sonar通过。
四项固定生产用量样本经当前代理比对及D05独立结果审查通过：响应丢失无重复推理、真实主模型失败后fallback、
部分输入保留而未知输出／总量NULL、丢回执后同payload／key恢复。共4次模型POST、5次供应商候选、
3份完整用量上报，完整样本各23输入＋4输出；另1份部分记录仅输入23已知，不能把未知相加为总量。
原任务revision3／2消息／1轮次及原答复、updatedAt不变，工具／草稿／资料／研究均0。
D05最终独立结果审查通过（0阻断、15项指纹匹配），结论PASS_WITH_EXPLICIT_LIMITATIONS。
E05及AI05当前限定范围的结案凭证为本收尾文档PR907正常合并及精确主干六项必需检查；
未取得该凭证前仍不宣称父批结案。生产版本不因文档合并再次发布。
边界：部分usage为已接受的受控normalized故障，厂商自然部分样本未观察；只核了供应商／Atlas／上报payload
与tokenEventId回执，未直接核对Platform原始事件token列；失败主候选usage未知，不能称0。
费用／费率／Credit／结转是撤销的代理范围错误，不属于递延必验项；Platform49534681307取消且0查询。
累计AI00、AI01–04共54能力、AI05-A6／B5／C5限定范围完成；AI06六项递延、B性能和取消ACK／usage未知继续保留。
详见下方生产事实表及私有`controlled-validation/usage-only/production/`证据。

## 本次四项生产事实与验证边界

| 场景 | 实际观察 | 当前代理结论 |
| --- | --- | --- |
| 响应丢失 `2f5134bb` | 一个Yucer transport POST／一个Atlas lifecycle／一个供应商fetch；Atlas succeeded、调用方因受控响应丢失failed；供应商与Atlas输入23、输出4、总27；完整payload与唯一tokenEventId存在 | 通过：没有自动重复推理或漏上报已知用量 |
| 备用模型 `262dd3d1` | doubao主候选0真实fetch后失败、usageSource absent且token NULL；deepseek候选1真实fetch成功，23／4／27；同一inference、不同attemptIndex，仅成功候选完整上报 | 通过：实际fallback已覆盖，失败未知量没有编造为0；不能声称该失败供应商真实消耗为0 |
| 部分用量 `92f2fcb1` | 一次deepseek真实fetch，原供应商23／4／27回执保留；受控normalized交付仅输入23，输出／总量NULL、usageSource partial，未生成完整上报 | 通过用户接受的受控口径；不是自然厂商部分响应，不推断未报告维度 |
| 丢回执 `bca7db50` | 一次deepseek真实fetch与23／4／27；首次outbox attempts1／deliveredAtNULL；同进程fault counter0→1；后台原报告恢复后attempts2、tokenEventId存在；inference／meteringKey／payloadHash／tokenpayload不变 | 通过：恢复投递而非再推理，第二次投递使用原键与原payload |

丢回执报告createdAt为2026-12-15T13:23:31.267471Z，恢复deliveredAt为13:24:05.847410Z。
首次报告的ack在平台实际返回成功回执后受控丢弃；最终回执只证明返回的token事件身份，
此次没有独立读取Platform原始事件token列，因此不把它扩大为数据库全列或全平台幂等审计通过。
三个完整报告各输入23／输出4／cacheRead0／cacheWrite0，已知完整上报合计81tokens。
部分记录已知输入23，输出／总量未知；主候选失败各维未知。81不是全部供应商真实消耗或任务账单。
完整响应中cacheWrite未报告仍为NULL，上报payload按现有非重叠token契约使用0；未将原事实改成0。

fallback首次HTTP返回404，随后正常GET证实该固定run为空、Atlas lifecycle／record／report均0且ready=true，
因此在有“尚未获取执行身份”证据后重提同一个固定请求；最终仅一次transport POST与两候选fetch。
未把该前置404计作供应商失败或重复模型调用；其瞬时访问原因没有实测归因，后续观察保留。
原任务持久API读回revision3、updatedAt2026-12-14T03:24:04.185Z、2消息／1轮次、原答复不变。
技术样本只写既有run-control／usage记录，没有业务工具、客户／项目写入或新增普通聊天轮次。

### 发布与证据

- Yucer PR905／906、Atlas PR165／166均经正常PR合入；最终PR906 head ffc8e781与main393f9f97树相同，
  Atlas head029394a8与mainf26b479f树相同。当前开发代理源码复核不冒称独立源码审查；此前PR160系统拒绝记录保留。
- Yucer build49544972706／attempt1绑定v0.1.184、完整SHA393f9f9789f8e1b5f58aacf3a7aa7fa64da314b8，
  manifest为`sha256:c4b66b3d7733ba9c0cd49ad53068c81283002fa7be0ce2749abe051278a66e88`。
  deploy49546521994／1经stonesmoker本人批准，主机同digest／两次health、公网身份通过。
- Atlas v0.10.8／f26b479fd0cf46446bc1c0f2eac6f72353d2deec，release49539323772、deploy49539365944／1，
  manifest为`sha256:1040210b4af693ea9acc703de9c5f0b6317a4d4bd9ea5994b6f4b4e21ac997bc`。
  本人批准后实际主机同digest、两次health／ready／资源约束通过。原41项scan存量、新增0，不称零漏洞。
- 私有证据根：`/Users/stonesmoker/.codex/ai05d-evidence-20261213/remaining-matrix/controlled-validation/usage-only/`。
  `production/usage-final-observed-projection.json`是浏览器所见字段转录投影，不是原始独立数据库导出；
  `usage-comparison.json`、`receipt-before-recovery.json`、`receipt-recovery-comparison.json`及原任务读回分别保存。
  投影校验器六个反例均拒绝通过，不能用这些校验器自测替代生产事实或独立结果审查。
- D05只读结果审查包为`production/D05-review-bundle.json`。用户明确授权一位独立子代理，
  独立核对15项artifact指纹、原始浏览器观察与转录投影、token及物理计量身份、回执前后状态和五文档差异，
  结论为PASS_WITH_EXPLICIT_LIMITATIONS、0阻断；不是新的独立源码审查，也没有访问生产或调用模型。
  回执为`production/independent-D05-result-review.json`，
  SHA256 `2a18d9763a1e9ab62e2b0c25e22ad0d6b9e16cf9eeb64c6863120e8bcc8b09d6`。
  E05仅由PR907正常合并及精确主干必需门提供最终凭证，不另发应用版本。

以下保留历史过程与撤销方案；所有“当前”“剩余”均以文首用户纠正后的用量范围为准。
费用／费率／Credit／结转不再作为本轮或另行待批准的退出条件。

## 范围纠正记录：只核对用量（2026-12-15）

用户明确纠正：本任务只核对模型用量是否准确，不包含费用、费率、Credit换算或结转。
前一轮将费用正确性加入验收是代理扩大范围，现撤销，不作为本轮退出条件，也不新列为待用户批准专项。
Platform基线49534681307已取消，零步骤执行、零查询；不执行其reconcile，不为本轮再改平台计费。
Yucer／Atlas候选移除carry-1／carry-2和大输入，保留四个短输入用量样本：响应丢失下无重复推理、
备用候选逐次用量、部分用量未知维度、同payload／key的用量投递恢复。上报读取仅返回token维度和原始用量回执，
删除费用／商业扣减字段，供应商输入／输出／缓存与Atlas记录及上报payload逐项核对。
已完成能力与A／B／C限定范围保持；此段为补验前记录，四项实际结果和剩余项以文首为准。
下方六请求和费用结转方案为已撤销历史，不能照旧执行。


## 已撤销历史：保留五类范围，统一生产受控补验候选（2026-12-15）

用户明确选择“保留本轮范围，继续补齐五类生产验证”，并接受部分用量采用明确标记的
生产受控响应故障，同时保留“尚未观察到厂商自然部分报告”的限制。没有将五类移出本轮。
Opera正常登录恢复后，两条原QA任务仍分别2条／5条且已到末尾，没有新增异常样本。

当前两仓候选共六个固定请求：transport-unknown、fallback、partial-usage、receipt-loss、
carry-1、carry-2。最多7个provider候选、448输出tokens、42137输入UTF-8字节（含备用候选
重复输入；不将字节数冒称供应商实测token数）。无工具、后台记忆、业务写入、新DDL、依赖或DS升级。
费用须先读取平台实际费率和结转基线，冻结本次预算后才执行；原固定诊断额度不复用。

| 场景 | 生产补验方式及不可替代的证据 |
| --- | --- |
| 传输重试 | Yucer端在实际完成后受控丢失响应并返回网关502；实际生命周期查询应阻止第二个POST。必须同时核对Yucer transport事件、Atlas生命周期和唯一物理用量，不能仅因服务端挡住重复扣费就判客户端通过 |
| 备用候选 | 使用已获授权的现有chat/fast主备路由，不改全局路由；实际配置偏离本次模型／provider列表或thinking能力则在生成前拒绝。需要主备实际dispatch及各自记录 |
| 部分失败用量 | 已知真实供应商输入维度保留，受控中断归一化交接后其余维度保持NULL；原始供应商receipt完整保留并明确标注受控故障。不宣称厂商自然返回部分usage，不据未知维度扣费 |
| 丢回执恢复 | 仅首次固定QA计量投递实际提交后丢弃确认；原队列用同payload／key恢复。恢复必须完成且attempts至少2，才允许执行结转请求；不得再次调模型 |
| 结转跨阈值 | 六请求顺序且一次性；平台新只读候选提供前／后同快照汇总和固定物理键的逐次事实。以已验证执行顺序、无额外workspace×product流水和实际wholeDue重建轨迹，不用created_at猜并发锁顺序 |

Yucer复用现有持久请求sidecar，重复提交／未知结果只读原状态；原task正文／revision不变。
入口位于现有platform-check下，仅原tenant／workspace／actor和原技术QA task可用，
2026-12-19 00:00 PST停止新增执行。Atlas增加相同固定scope的只读回查和仅六键生效的受控点；
其他产品、服务身份、operations及普通请求不进入故障路径。

本地已验证：Yucer类型、88页构建及相关测试；Atlas1844普通通过／27条件跳过、15项真实PG、
类型、查询／契约／错误码guard；编译候选挂载原runtime镜像在internal网络／全DDL／非root
容器启动health及ready通过并清理。挂载候选不是未来正式发布镜像，PR／主干／精确镜像门仍需执行。
平台两份新只读文件仅准备在仓库外，29项相关列PG18校验和8项工作流结构校验通过；
不是完整Platform DDL验证或生产执行，须按该仓G6确认后应用，baseline／reconcile各一次。

私有候选及验证：`/Users/stonesmoker/.codex/ai05d-evidence-20261213/remaining-matrix/controlled-validation/`。
本阶段未新增生产模型调用、计量重放、业务写入或应用发布。原线上仍为Yucer183／Atlas107。
累计54项能力、A6／B5／C5限定范围完成；五类实际补验、D05最终独审和E05仍待完成。
AI06六项递延及B性能、供应商取消ACK／未知费用边界保持。

## 已上线基线：Yucer183与Atlas107，生产矩阵尚未关闭（2026-12-15）

Yucer v0.1.183／c944f364已上线并通过原任务UI及持久API读回；revision3、两消息、一轮次保持。
文档PR903合入f1c6e622，精确main六门通过；实际Sonar仍原15项存量ERROR，新增／清除0。
Atlas PR160在正常同步另一任务v106／operations与部署清理修正后，正常合入d905218a；
与复核head49662db树相同。用户明确“授权你来审查”后由当前开发代理复核，192相关＋13真实PG重验通过；
原子代理系统拒绝保留，本次不记为独立审查。同步后1835普通测试、原PR／main五门及实际Sonar通过。
本人stonesmoker批准DDL49493816087：增量15应用、23/23基线表、120/120列授权通过。
正常release49498885909／deploy49498931912 attempt1成功至v0.10.7；本人审批，代理代批0。
正式镜像25层摘要／大小／DiffID、本机internal全DDL非root启动与精确health／ready通过，临时资源清理。
生产主机两次health、readiness和资源限制通过；本人批准只读日志49501074806成功，实际sha-d905218容器的imageID／RepoDigest可见段匹配；完整串仍被GitHub遮罩，保留独立精确读取限制。
Yucer原任务再次刷新仍为同一答复／原request，无新增执行。恢复偏慢保留，不关闭B性能缺口。
本轮模型发送0、业务写入0、历史计量重放0、已用尽固定诊断重跑0。

累计：AI00、AI01–04共54能力、AI05-A6／B5／C5限定范围完成；D前向关联、历史四条回链与两仓必要代码发布完成。
剩余：五类真实生产异常矩阵、D05最终结果审查与E05；完整主机digest独立读值限制保留，AI06六项递延，取消usage／费用／供应商ACK unknown保留。
私有证据位于
`/Users/stonesmoker/.codex/ai05d-evidence-20261213/remaining-matrix/atlas-v0107-release/`。

### Atlas正式发布证据与限制

| 项目 | 实际结果 |
| --- | --- |
| 源码 | PR160复核49662db → squash main d905218a615f8e5342733a9d2a091f9574b3bdbf，tree c89cfd75相同 |
| 兼容主干 | 另一任务v0.10.6/e4f57e8的operations恢复与共享主机镜像清理保留；候选26文件增删行未变，25个非CI文件字节一致 |
| 本轮审查 | 用户指定当前开发代理复核，未发现阻断；不是独立审查，原系统拒绝及此前3问题修正／RED证据保留 |
| 工程验证 | 同步后1835普通测试通过／25条件跳过；另13真实PG18／atlas_svc执行0跳过；types、cleanhead四维audit通过 |
| 原门 | PR与精确main五必需及实际Sonar通过；PR新覆盖89.5%，新问题／热点／重复0 |
| DDL | 本人批准49493816087 attempt1成功；15应用、基线23/23、列授权120/120；未recreate、未修历史 |
| release／deploy | 正常49498885909与本人批准49498931912，tag v0.10.7指向精确d905218a，未移动tag |
| 正式镜像 | manifest f881a1e8，config ffd37ef2；buildTime2026-12-15T08:36:16Z，version v0.10.7／gitSha d905218a |
| 实际层校验 | 官方Docker现有registry认证下载，manifest／config原始SHA、25层压缩摘要／大小与解压DiffID通过；临时归档清理 |
| 本机启动 | 正式digest、全量PG18 DDL、internal网络、无公开端口／生产凭据、uid65532、healthz／readyz200、资源清理 |
| 扫描 | 41存量（27MEDIUM／12LOW／2UNKNOWN）、0HIGH／CRITICAL；与前候选新增0，不能称零漏洞 |
| 主机 | 实际容器重建并启动、两次health200／readiness ready／资源上限通过；仅provenance present日志，不冒充已独立读到原始完整health字段 |
| 原任务 | a9ff5773原持久答复恢复，revision3／messages2／turn1和原request保持；无新消息／模型发送 |

匿名GHCR token获取401保留；改用官方Docker现有认证与本机原字节校验，不读取凭据文件、不称匿名直读成功。
初次验证错误沿用了Yucer的烘焙production stage与OCI revisionlabel假设；Atlas Dockerfile82明确stage在运行时给出，
镜像默认dev且没有revisionlabel。修正验证器按真实契约通过，正式容器以production覆盖后的精确health已本机验证；
这些验证器失败不冒充镜像或生产故障。本机tailnet不可达；本人批准现有logs.yml49501074806／tail0运行成功，实际容器sha-d905218、imageID与RepoDigest可见段均匹配正式镜像；相同GitHub遮罩仍存在，不能称完整未遮罩digest已独立读出。没有读取应用日志正文，也不重复调度同查询。

五类生产矩阵仍要求真实transport retry、fallback、partial、同payload C3丢回执恢复、carry跨阈值因果。
工程合成故障和精确生产镜像本机启动不能替代真实供应商事实；既有313行聚合不等于逐次因果。
不自动重跑已用尽固定诊断，不为凑样本改全局路由／凭据，不追加未设上限的收费请求。


## 历史检查点：Yucer183上线、Atlas仍为候选（2026-12-14）

Yucer PR902已独立审查并正常合入main c944f364，审查树一致；精确PR／main六门通过，
652项真实PG执行通过。v0.1.183独立build49485298197 attempt1成功，精确清单／GHCR原始
manifest与config／release及SHA标签一致；本机Docker29.10.1精确digest隔离启动，
两次health200身份匹配，internal网络／非root／无凭据／scheduler off及临时资源清理通过。
Trivy实际SARIF无HIGH／CRITICAL；main Sonar仍为原15项存量ERROR，新增问题键0，不冒称全绿。
本人stonesmoker批准部署49487360476 attempt1成功；审批后同build／artifact／tag／完整SHA复验通过，
实际主机固定digest拉取、容器身份守卫及两次health通过；公网两次200均为v183／c944f364／精确buildTime。
同账号原task a9ff5773刷新后原答复恢复，无新消息发送或业务写入；初始恢复偏慢及短等待未匹配保留，性能缺口未关闭。

Atlas最小Yucer nonstream候选为草稿PR160／c2a9608732ada2a6fac50be3ed6b893ee7458fff，
26文件包含必要真实PG覆盖环境，不含被拒绝的旧全能力候选。原五门、实际Sonar89.5%新覆盖、
全量1797普通测试及13真实PG、四维audit与精确PR镜像health／ready通过。
最终独立源码审查被系统以“可能涉及网络安全风险”中断，未取得最终PASS，保留草稿，不合并／发布。
原审查发现的未知扣减、辅助记录吞答复与SQL NULL组合问题已修正，但自查不替代最终独审。

累计AI00审计、AI01–04共54能力、AI05-A6／B5／C5限定范围完成；D前向对账与历史四条回链修复完成。
剩余：Atlas最终合法独审／正常合并及必要DDL与发布、
五类真实生产异常矩阵、D05最终审查与E05。AI06六项递延、B性能缺口和取消usage／费用／供应商ACK unknown保留。
私有证据
`/Users/stonesmoker/.codex/ai05d-evidence-20261213/remaining-matrix/`。

### 本轮修正与证据边界

Yucer只在准备自动重试时读取现有精确OBO生命周期：同task／logical／transport、failed终态、
sequence1且唯一received事件才证明未调度供应商。已调度／running／unknown／成功／缺失／拒权／读取失败
均保留原错误，不再POST；后台service无可读OBO时停止自动重发。正常成功不新增GET，stream／rerank不改。
取消、撤权、deadline与重试上限保留；无新DDL／依赖／DS升级。
原client的9项新反例失败、恢复修正后通过；相关128项、本地4455通过（652条件跳过另由CI实际PG执行）。
首轮旧编排fixture的CI失败保留，随后修正fixture并增加实际编排边界回归。源码独审精确head b4546c21，
最终主干tree1f30dc67一致；PR49480209375、main49482456383原门通过。

镜像manifest `sha256:7ea111af262a080f97811639e91aa2777c8d88bf6d7da43232366ecf4aca1284`，
config `sha256:fa9dc1f79ec4a575cff5aa5ee83519460b01412e746b78b49544984985710748`，
buildTime2026-12-15T07:08:31Z。旧验证器因已删除的临时依赖失败，保留失败记录；
改为自包含只读metadata检查与实际Docker验证后通过，不追认旧失败为通过。
GHCR独立读取证明原manifest／config身份；ACR依据原build双仓验证，未宣称独立直读ACR。
本机启动证明进程和身份，不代表真实生产供应商故障或计量异常矩阵通过。

Atlas候选只为Yucer非流式聊天增加物理计量身份、完整失败usage与保留NULL的partial，
以及只投递已知payload的有限C3恢复表；恢复不调用模型。8次／24小时、30秒lease、每轮20条、
已投递payload30天清理；无全局推理claim、历史重放或其它产品改造。
最终head的实际Sonar门通过89.5%新覆盖，首轮67.5%失败保留；未降低门。
精确PR merge f2a91256镜像在本机internal网络＋完整PG18 DDL下healthz／readyz200并清理。
CI旧隔离job对PR160为skipped，本机实测不冒称该job运行。

### 仍需完成的生产异常矩阵

| 必验场景 | 当前事实 | 退出前所需证据 |
| --- | --- | --- |
| 传输重试 | Yucer源码／隔离工程反例通过，v183已部署；原任务读回通过 | 原作用域真实终态、物理调度及计量关联，未知结果不能再次推理 |
| 备用候选fallback | Atlas最小候选工程验证通过，未发布 | 每次真实候选的独立计量键与raw／commercial事实 |
| 部分失败usage | 完整与partial／NULL工程验证通过 | 真实供应商usage；未知不能补0或当免费 |
| C3丢回执与恢复 | 同payload／key持久恢复工程验证通过 | 只重送原报告、没有新模型调度的真实回链证据 |
| 结转跨阈值 | 313行快照汇总相等 | 逐次前后carry、microCredit、wholeDue及商业回执因果轨迹 |

固定历史四条已由本人审批运行49226575020实际修复并独审通过；不能据此关闭上述矩阵。
既有固定诊断次数均已用完，不自动重跑。新受控样本须固定QA对象、调用／token／Credit上限，
不改全局路由／凭据制造故障，不以synthetic本地供应商冒充真实生产证据。


## 历史检查点：Yucer保守重试候选与历史四条修复（2026-12-13）

平台PR801正常合入main2d3ba3b3；PR及精确main原门和实际Sonar通过。本人批准的
生产运行49226575020 attempt1成功，changed4／exactBacklinks4／committed true；
原始事实指纹前后一致、carry未变、临时文件清理、代理审批0。独立生产结果审查通过。
该证据关闭固定四条回链缺陷，不代替完整异常矩阵。

用户要求重新聚焦Yucer。Atlas27文件联动候选仅在本地，未推送／PR／发布；独审确认
Atlas最小失败用量／物理计量关联修正有必要，但当前候选范围过大且有辅助终态写入吞掉
已成功答复的阻断，不能整体发布。embed／parse与通用能力扩展拆后续，不能阻塞Yucer止损。

当前Yucer小范围候选仅在nonstream chat准备自动重试时读取已上线的精确OBO lifecycle。
只有同task／logical／transport、failed终态且sequence1／唯一received事件才能再次POST；
已dispatch／running／unknown／succeeded／缺失／权限拒绝／读取失败均保留原错误，不再生成。
没有可读OBO观察的service／后台调用停止自动重发；正常成功、stream和rerank原路径不加读取。
取消／撤权／绝对deadline及原重试上限保持。此候选无新增DDL／依赖／DS升级，尚未发布。
本地120相关回归／类型／88页构建通过；原client运行9条新安全用例均失败、恢复字节后通过。

累计：AI00审计、AI01–04共54能力、AI05-A6／B5／C5限定范围完成；D前向关联与固定历史修复完成。
剩余：Yucer当前重试边界源码独审／PR／原门／发布及生产验收、Atlas必要最小计量修正、
五类异常真实生产矩阵、D05最终审查及E05。AI06六项按原决定递延，B性能缺口保留。
生产Yucer仍v0.1.182／693d8ace，Atlas仍v0.10.5。取消费用／供应商ACK仍unknown。
私有证据：`/Users/stonesmoker/.codex/ai05d-evidence-20261213/remaining-matrix/`，
包括`historical-repair-candidate/independent-production-repair-result-review.json`、
`independent-atlas-necessity-and-scope-review.json`及`yucer-retry-*`验证收据。


## 本轮新生产样本与完整原始对账

最新检查点（2026-12-13，America/Los_Angeles）：本轮新生产正常样本及两仓固定只读补验完成。
前台5339＋后台记忆1340＝6679tokens；两条平台原始事件与幂等引用的微秒时间完全相等，raw／claim各1。
绑定费率、四维、整数复算166621＋11316＝177937microCredit、wholeDue0／事件0均一致；不是免费或供应商货币账单。
同一workspace×Yucer匿名完整汇总313行：109618479micro－109Credit＝618479micro，与当前carry相等，待结算0。
汇总不替代逐次跨阈值因果证明。历史四条回链不变，取消usage／费用和供应商ACK仍unknown。

Platform PR800／main18ac6897与Atlas PR159／maindb288447正常合并，同审查树、原PR／精确main门和实际Sonar通过。
固定查询49209705640／49207809469均attempt1由stonesmoker本人production审批，查询与清理成功，各只执行一次；
代理审批0。本轮未发布应用，Yucer182／Atlas0.10.5未变；样本生成时平台v0.33.38。
另任务production部署49206072892已成功至v0.33.39／7cb25a75，不计作本轮发布。最新固定生产结果独立复核通过，文档按原流程收尾。

AI00审计／AI01–04共54能力／AI05-A6、B5、C5限定范围完成；D前向关联生产补验通过。
剩余为历史四条处理、推理重试物理身份与失败usage联动修正、五类异常生产矩阵、D05最终审查及E05；
AI06六项递延，B性能缺口保留。候选修正仅在仓库外验证，未应用／独立源码审查／上线，不单独发布失败上报补丁。
合成只读UI发送恰1次：task `a9ff5773-ba6b-4960-9f9e-b55207a78e52`，revision3，
turn `22adda1e-8f38-4db8-ae91-de3237d22e74`，request `3a7ed7a4-4d67-401d-beae-e123b5efaad6`。
前台transport `4e598446-5ee2-420f-9ff0-b3cb19108784`，Atlas状态succeeded／seq4，与正常Yucer运行信息精确一致。
持久答复`AI05D-FORWARD-20261213-OK`刷新后可见；calls／drafts／references／research及工具轮数均0，无业务写入。
背景记忆键按同task revision3既有源码派生，并由Atlas实际固定读取确认，而非仅凭哈希推断其存在。

| 用途 | logical key前缀 | Atlas输入／输出 | 平台非缓存输入／缓存读／缓存写 | microCredit | 精确raw及reference时间（UTC） |
| --- | --- | --- | --- | --- | --- |
| 前台 | 1735f1d9 | 5327／12 | 4943／384／0 | 166621 | 2026-12-14 03:23:54.227208+00 |
| 后台记忆 | 6bc84377 | 1339／1 | 315／1024／0 | 11316 | 2026-12-14 03:24:35.437365+00 |

输入含缓存6666／输出13／总量6679；平台四维5258＋13＋1408＋0＝6679，缓存未重复计入。
Atlas cacheWrite仍原始NULL；按已发布splitUsage空值默认0比较平台，不能称供应商明确上报了0。
实际绑定费率每1K分别input33333／output133333／cacheRead667／cacheWrite33333，window和scope均匹配，extras无。
两条raw与幂等换算相等；wholeDue均0且商业幂等回执／事件不存在，与本次只推进小数结转一致，不表示没有费用。
Atlas billedAmount5339／1340的单位是token，不能与microCredit直接相比。

汇总由reporting_ro在同一只读快照只返回匿名总量，未输出其他请求身份或内容；10001行上限，实际313、complete=true。
同快照sumCredits−sumWhole×1000000=currentCarry成立，pendingSettlementCount0；不证明缺失的逐次阈值路径、初始状态或供应商账单。
原始四条坏回链未重新查询、修复或计量重放，本轮新修正通过不能追认旧数据已恢复。

工程验证口径：25项组合=15真实PG＋10脚本／YAML／参数检查；独审另6真实PG边界，不合并冒称原25。
Docker internal PG按既有角色执行两份精确SQL；现有Atlas0.10.5镜像health／ready通过，临时资源清理。
Atlas原1785测试通过／10条件跳过，类型／lint／build及12guard突变／12service突变／1554断言／4平台声称审计无finding。
本次独审仅覆盖固定诊断、结果和台账，不能沿用为未应用新源码候选的独立代码审查。

隔离源码复现确认三项边界：同logical再次调用会重新推理并复用C3键；完整失败usage未报告平台原始事实；部分usage误标reported。
尚未证明生产发生或造成财损。仓库外候选21纯函数与runtime正反例通过，但失败上报不能单独发布，
必须联动解决物理推理尝试与计量键冲突；缺全量类型／HTTP／PG／CI、独立源码审查和应用发布，不记修复完成。

本轮约67.4秒端到端，verification wall68518ms、memory_recall45187ms、before_model9642ms、final_check9509ms；
阶段inclusive不可相加。1219ms是reqlog.startedAt到createdAt间隔，含计量／记录开销，不是精确供应商耗时；未查询latency_ms。
首页dock完成时短暂通用空态、持久API及完整task页恢复正确的观察保留；未据此宣称性能或UI缺口已修。

本轮私有证据：`/Users/stonesmoker/.codex/ai05d-evidence-20261213/remaining-matrix/`，
包含两份`*-forward-result.json`、原run日志与`*-forward-run-evidence.json`、`forward-production-reconciliation.json`及离线复算脚本，
候选／真实PG／Docker／独立审查／阶段计划及各修正前派生字节的保留收据。旧证据不覆盖。

最终固定新样本独审`independent-final-forward-result-review.json`通过，SHA256
`5cab776cf29cbc694d0320ad4dc12e8697dcc8edb2658e2f7d0c29c0190009e9`；独立临时复制复算相等，
回链false和1micro差异负例均拒绝，原证据未写；此审查不代表全D／E05或新应用源码通过。

## 历史检查点：新样本补验前

更新：2026-12-13，America/Los_Angeles。承接[186](186-ai05c-cancellation-observability.md)与[183](183-xiaoyu-acceptance-followup-batches.md)。
两仓固定诊断／固定样本独审已完成，文档PR899／main6d72b82e六门及652真实PG通过；主干Sonar历史ERROR不变。
随后用户批准平台最小精度修正及发布：PR797正常合入aaaa8e13，v0.33.38已由stonesmoker本人production审批部署。
生产主机固定镜像digest、healthy与内部health通过；新镜像实际隔离DI／两次HTTP身份通过，15复用镜像内容相同。
Yucer仍v0.1.182／693d8ace、Atlas仍v0.10.5／076f87ac。本批没有新模型、生产业务／计量写入、历史回填或诊断重跑。
历史固定四条回链仍失败；新写精度代码已上线，但新生产事实的关联验收尚未采样，不能与历史修复或全D结案混称。
取消usage／费用及供应商ACK保持unknown，其他五类必验异常矩阵保留。

## 本轮平台精度修正与v0.33.38上线

仅平台`vxture-platform/vxture-platform`应用三个文件：
`bff/platform-api/src/platform/token-usage.service.ts`将INSERT RETURNING created_at转为text并将返回类型改string，
原样回填timestamp，不经JavaScript Date；现有单测夹具同步，新增同包`token-usage.precision.spec.ts`真实PG回归。
费率、Credit公式、事务／幂等键、依赖、DDL和workflow均未修改；历史原始事件与幂等记录没有回填。

| 环节 | 精确身份／结果 |
| --- | --- |
| 平台PR | [797](https://github.com/vxture-platform/vxture-platform/pull/797)，head4f75bb8ae2760e2dfd1cb348a4833e2fae6ed7ec |
| 正常合并main | aaaa8e138bae36e182aa8e35fcc03b4f167c8076，tree与审查head一致 |
| 精确PR／main原检查 | PR49122609687／main49124192113；五必需、Format及实际外部Sonar全部通过 |
| 本地及CI回归 | 冻结pg8.20.0／pg-types2.2.0；707包测试通过、44条件跳过；新增12真实PG实际执行、0跳过 |
| 有效负例 | 移除修正后10个微秒案例失败、2个毫秒对齐通过；恢复修正12通过；同键恢复保持raw／幂等各1、原始快照和carry不变 |
| 发布tag | v0.33.38，annotated对象baaa24bcde41ba45fd519a57a8fb1c408c07aa57，指向aaaa8e13 |
| 原构建 | [49191741384](https://github.com/vxture-platform/vxture-platform/actions/runs/49191741384)／attempt1成功，platform-api重建1个、其他15个复用成功 |
| production部署 | [49191741361](https://github.com/vxture-platform/vxture-platform/actions/runs/49191741361)／attempt1成功；GitHub approvals只读记录为stonesmoker本人approved，代理审批0 |
| 实际主机证据 | 非preview的容器行显示新digest且healthy；实际pull、up和内部platform-api health均通过；未把预览重建行当作真实部署 |

新`platform_bff-platform-api`的amd64 manifest为
`sha256:8e7d67bb9dea9f52c68bb7f60144f5c56cedf8c050b949fe246f63bf95c4b86a`，config为
`sha256:8fd1146483f414e3babcf87942258377d89da7a80281cb873360c5887da9c497`。
GHCR直接读取manifest／config、官方Docker精确digest拉取和save归档的8层压缩摘要／大小／DiffID均验证。
另外15镜像的amd64内容与v0.33.37逐个相等；其旧构建版本身份不冒充本次新构建。
ACR只据原构建成功及生产主机固定digest拉取／容器证据，未宣称直接读取ACR registry。

精确正式镜像在本机internal网络、无公开端口／生产凭据条件下实际DI启动通过，
正常启动对synthetic本地PG读时区成功、两次health200均为v0.33.38／aaaa8e13／production，buildTime2026-12-14T01:27:34Z。
该环境无业务schema，未发送带授权的usage写入；证明启动与身份，不代表全平台业务readiness或新的生产回链事实。
所有本批临时容器／网络清理；初次下载超时和本地验证器错误保留，未当通过或生产故障。

Trivy0.77.0官方镜像按digest读取，两版精确归档使用同一漏洞库扫描：v0.33.37和v0.33.38均22HIGH／6MEDIUM，
新增／清除均0，全部位于官方Node基础镜像自带npm。不是零漏洞；不将存量基础镜像问题混称本次依赖升级，原OSV门仍通过。
后续基础镜像npm瘦身／修复需要具体范围，不在本次精度修正中暗改镜像构建。

独立公网只读核验：平台gateway health200；Accounts正常OIDC discovery与公开JWKS200；Yucer正确/api/health200仍v182／693d8ace。
Accounts公网/healthz读取失败及Yucer旧/healthz重定向保留为观察路径边界，不宣称服务故障或由此次发布修复。
生产platform-api身份以主机精确digest／健康、已验证镜像身份为依据；公网gateway不是内部API的新版本证明。

相较v0.33.37发布范围还包含此前已合入的Jadera人工运维脚本及CI验证、已执行的固定只读诊断；完整11文件已核。
这些人工入口未因正常deploy执行；无Jadera切换、DDL／seed、生产用量重放或历史回链修复。
本次修正解决后续写入代码路径的精度问题；原四条历史异常仍保留，新生产调用关联验收待后续有界真实样本。

## 本批五项与进度

| 编号 | 交付 | 当前证据 | 状态 |
| --- | --- | --- | --- |
| D01 | 固定五调用基线、异常矩阵与C样本身份 | 原五调用32428tokens／525757microCredit保留；矩阵列出成功、取消、传输重试、fallback、部分失败、丢响应、回放及取整；两次后台记忆身份按源码派生精确匹配 | 基线／矩阵通过，不代表全部异常场景通过 |
| D02 | 正常运营读取；必要时固定范围只读诊断 | Opera原运营登录恢复，固定task读到5条且已到末尾；缺失原始事实的两仓诊断已获授权、独审并正常合并；本机Docker及正确角色SQL通过 | 通过：精确主干／production本人审批／各一次固定生产查询及清理均完成 |
| D03 | 优先复用既有样本，避免重复收费 | C的三次前台调用及两次后台记忆共5条已关联；本批新模型发送0次、业务写入0次 | 样本复用进行中；其他必验异常场景仍未通过，未追加收费探针 |
| D04 | 四维token、费率、取整与回执逐项对账 | 两次前台成功13286tokens＋两次后台记忆6014＝19300；原始四维、绑定费率、幂等与商业回执已读回，成功部分656062microCredit；四条ID匹配而精确时间回链失败 | 四条成功四维／费率／换算及wholeDue对应回执通过；原四条历史精确时间回链失败；后续写入代码已随平台v0.33.38上线，新生产样本未验，取消unknown及完整结转未核实 |
| D05 | 独立差异审查与结案 | D专属独审通过，新增9项PG反例、4项清理退出码及触发器漂移反例通过；两仓PR及精确主干原门、实际Sonar均通过；工程与必验矩阵独审通过 | 工程独审通过；生产固定样本差异已冻结并通过最终独审；固定样本文档PR899检查已完成；本次发布台账按正常文档PR收尾，全矩阵未完成 |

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
上述固定只读诊断阶段没有修改；随后获批的前向精度修正已按文首记录上线，未回填历史关联或重放计量。

### 取消与日志遮罩

取消条usageSource=absent、cancelledBy=client、status=error，input／output／total／两缓存／billedAmount均NULL；
生命周期为原attempt580c242e的aborted。平台固定范围没有raw、幂等或商业事件；
可说“尚无此请求的平台计量事实”，不能说“供应商未计算／免费／最终已结算”。供应商ACK仍unknown。
两个成功前台的原transport attempt均succeeded；两记忆没有lifecycle行，输出原样保留，不补造事件。

GitHub自动遮罩影响Atlas ordinal2请求键中段以及ordinal5 startedAt秒字段，原日志／JSON含`***`并完整保留。
第二条按固定SQL的ordinal、原已知请求键、正常Opera精确ID及平台完整请求键关联，
不能宣称Atlas遮罩键已逐字读回；第五条遮罩时间不恢复、不参与延迟计算。没有为绕过遮罩重跑诊断。

### 后续修正与补验工作包（仍属D，未自动扩大授权）

1. D04前向关联修正：另获用户明确批准，PR797、真实PG反例、原门及v0.33.38发布已完成，见文首。
   尚需新生产事实有界关联验收；历史回填仍须单独准备范围，不修改append-only原始事实、不重复扣费。
2. D03隔离异常补验：以实际服务及PG验证传输重试、fallback、已报告部分用量、丢响应／同键重放、
   取整与结转阈值，按logical／transport／report／commercial层记录。纯本地反例不标作生产验收。
3. D03／04必要真实样本：先复用可授权的既有记录；仍缺的生产证据逐项固定对象、调用上限、费用和停止条件，
   另取具体范围，不在生产盲目故障注入、自动重放或新发模型。没有明确调整原必验范围前，不将其改成递延。
4. D05最终独审与E05：固定样本独审、缺陷修正和原矩阵逐项证据分别通过后，才可评估全D与父批结案；
   AI06的六项真实身份／beta递延和B性能缺口继续保留。

## 必验异常矩阵与未完成项

| 场景 | 已有生产样本 | 当前缺项 |
| --- | --- | --- |
| 正常成功／后台记忆 | 2前台成功＋2记忆，共19300tokens；旧五调用基线保留 | 四维／费率／换算及wholeDue对应商业回执已核；历史关联未回填，前向代码已上线而新生产事实未验 |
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

## 本次平台修正／发布证据及批次状态

证据根仍为`/Users/stonesmoker/.codex/ai05d-evidence-20261213/`，新增`precision-fix/`保存scope、
冻结安装、源文件指纹、12真实PG／负例／707包测试、类型／lint／build／DI、PR／main实际检查和正常提交hooks。
`release-v03338/`保存tag／构建、16镜像manifest与config比较、官方Docker归档校验、实际镜像启动、
两版同库scan、本人审批／完整生产部署日志及选取的非preview主机证据、公网只读验证。
当前不能把固定样本独审沿用为新代码独审；本次源码自查／真实反例／原CI／Sonar的具体证据独立列示。

已完成AI00审计、AI01至04共54项实施、AI05-A6／B5／C5当前范围，D02固定读取及固定样本D05独审；
D04前向修正发布完成。剩余为新生产回链样本、历史关联处理决定、五类异常完整矩阵、全D最终审查与E05；
AI06六项真实身份／beta继续递延，B响应性能与查询观测缺口保留。取消费用／供应商ACK仍unknown，不记全D通过。
