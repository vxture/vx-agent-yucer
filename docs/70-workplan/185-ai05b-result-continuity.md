# 185 AI05-B 业务成果续接与异常恢复

日期：2026-12-09，America/Los_Angeles。用户已批准按[183批次计划](183-xiaoyu-acceptance-followup-batches.md)执行。
状态：进行中，未通过本批退出标准；AI05-A六项已完成，不重复其业务写入。

最新工程检查点：PR880已合并为56a90d8f；v0.1.174独立构建、精确镜像、实际扫描、
隔离启动及清理通过。仓库vxture/vx-agent-yucer的deploy48311205357经stonesmoker本人批准，
实际部署及主机／公网版本核验通过；不得将工程发布记为原child页面恢复／B真实验收通过。
用户确认平台已恢复；同账号身份和业务页面已恢复，原续接child正常UI仍有读取超时。
B03已建立唯一fresh_sources子任务，尚待当前项目显式关联及有用续跑；无B模型轮次或业务保存。

## 范围与执行顺序

| 编号 | 本批动作 | 完成标准 | 当前结果 |
| --- | --- | --- | --- |
| B01 | 读取原客户／拜访通过样本及A原项目回执，从真实持久成果建立续接包 | 当前对象版本、回执和非空completedResults精确一致；旧授权不继承 | 原项目续接子任务已落库，当前来源／两条系统定位记录／空授权核实；有用续跑待验 |
| B02 | 保留有用成果，仅选择所需资料继承到新任务 | 所选正文精确、未选正文／历史／业务表单／旧grant缺失，当前业务来源非空，实际完成一轮有用工作 | 待执行；不能用回执继续替代此路径 |
| B03 | 验证来源变化拒绝旧正文及从当前资料恢复 | 旧派生内容暂停；合法非空业务来源可恢复并实际续跑，撤权仍阻断 | A自有写入造成真实来源变化，可复用；恢复与续跑待完成，撤权负例先隔离 |
| B04 | 刷新、板块切换、迟到／丢响应与同key恢复 | 当前任务／焦点及私有内容边界保持，原key不创建重复任务或业务变化 | 原续接UI异常后只读找到唯一子任务，未重复点击；正常页面恢复阻塞，未记整体通过 |
| B05 | 对照carry／return、单note继承与模块隔离 | 影响项按范围回归并独立审查，证据说明真实／隔离／未覆盖边界 | 候选172项离线及5项真实PG回归通过；真实成果验收仍待完成 |

先完成原项目receipt继续和一轮只读成果分析，再验选定成果继承与来源恢复。
分析不保存或发布业务，不重新执行已完成里程碑，不新增平台诊断或取消探针。
若发现缺陷，先最小复现与安全审查，修正继续走PR、精确主干及必要发布；本人生产审批门保留。

## 当前生产与真实案例

生产预检为v0.1.173／5a4fa56d／build2026-12-09T09:40:11Z，公网health200。
原项目task007d12cd的step19fb8b6e succeeded，receipt4739cbd8关联原projectfaef58af、
version0799b804，原ask_always grant已耗尽且不在本批复用。

从正常界面仅点击一次“基于回执继续”，服务端于11:18:50.979 UTC创建子任务a699e206，
requestId为原receipt4739cbd8，revision1、独立session。原界面随后任务服务暂不可用；
先保留未知响应，不重发。正常任务清单只读定位同requestId唯一子任务，随后完整child GET核实：
account／access／project／opportunity四条当前context来源，项目版本0799b804；
仅execution-receipt及task-continuity两条系统定位记录，messages／turns／business-form均0。
独立child execution GET返回steps／receipts／grants全部空，不把定位记录里的grantsCopied=false单独当授权证明。

回执继续继承用户目标和已验证结果定位，不复制父消息、旧业务表单、私有材料或授权。
该子任务refs沿用原context角色；如后续需要显式目标，应在合法新任务中正常关联，不能偷偷提升旧父的角色。
只读GET成功不等于页面恢复或实际模型续跑；目前正常子任务链接及一次显式reload均曾返回暂不可用，
尚在定位读取链路，不能把空子任务当B通过，也不能由UI失败推断子任务未落库。

## 本地验证与边界

修改前基线离线120／120及真实PG5／5通过，零失败／跳过／取消。
包含task continuity、selected inheritance、fresh_sources、真实HTTP及client模块／迟到响应边界，
PG为durable receipt上下文、同key／多回执幂等、百源上限及seed原子并发／回滚。
应用实际角色yucer_svc非superuser／非bypassRLS；fixtures使用本地stonesmoker管理员建立和清理。
本地库无applied_ddl账本，初次42P01保留，未创建DDL或冒称完整CI角色wrapper；
前后12张fixture表count一致；修改前基线业务源文件与v173一致。模型stub不替代真实供应商续跑，
不把隔离撤权或不同身份反例当作真实多成员／租户验收。

## 读取阻塞的最小修正候选

真实PG及实际readPrivateTask计数证明：相同access／account／opportunity／project四来源，
普通任务读取8次source、3次store.load；回执续接child读取24次source、31次load、14次systemDrafts、
各14次memory／knowledge依赖、2次identity refresh及2次receipt。原调用全部串行source阶段叠加，
在每source额外1400ms的受控延迟下，服务端35132ms仍正常返回，实际客户端的原30秒GET期限
于30005ms超时。这能复现与生产相同的外观，不证明生产唯一根因或实际依赖耗时。

最窄候选仅将task-service的一处及task-continuity前后两处独立source循环改为每批最多4个并行。
每批allSettled结清后按输入顺序抛出首拒绝，仍验证完整kind／id／version；初末阶段分别实际读取，
无跨阶段／请求缓存，不改原权限、来源、回执、父revision校验、事务或30秒期限。

外部两源overlay复用实际helper，在相同1400ms条件下耗时9393ms；最终实际仓库接线源耗时11060ms，
两者真实客户端均打开child成功。正式对比使用实际接线的35.1s→11.1s；各为单轮受控样本。
24 source／31 load／14 systemDrafts／各14依赖／2 fresh／2 receipt全部保留，source最大在途4。
无延迟单轮1849→1317ms仅作观察，不作稳定性能承诺。四项中途负例分别在第二次fresh撤权、
末阶段来源不可读、真实PG父revision改变及真实PG项目改变时拒绝，返回时inFlight均0。
实际代码已接线，候选离线172／172、真实PG5／5、Node22类型及生产构建88页通过，零失败／跳过／取消。
新增helper三项验证上限、顺序、同步拒绝、结清和不缓存；两项实际服务接线测试覆盖两轮来源读取、
最终刷新后的变化拒绝及continuation非空结果。旧串行源码两项接线测试均预期失败，候选通过。
另外65项相关服务／依赖／继承测试及DS精确版本／错误信封／文档编号检查通过。
独立审查及远端PR／main／必要发布继续；尚未修复生产验收阻塞。

## v174发布准备及当前本人审批门

PR880精确head815e3bd5的代码树与squash main56a90d8f一致；两者六必需检查、
真实PG643／643、普通4334通过／638数据库条件跳过、HTTP14及生产构建88页通过。
PR实际Sonar门OK，新覆盖率96.2264%、重复0、Bug／漏洞／热点0，保留一条有意的
S9382批次await提示。主干实际Sonar分析9e636990仍因历史previous_version基线为ERROR；
相对95b1，4273→4271项：新增helper一条S9382、删除原三处同类提示，原复杂度22→19。
5个Bug和10个漏洞身份精确不变；CodeQL9个旧medium无增减，不能表述为主干Sonar全绿。

| 工件 | 本次核实值 |
| --- | --- |
| 发布 | v0.1.174／56a90d8f1cfb22d08d64a9cbfd8ca5746f99cdc9 |
| 独立构建 | 48300621901／attempt1，成功；buildTime2026-12-09T12:21:00Z |
| Manifest | sha256:2372b1e0464e1b592209f7fe77f8ba49af28fb090e4f7a745ca56d10475e92e8 |
| Config | sha256:2ab0b1367f319473e30992e7f4bef8fe3065d18d0c67643ab518a6ff233297b9 |
| 发布记录 | artifact16284365546，554bytes，ZIP SHA25637857f3e51edff3afb7821a60346f81c7a7769e0c678ec041e7af8700909db26 |
| 实际扫描 | Trivy2354442267，针对同digest，HIGH／CRITICAL0；不是宣称全部等级无漏洞 |
| 生产晋升 | 仓库vxture/vx-agent-yucer，deploy48311205357选定上述构建；stonesmoker本人批准，部署成功 |

两次本机原始pull各180秒超时，均未启动容器；第一次主机完整下载472.77秒中断，
未生成归档，原失败与partial记录保留。之后一次明确的Range恢复将候选prefix当不可信输入，
严格校验206／Content-Range／Length，并将完整合并层重新送入原压缩SHA／大小／DiffID校验；
87.045秒完成全部10层。旧cache全部文件前后SHA不变，不回写原失败结论。
独立复核实际87MB归档、12个blob及全部DiffID后，经官方Docker29.10.1导入，原RepoDigest保持。

原隔离验证器及probe未修改，仍实际执行一次原180秒pull；完整缓存后本次成功。
实际nonroot／仅内部网络／无主机端口和挂载／cap-dropALL／no-new-privileges／scheduleroff，
两次health200均匹配v174／56a90d8f／buildTime。容器及网络清除，外层仅清理本次新增镜像，
最终镜像inventory与导入前相同；无force或prune。此为镜像启动证据，不是生产业务验收。
上述获取、导入、启动和清理脚本仅在私有证据目录，无仓库依赖、DS、DDL或工作流修改。

owner已本人在GitHub批准，部署13:30:15／16 UTC两次主机health核验通过，独立公网health200
为v174／56a90d8f／production／buildTime12:21:00Z；部署没有重建。实际远端ACR拉取及
RepoDigest／ConfigImage／Id／provenance守卫成功，GitHub日志部分摘要被掩码，不能描述为
独立SSH读到了完整原始digest。独立报告见production-promotion/independent-review/。

## 上线后的中央身份入口阻塞

在同一原child URL正常reload后，页面显示“暂时无法确认使用权限”，一次正常重查未恢复。
原execution GET返回execution_unavailable；正常/auth/session返回authenticated=null、
SESSION_STATUS_UNAVAILABLE／retryable=true，不能据此推断会话已注销或要求重建任务。
既有/api/status显示DB／Redis可达，两个后台任务均出现“Platform token exchange failed (502)”；
auth为central request unavailable。Accounts正常入口也显示“暂时无法登录”，一次重试仍相同。
这是当前身份集成不可用的观测，不是最小来源并发修复已通过生产验收的证明。

只读既有GitHub发布记录发现另一仓vxture-platform/vxture-platform的v0.33.32／9a616ab0
deploy48302694246于13:29失败；日志明确Compose preview failed且没有执行容器操作，
因此不能把该发布失败直接归因为Accounts异常。未新建或运行平台诊断、SSH、重启或配置变更。
用户已明确由另一个任务处理平台；本任务停止平台推进，前次一次性平台诊断授权不复用。
仅私有准备过的诊断候选不发布、不执行；当前B模型轮次／业务写入仍0。
用户要求以后每次GitHub审批消息明确写出仓库、版本及具体运行链接，后续遵循。

随后正常/auth/session恢复authenticated=true且仍为原actor／workspace210；正常控制台确认
同工作空间Yucer Business订阅有效至2026-12-11、3／5席位。Yucer页面在BIZ壳与
“尚未开通”之间波动，不能按后者认定真实订阅缺失。对原child的一次正常浏览器reload
于10080ms完成，后续正文读回仍为a699／revision1／requestId4739／当前项目0799，
messages及turns均0；另一次AX读取因浏览器CDP超时失败，不推断服务端请求未完成。
原execution读回仍为step succeeded及唯一receipt4739、原授权remaining0。
上述只证明原任务与成果仍可读取；正常页面尚未恢复有用续跑，B仍待完成。

旧客户task5094当前revision6／draftc158与保存时不同，execution显示result_unavailable。
源码证明该状态由原始持久回执存在但当前safe校验未通过生成；表单变化本身不隐藏回执，
具体当前来源／权限／临时身份原因尚未确定。保留v169历史保存及独立读回通过，
本批不重做客户保存、不推断回执丢失；当前主样本为仍可见且版本一致的项目receipt4739。

B03采用明确的恢复语义：旧A父因其真实保存导致来源变化而停止交付；从fresh_sources建立干净
新阶段，原父只有context所以初始targets为空仅属中间态；随后在正常项目页面显式重新关联
当前项目为target，再实际完成有用只读分析和刷新核对。两次独立源码审查确认该路径合法，
但尚未执行生产验收，不能称为自动目标恢复、旧正文复活或真实多成员撤权验收。

## 平台恢复后的真实续跑与第二个最小候选

用户确认平台部署成功后，正常/auth/session为authenticated=true、productAccess=ready，
仍是原QA账号／工作空间。原项目execution读回仍为同一步骤及唯一receipt4739，项目版本0799，
原授权remaining0；不重复A保存或“基于回执继续”。a699正常GET可读但UI仍到30秒失败，
不能把浏览器CDP超时或历史列表“还没有任务”推断为任务未落库。

B03在正常旧父007d界面观察到来源已变暂停旧上下文；明确选择fresh_sources恢复，
预览changed1／unavailable0、targets0、materials0，填写只读新目标后仅创建一次。
唯一child c9580208已读回revision1、references／messages／turns均空，唯一系统草稿为
fresh_sources继承manifest、parent007d／revision3、selection／sources／selectedTargets全空。
这只是新阶段中间态，不是B03通过；旧正文和旧授权没有恢复。
正常“带此任务继续”到交付列表保留同一c958与跨板块标记。独立展开原项目确认原里程碑
已完成、待客户验收、完成日期12-08及原说明；未点击任何原生保存。

正常列表菜单“编辑项目”使用window.location.href重建整页，导致仅内存的显式carry丢失；
同菜单新增里程碑也相同。最小UI候选仅把这两处改为组件已有router.push，href保持原样，
保留刷新后恢复本板块任务的既有设计，不持久化carry、不新增任务或伪造表单绑定参数。

读取候选新增同scope的TaskStore.record，只读任务行；lineage初末版本校验由完整load改为record。
原31load变为7load＋24record，匹配五类任务元数据SELECT169→73，原24次source、各14次
memory／knowledge依赖、14次systemDrafts、2次身份刷新及2次receipt均保留。无缓存、
无合并依赖边界、无超时扩张；完整内容读取和写入事务不变。依赖绑定不增加task revision，
因此每个边界仍重新读取真实依赖，不以revision未变作为复用依据。

同一实际PG／客户端harness每元数据SELECT额外250ms时，旧服务端44.203秒／客户端30秒超时，
候选19.620秒／客户端成功。无延迟单样本1.413→1.618秒，不作稳定提速承诺；受控延迟
仅证明重复投影读取开销及该条件下的可用性，不证明唯一生产根因或线上已修复。
82条离线、4条真实PG、类型检查通过；测试清理增补后2条PG及类型复验通过，均零跳过。
四项中途身份／源／父revision／业务变化仍拒绝，新增依赖绑定后撤销且revision不变的
两项真实数据库反例先证明私有canary可读、后证明拒绝，无正文泄漏。
完整冻结清单、原无效延迟尝试限制、实际调用计数、清理与独立审查保存在lineage-record-candidate/。
额外43条既有会话／路由测试、Node22生产构建88页、DS精确锁定／错误信封／文档编号及diff检查通过。
读取及两行导航分别完成独立审查无阻断；候选尚未发布，最终远端门与上线后原案例验收继续，
不得把本地实验或空child记为B通过。

## 剩余与证据

本批仍须完成可用页面恢复、有用业务成果续跑、具体选择继承、来源变化恢复及影响范围真实走查，
最后独立审查并回填181／183／索引／记忆。AI05-C、D和E05继续待执行，AI-06六项继续递延，54项能力数不变。

本地证据/private/tmp/yucer-ai05-B-20261209/：production-preflight.json、
project-receipt-continuation-first-observation.json、project-receipt-child-preflight.json、
local-validation/summary.json及independent-plan/。私有验收工件不进入公开仓库。
