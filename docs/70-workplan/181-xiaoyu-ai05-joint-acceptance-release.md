# 181 小聿 AI-05 联合验收与发布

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
详见[187](187-ai05d-metering-reconciliation.md)及私有`controlled-validation/usage-only/production/`证据。

历史检查点（2026-12-13，America/Los_Angeles）：本轮新生产正常样本及两仓固定只读补验完成。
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
详见[187](187-ai05d-metering-reconciliation.md)。

## 历史检查点：新样本补验前

最新检查点（2026-12-13）：AI05-D平台前向精度修正已发布v0.33.38／aaaa8e13，
PR797精确主干原门／实际Sonar通过，新增12真PG零跳过、707包测试通过／44条件跳过。
构建49191741384／部署49191741361均attempt1成功，production本人stonesmoker批准；
正式镜像精确摘要、隔离DI与两次HTTP身份、生产主机固定digest／healthy／内部health通过，15复用镜像内容相同。
新旧镜像同库scan均22HIGH／6MEDIUM、全部基础镜像npm、新增0；不宣称零漏洞。
原四条历史关联未回填、新生产事实关联尚未采样，发布不代表全D通过；取消费用／供应商ACK仍unknown。
A6／B5／C5当前范围完成，D五类异常矩阵／全D审查及E05未完成，AI06六项递延；Yucer182／Atlas0.10.5未再发布。
详见[187](187-ai05d-metering-reconciliation.md)。

## 历史检查点：固定生产样本对账

此前检查点（2026-12-13）：AI05-D两仓固定只读诊断经stonesmoker本人production审批，
平台49089186745／Atlas49089213218各一次attempt1均success并清理，未发布应用／新发模型／重放计量。
原task五条记录读回：四成功19300tokens、缓存拆分及绑定费率逐条复算656062microCredit；
首条wholeDue1／商业事件与pool覆盖1，其余wholeDue0／事件0，已读回执一致。
四成功原始事实／幂等唯一，ID回链匹配而完整时间戳回链失败，关联缺陷未修；不能据此推断财损。
取消原始usageSource=absent、tokens NULL、平台无raw／幂等／商业事件，费用与供应商ACK保持unknown。
固定样本最终差异独审已完成，文档收尾中；D关联修正与重试／fallback／部分用量／丢响应回放／完整结转矩阵未通过，
全D和E05父批尚未结案，AI06六项递延。生产应用仍Yucer v0.1.182／693d8ace与Atlas v0.10.5／076f87ac。
本次两仓PR158／795及精确main原检查、实际Sonar和工程独审通过，详情见[187](187-ai05d-metering-reconciliation.md)。

## 历史检查点：C限定范围验收完成

此前检查点（2026-12-12）：C02两仓工程改造已发布，Yucer v0.1.182／693d8ace与
Atlas v0.10.5／076f87ac及配套DDL均owner本人批准上线。Yucer独立build49000713275／1、
deploy49003840027／1的审批后同清单／tag／SHA核验及主机两次health通过，公网身份匹配；
Atlas deploy49000167126及只读运行49003545353核对实际容器digest与精确镜像一致。
两仓独审、精确PR／main必需检查及实际镜像隔离启动通过，Yucer真库652项零跳过。
Yucer主干Sonar历史ERROR保留，5个BUG／10个VULNERABILITY不变。
用户已恢复原空间访问，正常成员task／run／execution入口与调用身份关联已核实。
C03首次提前完成的取消无结论记录保留；另行获批的额外一个样本在精确adapter在途时停止，
Yucer interrupted／Atlas aborted，旧成功答复保留，无取消后新模型／工具事件，C01至04当前范围通过。
C05一次明确恢复使用独立request／logical／attempt成功，刷新后三turn／五message、新旧答复保留；
C01至05当前限定范围证据及最终独审通过，文档按原PR／精确主干检查收尾。
恢复前台主调用6615tokens；取消usage与供应商ACK均unknown，
独立post-commit memory未全枚举，不把上述tokens当task账单或宣称零费用。
额外取消／原恢复额度均已用完，不再追加模型，生产业务写入0次。
AI05-A六项、B五项及C五项当前范围证据完成，D五项及E05待完成，
AI06六项递延。详情见[186](186-ai05c-cancellation-observability.md)。

## 历史检查点：v181与B范围收尾

此前检查点（2026-12-10）：生产v0.1.181／7ba0c2e6，独立build48554878407／1、
deploy48560334975／1已owner本人批准并核实主机两次health与公网身份，实际Deploy ref为v0.1.181。
AI05-A六项完成；原B01仅一次只读续跑获得持久未截断答复，并通过精确刷新与执行空态对照；
旧v178至180失败保留。B02选择继承／有用工作／导航环通过，本轮父子资料指纹与排除项不变。
B01至B05五项当前单账号范围证据通过，最终独立审查0ae559f5完成，60项指纹匹配；
AI05-B按本次文档PR及精确主干检查收尾。响应约5分24秒仍须优化，查询／prompt观测缺口保留。
C五项／D五项及E05待完成，AI06六项递延；54项能力实施数不变。详情见185。

## 历史启动：AI05-C取消与观测设计

AI05-B当前单账号范围五项已完成；PR890／精确main e5ecaed4六门及真实PG651通过，
实际主干Sonar历史ERROR条件不变。用户继续下一批，[186](186-ai05c-cancellation-observability.md)
拆分C01至05：精确观测、停止能力、有界真实取消、终态／用量核对、明确恢复与独审。
C01已核对Yucer v181公网身份、Atlas v0.10.4最近部署和精确源码；用户恢复运营登录后，
原任务3个主调用／1个独立后台调用的逻辑ID及tokens关联一致。现有终态日志不能证明精确在途attempt，
运行中turn数据库触发器也不允许写入实时artifacts。
C02仅契约设计，尚无代码／DDL变更；没有发新模型、取消或业务写入。C／D及E05未通过，AI06递延。

## 历史执行：AI05-B成果续接至v177

以下保留B批早期各次修复与失败，当时生产v176／529bc6ed；最新发布以文首v182检查点及186为准，B范围结果见185。
用户批准B按[183](183-xiaoyu-acceptance-followup-batches.md)执行，A原项目已于v173保存。
原receipt4739的一次正常“基于回执继续”已创建child a699e206／request4739，当前项目0799来源、
execution-receipt及task-continuity定位和空执行授权已独立核实；未复制业务表单或父聊天。
后续正常页面读取受阻，有用模型续跑及选择性成果继承未完成，不能以空子任务创建成功关闭B。

受控本地真实PG剖析确认24次来源串行读取相较普通任务8次，1400ms/source条件使真实客户端30秒
超时、服务端35秒仍成功。仅三个独立读取循环固定并发4的候选保留原24调用及初末完整复查，
实际仓库接线同条件约11.1秒客户端可用（初overlay9.4秒另存），中途撤权／源／父revision变化仍拒绝。
生产唯一原因尚未证实。最小修复PR880已合入56a90d8f，v174独立构建48300621901、
实际镜像扫描及原隔离启动／清理通过；Yucer仓库vxture/vx-agent-yucer的deploy48311205357
经owner本人批准，主机及公网版本身份核验通过。
原两次pull超时及主机首次下载失败保留，最终同digest经完整字节校验的明确恢复／官方加载后，
原验证器实际启动成功。172相关离线及精确PR／main643真库通过；B有用续跑仍未完成。
上线后既有身份校验出现central request unavailable／平台票据502，Accounts入口同样不可用，
DB／Redis正常；未新增B模型或业务保存，不将工程发布冒称B通过。详见185当前阻塞。
随后用户确认平台恢复，同账号productAccess=ready且业务页可用；a699正常UI读取仍超时。
B03已一次创建干净fresh_sources子任务c958、carry到交付列表；进入编辑页的整页刷新会丢失
本次浏览carry。当前候选减少lineage重复完整历史读取并修正两处站内导航，82离线／4真实PG
及类型通过，尚待远端检查及发布。原业务和唯一回执未重做，B有用模型轮次仍0，不记B通过。
第二最小候选PR881已合并64b031fa，六门及646真PG／4336普通／HTTP14通过，PR实际
Sonar OK且无新问题；main历史问题集合保持。v175独立build48333833351／attempt2完成，
原attempt1仓库OAuth连接重置失败保留。实际回执／原始OCI／Trivy2356079331 HIGHCRIT0、
完整10层归档、官方加载及原隔离运行／CLEAN清理独审通过。Yucer仓库vxture/vx-agent-yucer
的deploy48340883464已由owner本人批准并成功上线，主机及独立公网175身份一致。
B03同一c958已显式关联当前项目、有用只读答复succeeded（同时truncated=true）、保存私有参考
及刷新持久化；B02两次预览失败未创建child，原a699页面仍不可用。下一仅观测读取阶段候选
PR882最终head已修正首轮8条CODE_SMELL，正常合入529bc6ed，精确PR／main六门和647真PG通过，
PR实际Sonar新问题0，主干4271项历史问题不变。v176构建48365753367／attempt1、实际镜像扫描／
完整归档／官方加载／原隔离启动及CLEAN清理独审READY；Docker首次inventory失败与授权官方
恢复过程保留。Yucer deploy48373024219已owner本人批准并成功上线，主机两次health及独立公网
176／529身份一致。正常CUA诊断显示原a699读取59512ms／identity114、c958预览23759ms／identity44，
与派生记忆前后verify触发fresh的调用链吻合。下一候选仅两个独立记忆依赖循环有限并行，
保留所有原fresh／来源／版本／权限检查，无缓存或超时调整；PR883已合入c76bc10a，
精确PR／main六门及649真PG通过，实际Sonar无新增、原4条串行提示清除。原新增测试import及
服务角色分组失败已最小修正、证据保留。v177完整镜像／扫描／原隔离运行及CLEAN独审READY，
deploy48398869331预检通过等待owner本人production审批，生产仍176。
不把工程上线、诊断或B03进展替代B整体通过。
详细真实动作、影响回归、候选与未决见[185](185-ai05b-result-continuity.md)；C／D及E05继续待验，AI-06递延。

## 历史结果：v173上线，AI05-A原项目保存闭环通过

owner本人批准独立deploy48276158785，v0.1.173／5a4fa56d于2026-12-09 02:15 PST上线。
审批前后同build48273081340／attempt1的真实发布记录、artifact、镜像digest及运行身份一致，
主机两次health及独立公网health200，部署未重新构建。PR878、精确main六门、643真库、
实际镜像扫描及最终隔离启动通过；main Sonar历史ERROR及CodeQL9旧medium无新增。

原task007d12cd／draft97fc6116／step19fb8b6e在未过期且来源仍当前时，按原差异仅点击一次授权执行，
receipt4739cbd8／grant eedc1b95于10:21:35.168 UTC关联原projectfaef58af；step succeeded、
ask_always／max1／remaining0。独立正常交付页及原生表单读回done、due2026-12-10、
completed2026-12-08、原名／序号／说明不变，验收为空、金额0，业务和同一回执刷新一致。
旧任务来源因已保存而改变，旧正文暂停使用，完成记录及业务入口保留；成果续接归AI05-B。

[184](184-ai05a-project-save-reliability.md)记录A六项当前范围通过及独立审查。累计AI-00至04不变；
B／C／D各五项待执行，E01及本批E02至04通过、E05父批结案待后续，AI-06六项继续递延。
本次原项目完成不倒推旧503根因或历史失败为成功，不扩大为生产并发故障注入、provider取消或异常计量通过。
证据/private/tmp/yucer-ai05-A-20261209/v173-original-project-save-and-readback.json及其独立审查。

## 历史执行：AI05-A原项目单次503，最小修正验证中

2026-12-09（America/Los_Angeles），用户批准AI05-A按流程执行。最新恢复仍为生产v171／671a964c；
原task007d12cd／revision3／draft97fc6116／step19fb8b6e、source2f9b21ed和实际交付基线均核实。
08:18:36.850 UTC仅点击一次“授权并执行”后返回HTTP503；当前任务未被清空，执行清单仍pending、
lastError=null，未读到可见grant／receipt，实际里程碑仍未开始／无日期、项目0%。
grant列表按当前session筛选，不能由空列表断定数据库无历史授权；503和空回执不足以证明完整回滚或唯一根因。
没有重复提交、重新准备、替换草稿、续期或新模型请求。

本地确认普通grant在同一25秒Serializable事务内重复五次完整远端身份刷新；虚拟慢依赖可复现超时，
真实PG反例证明候选减少为事务前一次、获锁后一次。嵌套检查复用仅本操作的当前身份，仍重读任务、
来源、记忆、知识与期限，原生写适配器保留独立权限核验。固定诊断只暴露阶段／错误类别／随机关联／
耗时／合法数据库错误码，不含正文、身份或原始错误；明确区分grant、batch、execute及response。
这定位一个确定代码缺陷，不宣称已解释此次生产503。详细任务、测试、旧失败和候选见[184](184-ai05a-project-save-reliability.md)。

累计AI-00审计和AI-01至04共54项能力已完成；AI-05未结案。A执行中，B至D待执行，E工程门随A推进、
实际晋升／结案未完成；AI-06六项真实公测隔离仍递延。下文保留此前规划和历史检查点。

## 历史检查点：v171已上线，AI-05剩余验收分批推进

2026-12-08（America/Los_Angeles）已核实生产v0.1.171／671a964c，run48231861455完成部署，
公网health与发布身份一致。PR876相关执行写入／后台读取协调修正已进入该版本；
不能继续把下文v170检查点中的“候选待发布”作为现状，也不能把修正上线等同原项目保存通过。
原项目task007d12cd／draft97fc6116／step19fb8b6e的实际写入和持久回执仍待复验。

原生客户ACC-0036保存／唯一对象／持久回执、普通模块隔离、显式carry／return、单note继承、
双目标复盘、仅A沉淀及内部行动结果已有通过证据；固定五调用32,428 tokens／525,757 microCredit
对账通过。剩余来源变化后非空成果续接／幂等、真实provider在途取消／恢复及扩展异常计量未关闭。
多成员／空间／租户／beta依用户决定递延；原一次平台计量诊断额度已用尽，不复用旧授权。

[182发布工程](182-independent-build-deploy.md)两仓PR786／877已合并，Yucer为b0145f63；
v0.1.172／build48249409428独立构建及真实制品校验完成，**尚未部署**。本机实际启动与两次health
通过，额外sysfs网络目录断言导致的原smoke FAIL保留，不追认未采集的namespace接口／路由。
原有主干Sonar历史ERROR仍保留，本次新增问题已修复且最终精确PR门通过。

本轮按[183后续批次](183-xiaoyu-acceptance-followup-batches.md)建立AI05-A至E共26项后续工作，
AI-05仍是未结案父批；下一执行入口为A原项目保存闭环，B接续，C／D可并行准备，E工程门贯穿并最终结案。
AI-06公测隔离6项继续递延。该规划轮仅更新台账；后续已获批AI05-A，当前执行以上方184记录为准。

以下检查点及原任务表为历史执行快照；当前状态以本节和183逐批结果为准，旧失败全部保留。

## 历史检查点：v170已上线，项目单次执行仍未核实

PR875最终远端`0f2d0679`／本地`600e2139`完整tree`8c43e5bd`一致；六门、4313常规测试、635真实数据库零失败／跳过、88页构建及实际PR Sonar质量门通过。新增覆盖率无值，BUG／漏洞／热点0，保留1项非阻断MINOR S7503。首轮数据库失败和Sonar跳过保留。正常squash为main`5a8c6f2f8f2cedcbc7fe1458555a9d5b57b430cf`，同tree；独立main CI48216506647通过，实际Sonar历史ERROR六条件、16项缺陷／漏洞、8项指定维护问题及旧4路径55项smell身份不变；扩大provider查询另含3项12月1日旧问题和本次1项MINOR。CodeQL9项历史medium身份不变，未描述为全部清零。

`v0.1.170`／run48219138699实际构建和扫描成功。GitHub只读approvals证实owner账号`stonesmoker`批准本production运行，时间字段缺失，不能据API断言UI点击来源或具体审批时间。部署于2026-12-09 03:23:08 UTC完成；主机实际ACR拉取摘要`sha256:95f710c8b141752e2713b01ac13a497370ba5fd644c75acf7f91de8893eff5d6`与两仓四push和独立GHCR双标签一致，config为`sha256:d4007aced6d223a111b41ae203597506fb2087e892f6ce0acf6b003ee20d4010`。10层SHA／diffID及runner文件通过：npm／npx缺失，Node／官方entrypoint／server保留，本轮runner断言实际DONE。实际Trivy analysis2351073386为0，较v169新增0；两次部署健康及独立公网health200匹配v170／5a8c6f2f／production／build03:13:00Z。最终OCI冻结晚于owner审批及部署，明确是上线后独立核验，不伪称审批前联合取证已完成。平台与Atlas版本不变。

新v170页面正常加载原项目执行清单。task`007d12cd`／revision3／draft`97fc6116`、原pending step`19fb8b6e`、base`2f9b21ed`及未过期时间均核实；当时canPrepare=true、grant／receipt0，实际里程碑未开始／无日期、项目0%。只选原步骤、勾复核并点击一次“授权并执行”，未替换草稿或重新准备。随后页面上下文消失并提示任务暂不可用；独立execution仍原step pending、lastError=null、grant／receipt0，实际里程碑未变。项目未通过，不重复授权；浏览器abort本身不能证明服务端事务已回滚或解释本次唯一根因。

真实完整Provider本地因果控制证明另一干扰路径：写前在途详情503、写中新30秒后台详情超时、旧历史拒绝均可能清上下文并取消浏览器POST。最小候选给两个执行入口同一个暂停锁：写时暂停后台详情／历史，独立epoch排除旧成功和瞬态失败；不取消旧GET，保留原30秒期限及完整拒绝代码，明确401／403／404和来源拒绝仍取消，包括同task恢复指针。写后当前owner核对且响应受epoch限制；显式任务／scope／安全重验证仍取消。composer自动保存延期至释放后，任务修改／继承／模型续跑不并发，注册表单同步原路径保留。原写owner在取消后也结清pending，旧owner不能清新操作。非2xx仅固定记录stage和数字status，无正文／业务字段／身份。

最终107项Node22定向、类型及88页构建通过，真实完整Provider的13组旧版／18组候选对照全过、pageerror0，三个源文件运行前后hash一致；涵盖旧503／成功隔离、被动GET暂停、明确拒权和同id恢复取消／pending结清、两个执行入口、表单同步、旧owner释放和迟到对账、composer延期后原私有路径。仍须新PR／main完整检查及发布，不把本地结果当项目生产通过；服务端授权、来源、期限、事务隔离和重试不变。AI-00审计及AI-01至04共54项能力已上线；AI-05原生客户及固定五调用32428tokens／525757microCredit通过，剩余项目、部分续接／幂等、真实provider取消／恢复及扩展计量。多成员／工作空间／租户／beta递延；一次性平台诊断授权不复用，无新盲目取消探针。

PR876首轮`f311614b`／CI48224920633六门全部通过：4321常规测试、635真实数据库零失败／跳过及88页构建，实际CodeQL0项PR结果／密钥检查通过。但实际Sonar analysis`b7f24db5-11fd-446e-bea8-1a544b28866a`质量门ERROR：新增重复率6.19469%超过3%，定位为两个保存入口相同16行finally；另2项CRITICAL函数复杂度和1项MINOR Error构造提示，BUG／漏洞／热点0。首轮阻断结果保留，不合并、不降低阈值或排除代码。行为保持重构将执行开始／收尾／POST封为共用函数，finish以finally保证释放，详情读取错误映射独立函数并保持明确拒绝优先及epoch／mutation／accepted校验。重构后107项Node22、类型、88页构建及13组基线／18组候选真实DOM全过，18项候选可见状态和请求／同步事件与重构前逐项相同，源hash稳定、独立审评无阻断；新head仍须完整CI及实际Sonar，不能沿用首轮通过项替代。

证据均在`/private/tmp/yucer-ai05-20261206/`：`v170-production-independent-review.json`、`v170-image-independent/`、`v170-exact-trivy-independent-ready.json`、`production-v170-project-acceptance.json`及`execution-write-read-race/`。以下为历史检查点。

## 当前检查点：v169已上线，原生客户保存通过，项目读取修正中

owner本人批准run48098806105，Yucer `v0.1.169`／`cab7f1d7d6437f298bf29b148da07dce9c970bbc`于2026-12-09 01:34:12 UTC完成部署。主机实际ACR拉取、两次部署health200及独立公网health均与审核镜像一致；manifest为`sha256:84f939f8a0eba1840b898d9eb5c015009a67a8c9918b5005cfc7ce7eb760265a`。PR874及独立main六门、4308常规测试、635真实数据库零跳过／失败、88页构建通过。实际镜像Trivy0项，相对v167移除49项、相对已取消v168移除51项，新增0；10层OCI内容审计和实际Docker RUN断言确认runner无npm／npx。主干历史Sonar ERROR及CodeQL9项medium仍保留真实状态。平台v0.33.29、Atlasv0.10.4不变。

用户恢复原Ruyin Studio／default workspace会话后，原客户task`5094ddd6-14fa-4e0f-a224-6d6544549cc0`／draft`07667a2f-1465-4e03-a772-14124a6c9937`完整14字段及无plan逐项核对，保存前完整名称检索0／35、execution为空。新v169原生表单仅确认一次，持久step`e2246006-1712-4608-ba7e-92e3bc4c8ee0` succeeded、receipt`27afb26c-b69c-442c-b84c-f7ba7177f755`、ask_always grant`3a00fc16-0490-42d2-8934-43f15cb12013`（max1／remaining0）与实际客户`4e6d8ddc-6811-4bb6-af1d-1ecff4ecc6f6`／ACC-0036一致。详情及刷新清单精确名称1／36，未见重复客户。本原生保存案例通过；不倒推历史失败为成功。

项目仍使用原task`007d12cd-471f-46c2-af47-c3c1b6a58a6a`、revision3、draft`97fc6116-4f48-4001-a2f0-3685759ed6b2`和pending step`19fb8b6e-c97b-4630-add2-9fe278fea250`。独立只读task／execution及实际交付清单确认来源当前、canPrepare=true、grant／receipt0、里程碑未开始／无日期、项目0%；v169未提交项目授权或保存。页面恢复草稿后仍无执行清单、操作持续“核对中”，一次显式只读检查未解决；不创建替代任务或重复未知写入。

真实完整ReactDOM Provider＋Client＋ExecutionProvider的隔离合成时序再次复现独立读取缺陷：任务每30秒成功刷新、同revision新bundle对象会取消尚未完成的40秒execution GET；无focus的160秒内旧实现5次发起／4次取消／0次完成。反复focus／visibility也会打断读取。该证据定位确定代码缺陷，不充当生产请求时序或唯一生产根因。

最小候选让同client／task／revision的被动bundle、focus、visibility及定时刷新共享进行中的GET；真实revision变化立即取消并重读，快照绑定revision，成功和异常均核验当前作用域；手动检查、业务变化和写后核实仍强制fresh，写优先、loading／revalidating及拒权清空保留。候选尚未发布，最终回归及独立审评继续进行，不能记项目保存通过。

PR875首轮head`1fe6a77f`的4313项常规测试、88页构建、依赖／密钥扫描和精确CodeQL通过；管理员真库528通过，服务角色107中106通过、1失败、0跳过。唯一失败为既有跨模块事务并发工作空间测试，事务内`marketSegment.count`报告写冲突／死锁；该测试和生产事务源码与cab7基线逐字节相同。Sonar被跳过，暂无本head质量门，首轮失败完整保留，未合并或发布。

隔离PG18.6及精确Node22.23.5的原场景100轮均捕获40001，表现为P2034或DriverAdapterError链，现有重试均正确识别并在第二attempt成功；10轮只读锁观测及EXPLAIN确认计数Seq Scan产生relation SIReadLock。未复现CI最终失败／耗尽的完整过程，因此不能把CI唯一根因或重试分类错误宣称已证实。临时最小场景20轮通过、SSI0、每侧仅1attempt；恢复旧module-local ALS的负控制仍在两侧client身份断言失败。

后续仅修正本并发测试：预生成不同记录ID、核对INSERT RETURNING的ID／workspace，保留同时活跃的barrier、不同PID、跨graph及嵌套client身份、两侧真实写入、无关异步调用无scope；提交后保留每workspace count=1并核实精确ID归属。避免本用例非目标的事务内范围计数竞争，生产db.ts／Serializable隔离／重试次数／期限均不变。事务内独立read-your-writes仍由相邻跨graph写后count与回滚案例覆盖，不把RETURNING当作第二次读取或RLS拒读验收。实际工作树整个原生DB文件以精确Node22.23.5／PG18.6及CI覆盖参数执行23项全过，零失败／跳过／取消、LCOV305条、exit0；类型及独立审评通过。新head仍须完整远端检查。

累计AI-00审计完成、AI-01至04共54项能力任务已上线；AI-05已通过双目标复盘、A单独沉淀、内部行动结果、固定五调用32428tokens／525757microCredit对账和本原生客户保存。剩余项目回执／实际读回、部分续接／幂等矩阵、真实provider在途取消／恢复及扩展异常计量。精确provider开始观察入口尚缺，不追加盲目取消探针；一次性平台只读诊断授权已耗尽。多成员／多工作空间／多租户／beta依用户决定递延。

证据均在`/private/tmp/yucer-ai05-20261206/`：`v169-production-independent-review.json`、`v169-independent-trivy-comparison.json`、`production-v169-business-acceptance.json`、`project-v169-source-check/readonly-source-check.json`、`execution-revalidation-dom/`、`pr875-independent-audit/`及`pr875-ssi-fixture/readonly-diagnosis.json`。以下历史检查点以上述最新状态为准。

## 当前检查点：v168镜像新增安全项，部署已取消

PR873最终head7e25757b的六项必需检查、实际PR Sonar／CodeQL、4308项常规测试、635项真实数据库及88页构建通过，正常squash为0e7bc213，完整tree与受审候选一致。独立主干CI48083963897再次通过全部六门、4308常规／630条件数据库跳过、635真库零跳过／失败及88页构建。实际主干Sonar仍为历史ERROR：16项缺陷、8项指定维护问题及本次修改源文件55项代码异味均逐标识不变，6项门条件也与v167相同；CodeQL9项历史medium不变。未把历史门说成清零。

v0.1.168标签准确指向0e7bc213，镜像构建run48087601438成功；GHCR双标签实际manifest／config与两仓四标签推送摘要一致，配置为v168／0e7bc213／production。随后实际Trivy发现相对v167新增2项HIGH：CVE-2026-140118及140119，均来自运行镜像全局npm内tar7.5.22，报告修复版本8.0.0。原49项告警身份不变，总51项。该镜像未获生产批准；部署已主动取消并确认cancelled，保留标签、扫描和失败证据，不覆盖原结果。生产仍为v167，Atlas仍v0.10.4。

最小后续候选仅从runner移除应用运行不需要的全局npm和npm／npx命令链接；builder的冻结安装、Node基础镜像、应用依赖、DS、锁文件、非root用户和直接Node启动方式不变。应用standalone及Compose健康检查没有运行期npm依赖。候选需本地无npm启动验证、独立审评、新PR／主干完整检查、实际Docker构建内Node／npm缺失断言及新镜像安全扫描，不能沿用v168发布结论或忽略新增告警。原生客户及项目持久回执、实际模型在途取消与扩展计量仍未通过，AI-05继续进行。

本地Node22.23.5仅Node可用的PATH环境已验证npm／npx不可见，通过精确官方entrypoint启动standalone，2.67秒内health200，未提供数据库／模型凭据且scheduler关闭，进程已停止。这证明本地启动不依赖npm，不能当作Linux容器或Docker删除断言已执行；实际候选镜像构建及扫描仍待完成。端口／文档／diff守卫通过，独立审评与新远端检查继续进行。验证证据`runtime-npm-removal/local-standalone-proof.json`。

证据：`v168-image-build-safe-extraction.json`、`v168-image-provenance.json`、`v168-image-independent-review-blocked.json`、`main0e7bc21-audit/main0e7bc21-release-ready-evidence.json`及`main-pr873-scan-audit/main-0e7bc21-actual-scan-review.json`，均位于`/private/tmp/yucer-ai05-20261206/`。

## 当前检查点：v167及Atlas v0.10.4已上线，原生保存浏览器根因已复现

用户本人批准两项生产部署。Yucer `v0.1.167`／`fc19e6da`（run48069036163）与Atlas `v0.10.4`／`a70b4daa`（run48067764994）均部署成功，公网健康身份与构建一致。Yucer实际主机ACR拉取摘要与审核镜像一致，两次部署health200；Atlas部署健康／就绪和资源检查通过，实际运行容器RepoDigest未独立读取，不作额外断言。两项发布不等同业务验收全部通过。

v167使用同一客户task5094ddd6、key `qa_ai05_v163_native`及草稿07667a2f重新打开表单；原tab48继续保留，新页面不是原RAM快照重试。完整14项与当前草稿一致、无经营计划，完整QA名称客户检索0／35，execution先为空；只提交一次确认后，确认框显示脱敏诊断 `network / status=null / unknown`，后续execution仍无step／grant／receipt，不记保存成功。

随后在真实浏览器本地站点重现直接原因：原`XiaoyuNativeSave`把原生`fetch`保存为实例方法，调用时WebIDL接收者变成控制器，抛出`Illegal invocation`。使用已发布源码实际打包的类产生与生产相同的network诊断，服务端POST计数0；最小默认transport包装后，实际同类收到有效回执，两次并发调用共用同一Promise，仅prepare1次／POST1次，并清空pending。这是本地真实浏览器证据，不将其冒充修正后生产保存。显式注入transport、不可变快照、未知结果保留和回执验证保持原语义。新回归在旧源码失败、修正后通过。

另发现指定任务恢复前会等待整个任务历史列表；慢列表令页面长期停留“正在恢复任务”，即使指定task GET已可用。合成控制器已复现前置依赖；本地候选优先恢复指定任务，历史列表后台读取，GET设有限期限；不改POST／PATCH／模型期限、权限或来源验证。临时历史失败不覆盖已验证任务，确定撤权仍清理私密信息。完整新候选检查及独立审评仍需完成，尚未提交或发布。

项目task007d12cd／draft97fc6116完成一次prepare（step19fb8b6e），核对原状态及目标日期后仅提交一次授权执行。UI提示响应中断及来源变化，但后续独立task GET仍返回完整revision3和原来源；execution为canPrepare=true、pending step1、grant0／receipt0；交付清单里程碑仍“未开始／未排期”、进展0%。因此未保存，不把UI来源提示当成已写入或真实来源失效，也不重复提交掩盖结果。准确中断原因继续核查。

进一步本地实证发现独立历史异常：listPrivateTasks首轮会隐藏失效continuity／lineage任务，但刷新授权后的第二轮漏了这两类已知拒绝，可能让整个历史列表失败，误清当前仍有效任务。最小修正只让第二轮处理与第一轮一致；失效旧项及其标题被省略，当前task、来源和权限仍独立校验，基础设施故障及全局访问变化继续拒绝整个响应。4项新增回归在旧代码3项失败、1项拒权控制通过，修正后相关78项Node22测试全过，独立审评无阻断。真实ReactDOM受控对照证实某些continuity身份／范围错误可清空当前上下文并取消浏览器grant，但不能证明已到服务端的写入停止。该路径是确定代码缺陷，未捕获生产项目请求的精确HTTP时序，不宣称已解释本次生产中断。

合并候选为3个源码及3个测试文件，另3份进度文档。与CI相同Node22.23.5最终107项客户端定向测试全部通过、0跳过／失败／取消；原生receiver新反例及指定任务恢复的3项旧源码反例均先失败后通过。独立审评发现的已知401／403／404响应体超时降级边界已修正并增加确定性测试，最终六文件无剩余阻断发现。类型、设计锁定／页面／文档守卫和完整变更源码Gitleaks通过，初始客户端候选真实Next生产构建及88页守卫通过。PR873旧head b3abf10d的检查结果单独保留；增补历史异常处理后的新head须重新完成构建、实际Sonar／CodeQL、六项必需远端检查及独立main，不以旧head或本地验证代替发布门。

累计AI-00审计、AI-01至04共54项能力任务已完成并随v162上线。AI-05仍在验收：原生及项目持久保存／回执、真实provider在途取消和恢复／durable C3，以及限定五调用外的异常计量矩阵。固定五调用32428tokens／525757microCredit已对账；复合时间回链异常单独登记，没有财损证据，不重复已耗尽的只读诊断运行。多成员、多工作空间、多租户及beta按用户决定递延。

生产及本地证据位于`/private/tmp/yucer-ai05-20261206/`：`v167-production-independent-review.json`、`atlas-v0.10.4-production-verification.json`、`production-v167-native-project-qa.json`、`native-fetch-local-probe/actual-browser-old-red-new-green.json`及`AI05-remaining-acceptance-independent-audit-20261208.md`。

## 当前检查点：诊断PR871已合并，慢读取轮询修正待发布

PR871最终 `c32efa03` 的六项必需检查、635项真实数据库测试及88页构建通过，普通4292通过／630条件数据库跳过／0失败，实际Sonar质量门OK、BUG／漏洞／热点0，另保留8项CODE_SMELL（1项维护复杂度CRITICAL、7项嵌套条件MAJOR），不是新增漏洞；新增可覆盖行为0、无新覆盖率值，不表述100%。已squash为 `6ecc6b7d56d51ed21b622ab69d27b583d2240a71`，完整tree与PR相同；独立main CI48057241793及实际Sonar／CodeQL已核对，16项历史BUG／漏洞和9项历史medium告警身份均与生产v166相同，无新增。该提交尚未打标签或上线，生产仍为owner批准的v166／3d68bf8e。

重新打开既有项目草稿时，已观察到来源选项恢复后确认操作仍长时间显示“核对中”，没有发起业务保存。只读追查确认定时刷新每15秒会无条件取消当前GET；隔离的真实ReactDOM提供器配合20秒合成响应和虚拟时钟，60秒内5次读取／4次取消／0次完成，data始终为空。该本地反例证明代码在慢读取下会饿死，不能当作已捕获的生产网络时序或唯一生产根因。

最小候选只调整 `xiaoyu-execution-provider.tsx`：定时轮询在当前读取结束前等待，读取finally仅在仍拥有同一request引用时清理；主动刷新、focus、visibility、业务变更、bundle变更、切换任务及写操作原有取消行为保留。修正后10个确定性真实DOM场景通过，覆盖慢读取完成／后续轮询、主动失效、错误恢复、旧请求晚到不覆盖新任务、写优先及隐藏页面不轮询。56项Node22定向测试、类型及新88页构建通过，设计锁定／页面／文档守卫及完整变更源码Gitleaks通过。源代码仅4行新增、1行替换，未变更服务器权限、API、保存、依赖、DS或数据库结构。需新PR及独立main完整检查后，与可见诊断统一发布，不能沿用6ecc的绿灯代替后续提交。

Atlas PR154已获用户另行批准的两文件依赖修复及PR专属隔离镜像job范围，累计6文件新head `f10f68d8` 的五项必需检查及实际Sonar已通过；首次真实隔离job在拉取镜像的 `pulled_config_mismatch` 检查处失败，尚未启动数据库／应用，清理核实无残留。失败完整保留，正在核对Docker存储后端的镜像ID语义，未跳过镜像哈希检查、重跑掩盖或发布Atlas。CodeQL原为手动停用，不能声称已执行。固定五请求的32428tokens／0.525757Credit转换通过及独立时间回链异常继续分别登记。

证据：`execution-poll-dom/red-result.json`、`green-result.json`、`local-candidate-review.json`、`main6ecc6b7-audit/`及`atlas-pr154-f10f-isolated-failure.log`，均在 `/private/tmp/yucer-ai05-20261206/`。AI-00审计与AI-01至04能力已上线；AI-05仍余原生客户准确失败／回执、项目受控写入／回执、实际上游取消与限定样本之外的计量。真实多成员／工作空间／租户／beta继续按用户决定递延。

## 当前检查点：v166上线、真实保存仍待核实与安全诊断候选

2026-12-08，PR870最终head `ecf31254` 的六项必需检查及实际PR Sonar／CodeQL通过，新增7行覆盖100%、新增问题0；前两个Node22测试加载失败完整保留。squash主干 `3d68bf8eb2e8d41738fe8f710b3b344ff8983b7e` 的tree与受审head一致，独立CI48042345584通过，真实数据库528管理员＋107服务角色均通过、0跳过／失败／取消，普通4285通过及630条件数据库跳过、88页构建通过。实际主干Sonar的16项历史缺陷及CodeQL的9项历史medium逐标识不增不减；历史Sonar ERROR未清零。

用户本人在GitHub批准run48045479915，`v0.1.166`于UTC11:11:24完成部署。实际主机ACR拉取与GHCR双标签的镜像摘要均为 `sha256:ba194885ac67f4f560c9831ac9a6e6fd7d31fec4af753e9c7e72ad39d3121944`；独立公网health返回200、`v0.1.166`／`3d68bf8e`／production，与镜像配置一致。Trivy为报告模式，49项历史告警身份与v165一致，新增0，不能表述为镜像漏洞0。平台仍为隔离补丁 `v0.33.29`，未发布平台main。

上线后没有刷新原tab48或修改其字段，先GET核对原task `5094ddd6`、revision4及草稿 `07667a2f`，execution返回canPrepare=true且steps／receipts／grants均空；此前原生客户列表按完整QA名称检索为0／35。仅点击一次原确认按钮后仍没有持久回执，新console警告为UTC11:14:55.976的 `[xiaoyu-native-save] Object`，准确stage／status／code尚不可读。不能把真实模块图缺陷已修正等同本次生产保存通过，也不能从空回执推出绝无孤立客户；原现场继续保留，不创建替代对象。项目task `007d12cd` 的当前草稿 `97fc6116`、来源及canPrepare=true经GET核对，仍未执行保存。

隔离PG18的真实native HTTP入口证明不同原因可产生同一外观：控制组200并提交客户与回执；写边界授权刷新受控等待26秒产生503／EXECUTION_UNAVAILABLE，来源变化产生409／SOURCE_CHANGED，两者均回滚且后续GET为canPrepare=true／空执行记录。这些是本地反例，不能当生产实测根因。若原GET与警告时戳来自同一次请求且同一浏览器时钟，至多10.86秒的窗口也不足以认定本次耗尽25秒事务。新本地诊断候选仅把固定stage／HTTP状态／允许列表错误码输出为可读字符串，并在客户确认框内持续展示拒绝或未核实状态及脱敏详情；原未知请求、幂等与禁止后备原生写入的语义保留。候选尚未提交或部署。

平台只读计量PR782及独立main `67a8828` 的全部检查与实际Sonar通过，owner本人批准的唯一诊断run48039296015／attempt1成功，运行额度已用完。固定5条原始事实、四维token与转换逐项一致：31,206输入＋1,222输出＝32,428tokens，转换169487＋56810＋57826＋48995＋192639＝525757 microCredit，即本次五条合计0.525757 Credit；每条wholeDue均0，无缺率或欠结算证据。这不是工作空间当前结转余额。另5条原始复合回链不匹配；本地已复现Node Date丢微秒，当前幂等与结算路径不读该时间键，未据此发现财损路径。历史修复与新写入修正不在本次只读运行授权内。

实际模型在途取消仍未通过。普通板块切换按设计保留后台任务，先前关闭探针或早于模型、或早于服务轮次，不重复盲测。Atlas公开health单次只读确认生产 `v0.10.3`／`854e3fd9`，与已核验源码前缀一致：非流式controller没有将响应断开信号传给provider。Atlas隔离本地候选已形成，Node24全量1771通过、9项数据库条件跳过，14项新回归在原源码12红、候选全绿，类型／lint／构建及10项guardrail通过，独立代码审评无新增阻断；未知用量仅保留待对账意图，不称已结算或零费用。Docker、完整变异审计、精确PR CI及真实C3／代理验收未完成。用户已明确批准该3文件的提交、技术Issue／PR、原有CI及本次Docker验证顺序例外，不包含Atlas发布。

证据位于 `/private/tmp/yucer-ai05-20261206/`：`main3d68bf8-audit/`、`v166-production-independent-review.json`、`production-v166-native-project-qa.json`、`v166-native-save-post-als-readonly-review.md`、`ai05-metering-production-independent-review.md`、`token-backlink-precision-source-impact-review.md`及`atlas-cancel-independent-review.md`。累计AI-00审计及AI-01至04能力已上线；AI-05继续原生保存／项目回执、实际取消／续跑与有限样本之外的计量验收，真实多成员／工作空间／租户及beta按用户决定递延。

## 前置检查点：v165／平台v0.33.29线上验收与事务上下文修正

2026-12-08，用户批准的平台隔离发布例外已经执行，原应用及平台生产审批均由`stonesmoker`本人完成。Yucer生产为`v0.1.165`／`affa215310cc1b8434da2853a4a97bc36682e98a`，平台为`v0.33.29`／`0b1cd5ea589eae4fd5bad91043fab20e543eeb94`；平台以原生产`3996767f`为基线，只包含C2修正及独立分支CI接线，未带入main上的Office、网关或DDL。16个运行镜像及健康检查已独立核验。临近到期订阅已正确返回`expiring`、`business`和5席位，页面可正常进入。

本轮生产验收只操作既有明确标记的内部QA对象：

- 正式双目标复盘`fbc85270-3ddc-4838-a754-777fde3e244b`已持久保存，关联确认计划revision2／`d24a826e`和反馈revision7／`21ca9b35`，模型为`deepseek-v4-flash`。A对照事前`mostly`给出`partial`，B对照`explore`给出`explored`；预算、授权和样本负责人仍保持待确认。原反馈历史未改写。
- 只选择A目标沉淀到A商机，成果`6913d604-90ce-467a-a55a-d0ce8fb3593a`经advice及`publications?opportunity=A`回查一致，B接口返回`[]`。保存内容仅含A目标及其改进、疑点和行动建议，不包含B或私聊标记；该步骤不修改商机主表。
- 内部合成行动`085a8c22-5c7d-46d8-bf3f-1be5d64bbe46`及结果`ab2cf181-3531-421d-95f3-9304eb0dd729`已回查，状态`done`、归属A、来源仍为反馈F7。内容明确声明未实际联系客户，不构成客户事实或承诺；未触发外部通知或真实交易。
- 来源变化恢复入口已上线并实际建立干净子任务`8873e3f6-5716-41cc-8f3b-e53737028a86`。创建时revision1、messages／turns／legacy均0，仅有`fresh_sources`继承说明，selection／sources／selectedTargets均为空，没有旧表单、私人正文或授权。该反例证明干净恢复，不代表非空业务来源续接。
- 原生新客户任务`5094ddd6`在v165再次明确确认后仍没有执行步骤或回执，保留原现场，没有创建替代客户。当前请求的HTTP错误／数据库堆栈尚未取得，不声称原生保存通过。
- 新项目任务`007d12cd-471f-46c2-af47-c3c1b6a58a6a`已从当前QA项目重新准备`qa_ai05_v165_milestone`草稿，保持既有名称、序号和空验收信息，待核对实际字段、受控保存和回执；不复活旧来源失效草稿。

生产构建的两套Next模块图及隔离本地PG18复现了确定代码缺陷：`registry`在进程内共享Prisma store，而`lib/db.ts`的事务AsyncLocalStorage只在各模块图内生效。页面先创建的store在API执行事务内会使用另一个连接，无法重入该事务已持有的客户编号锁。单模块控制组同连接且锁可重入，跨图两个方向均逃逸；这是本地确证，生产本次超时的直接堆栈仍未捕获。最小候选仅把事务上下文按产品专属Symbol共享，保留原权限、串行化、超时、重试及各模块根连接，并补跨图、并发和回滚回归；新head须独立PR和完整门禁，不提前记作线上修复。

候选实现已完成：仅`lib/db.ts`共享ALS容器，现有强制服务角色原生验收文件增加4项回归。旧源码4项全失败，新源码4项全通过；服务角色107项及最终原生23项通过、0跳过／失败／取消，类型检查和88页构建通过。真实重建的page／API两个方向均同事务连接且编号锁可重入；并发两工作空间使用不同连接，跨图嵌套保留原事务，吞掉SQL错误仍整体回滚，事务内创建的异步后代在提交后只会命中已关闭事务并拒绝写入，不逃逸到自动提交。完整变更文件Gitleaks0发现，独立审评无阻断；新PR和main完整门禁仍需执行。

[PR870](https://github.com/vxture/vx-agent-yucer/pull/870)首head`269b6a12`的CI48031530534保留真实失败：普通4915项／4285通过／630条件跳过／0失败，管理员528项全通过；服务角色103通过、4新增项因Node22的query导入以default包装模块而失败，未进入预期事务断言。Sonar因此跳过，没有该head通过结论。最小后续仅解包测试导入的`namespace.default ?? namespace`，保留两个函数实例不同的断言和全部事务用例，不修改业务修正／跳过条件。Node24导入及类型复验通过，新的head必须重新完整CI；首轮失败不重跑抹除。

第二head`49bd2175`的CI48034981076仍为相同4项导入失败，管理员528及原服务角色103继续通过，Sonar跳过；第一次对包装的推断不准确。随后从官方npm包校验取得CI相同Node22.23.5，精确覆盖率参数复现：query导入虽然有命名键，值均为undefined，default为空对象。最终测试改用既有tsx的独立namespace加载真实同一源码，明确检查三个函数存在、getter与静态模块不同；没有复制业务实现、伪造客户端或跳过测试。相同Node22新加载方式在旧事务源码4项全部失败，恢复修正后最终原生23项全通过、0跳过／失败／取消，类型通过；LCOV305条路径全部可解析，无query后缀且db.ts仅1条。Prisma代理身份断言等价改为布尔比较，避免旧源码失败时断言格式化代理产生高CPU；原先一次探针中止证据保留，不算通过。业务修正仍保持原8行差异，新的精确head继续完整远端门禁。

Opera现有运营登录已恢复。项目轮次`d26a0b0c`的5个逻辑调用标识与本地算法逐项吻合，Atlas原始上游计量合计31,206输入＋1,222输出＝32,428tokens，与应用成果记录完全一致；另有标题生成2,204tokens，单独分组。同日成员Credit事件接口未找到这5个调用，对照正式复盘请求`1ab953de`可找到1Credit用量事件及同ID的6,579tokens。现有日志的`usageEventId=null/not_applicable`在两组均出现，不能单凭该字段或缺少流水认定漏报；成员事件的`amount`也不等同池余额实际扣减，故完整账务对账仍未通过。取消探针`c3b15228`在离开页面前已经成功完成，不算在途取消通过，未产生业务表单或保存。

证据位于`/private/tmp/yucer-ai05-20261206/`：`v165-platform-v03329-production-deploy-verified.json`、`production-v165-native-and-C2-qa.json`、`production-v165-review-publication-action-recovery.json`、`production-v165-model-credit-reconciliation.json`及`native-multigraph-probe/`。累计AI-00审计及AI-01至04能力已上线；AI-05仍进行中，余原生保存／恢复与项目回执、实际取消／续跑、完整计量及本次窄修发布。真实多成员、多工作空间、多租户和beta按用户决定递延。

日期：2026-12-06；更新：2026-12-07，America/Los_Angeles。状态：生产仍为owner批准的v0.1.163／b253a383。PR868及独立main46dfc688检查完成；v0.1.164镜像已构建，但在生产审批前取消，未上线。生产走查确认记忆来源变化时恢复入口缺失，候选已补齐，待新PR／main门禁后统一发布。显式carry／return和历史恢复单成员路径已通过；原生保存、有效复盘、项目回执及计量等仍未通过，不标记全批完成。
承接[180](180-xiaoyu-ai04-domain-adapters.md)，发布候选包含尚未发布的174履约布局、175图标与DS锁定及AI-01至04。
用户随后明确：当前没有真实租户，直接在生产环境一次性打通全流程，后续迭代再启用公测beta。本指令覆盖下文原先候选必须先有独立QA环境的顺序；改为远端工程／安全检查通过后发布，再在生产使用明确QA标记对象验收，不将递延的真实多租户检查记作完成。

## 当前检查点：PR868通过，补齐来源变化恢复入口

[PR868](https://github.com/vxture/vx-agent-yucer/pull/868)精确head为`6bf5992d9381d1c66fa5517f34788db2fe06903b`，全部六项必需检查及实际CodeQL／Sonar PR检查通过；PR新覆盖率88.4%、重复0%，BUG／漏洞／热点0，另有12项CODE_SMELL，未声称全部问题清零。UTC06:01:03 squash至`46dfc6880b32bb1af5508711f14b883db61c2e1c`，tree`2ed9346708348afd23b222ea9b42f27b76618598`与审查head完全一致。

独立main CI47998757744六门通过，Node22普通4908项／4282通过／626数据库条件跳过／0失败，真实Postgres18管理员528项与服务角色103项全通过、零跳过；两份LCOV正常，数据库403个独立文件与普通覆盖合并为1136文件。HTTP13、CI接线11及88页构建通过。实际Sonar分析`2f3380f1-deb7-48cc-a443-225b45b6cfb9`对应精确main，16项历史BUG／漏洞及质量门条件与v163相同，仍为历史ERROR；CodeQL9项历史medium编号相同，新增／消除均0。证据为`main46dfc68-release-ready-evidence.json`，不将检查工作流success替代实际质量门状态。

v0.1.164指向上述main，run48001406731镜像构建与扫描作业成功。GHCR／ACR四个push标签及匿名GHCR双标签读取摘要均为`sha256:58da13205d97f117b4fe42bd0ed213e618e8fb7bef26dccfba378bd92c456f0f`，镜像内版本v0.1.164／git46dfc688／stage production。Trivy为报告模式，不以构建成功声称镜像漏洞0。此运行在production等待owner时取消，用于将后述来源恢复修正合入最终候选后统一审批；没有执行生产部署、DDL、环境或DS变更。镜像证据为`v164-image-build-ready-evidence.json`，当中waiting是取消前的取证时点，最终状态另行登记。

生产v163的同成员路径已完成显式carry、通过站内软导航到QA客户详情、return及历史恢复。携带时保持任务`5094ddd6-14fa-4e0f-a224-6d6544549cc0`与`PRIVATE_NATIVE_V163`，当前页面上下文更新为客户详情；return后停留客户页，当前任务为空且不含私人标记；市场战略、细分市场同样未混入该私聊。协作空间历史仍有原任务，重新进入恢复精确task URL。浏览器JSON GET在另一次完整carry／return前后核对task、references、messages、drafts、turns、checkpoint逐项完全相同，revision保持4。证据`production-carry-return-20261207.json`仅证明该单成员／工作空间路径，不代替多租户、保存或计量验收。

另在新tab52打开旧项目任务`ab193199-bffd-4ec9-937b-91fb825083d1`，GET精确返回`COPILOT_TASK_MEMORY_SOURCE_CHANGED`，UI清空旧内容并提示新建任务，但缺少“另建任务继承资料”入口。其inheritance GET返回`mode=fresh_sources`、parentRevision10、changed2／unavailable0、空goal／targets／drafts，说明服务端支持安全恢复。冷启动复现确认客户端只保留普通／inheritance／continuation三类恢复指针，漏掉服务端已支持的memory／knowledge／receipt三类。候选已按明确allowlist补齐分类，覆盖服务端既有7类错误及原continuation兼容；401／403、未知码及普通NOT_FOUND不保留指针。继续清空旧正文、草稿和授权，不放宽权限或自动恢复旧业务表单。新增3个综合回归在旧代码3项均失败，修正后客户端54项和相关领域190项通过、0跳过／失败；真实memory-store、错误信封、继承GET／POST验证新child仅有当前来源，无旧私聊、记忆或业务草稿。类型检查最终通过，首轮新增测试的联合泛型类型错误已拆开调用修正，原日志保留。3文件冻结清单为`source-recovery-pointer-freeze.json`；新候选仍须独立PR及main门禁。证据`production-source-recovery-read-20261207.json`及`fresh-source-cold-start-readonly.json`。

累计AI-00审计与AI-01至04能力已上线。AI-05仍余原生保存首次回执与幂等重试、项目当前来源保存／回执、有效双目标复盘及仅A沉淀／行动结果、实际在途取消与模型／平台计量对账。Opera仍需现有workforce独立登录；没有读取或保存登录凭据。真实多成员、多工作空间、多租户及beta继续按用户指令递延。

## 前置检查点：v163上线与生产复验

PR867精确head`c86c732222dc565fc0b9c46b5e74ca24b732c676`通过全部六门及实际CodeQL／Sonar，PR新覆盖率92.3%、重复0%、BUG／漏洞／热点0，三项评级A。squash主支`b253a383052d166db179db2f4ccce8860d3d4dcd`完整tree`c8e338a138d85a8235f6b922107816da208ab2da`与PR一致。独立main CI47974121433普通4885项／4259通过／626条件跳过／0失败，真实数据库528＋103均通过、0跳过；双LCOV正常，HTTP13／接线11及88页构建通过。实际main Sonar16个既存问题逐key与v162相同，CodeQL9个历史medium逐编号相同，均无新增；主支Sonar历史ERROR保留，没有清零表述。

owner本人批准production run47976651452，部署UTC03:26:06至03:27:58完成，状态于03:27:59记录success（PST12月7日19:27:59）。GHCR／ACR的`sha-b253a38`与`v0.1.163`四标签摘要及主机实际ACR拉取摘要全部为`sha256:e2cf05ff6c3debd1b6a06e325be912e63615bc4276ccccedc84a38df18ea1d85`。匿名GHCR config核对APP_VERSION v0.1.163、GIT_SHA b253a383、stage production；双verify health200及独立公网health一致。没有DDL、环境、依赖或DS升级。正式依据为`v163-deploy-final-evidence.json`、`v163-image-provenance.json`及`mainb253a38-release-ready-evidence.json`，不是候选测试代替线上验收。

上线后拜访页面一次完整恢复了历史准备报告，但直接advice GET和保存后的报告刷新仍间歇返回`VISIT_ADVICE_UNAVAILABLE`。反馈F5`be6bd0a8-d0a7-45fe-9530-b07593942bb2`的时间控件自动fill只改DOM未进入React状态，误保存原00:07；已保留并通过原生分钟stepper追加F6`dd8d98bc-479f-478b-abb0-0a1aa3c2203d`更正。GET核实F6 interaction`f3730506-dee5-43f0-b998-32c7d3e55435`、occurredAt UTC00:10、corrects F5、planRevisionId精确为确认计划d24a826e，早期原始两条和F5均保留。这里验证合成反馈的正确事前依据，不把界面自动化第一次误填归因于服务端丢数据。

F6正式review返回“本次智能分析未生成可核对的结果”，没有实际报告通过证据；随后追加F7`21ca9b35-7e54-4fba-a6d0-48685feb554c`，仅将相同事实按商机全名明确分段，不新增预算、授权或客户承诺，再分析仍为相同失败文案。未捕获原始POST code或模型finishReason，不能断定空结果、截断或引用错误中的哪一个。已确定契约提示遗漏共享反馈引文必须带本商机全名且不包含他单名；保持严格引用规则，补充提示并明确schemaVersion1、简洁完整JSON，不扩大预算或放宽验证。

旧项目私人任务因来源变化拒绝恢复，未强制执行旧草稿。新任务`5094ddd6-14fa-4e0f-a224-6d6544549cc0`／session`7d1e7ff2-ebf3-49e6-ba32-8ff7a1bf642c`在表单出现前已同步URL；“新对话”正确清除了旧task参数。实际轮次`c1fc56ce-6bb1-49f7-82ed-837869ce7290`使用37276ms／23807tokens／4次模型响应、3工具轮，truncated false，成功生成仅name的客户草稿`fbefc4c5-0279-46d5-a915-dfe96832ee64`／key`qa_ai05_v163_native`，正文无`PRIVATE_NATIVE_V163`。原生页面绑定并显示名称，默认资料同步后首次确认登记返回未知结果；execution GET steps／receipts／grants均为空，原请求重试未取得成功回执，故原生首次保存仍未通过。保留tab48和原请求RAM，不刷新或另建重复记录。

生产失败原因继续诊断：本地真实服务加假依赖可复现advice GET执行3＋N报告＋P沉淀次完整fresh链，以及另一请求正在刷新相同claims时accessTokenFor抛LoginStateUnavailableError；只读GET提前索取不需要的模型票据扩大竞争窗口。候选修正默认read mode不取OBO票据，generate mode及其refresh仍取鲜票据并保留scope／权限重查。安全诊断只登记固定stage、耗时、服务器关联号及白名单错误类别／code，不记录业务正文、ID、URL、凭据或原始exception。另本地hook探针确认未知保存后新增此前未注册的plan字段未被旧guard阻断，需比较完整页面快照；该缺口不是已确认的生产无编辑保存根因。新head须正常回归与PR门禁，不把本地候选写成v163线上已修。

该后续候选本地最终验证已通过：完整4908项／4277通过／631数据库条件跳过／0失败／取消，88页构建及最终类型检查通过。首轮完整运行因新增context测试重复导入同一模块1项失败，合并import后规范检查及最终完整重跑通过，原日志保留。上下文／HTTP／隐私诊断新增14项及定向53项、原生客户端诊断16项、快照helper及旧native14项、复盘提示领域28项均通过，集合重叠不相加；完整运行才是统一计数。14个源码文件全ASCII、17个变更完整文件Gitleaks0发现，docs／envelope／DS精确锁定检查通过。日志`v163-followup-final-app.log`、`v163-followup-final-build.log`、`v163-followup-full-app.log`及`v163-followup-source-freeze.json`保留。远端PR及main门禁、真实数据库双角色覆盖仍须按新head执行，不能将631条件跳过当作真库验收；生产仍v163，新的候选未部署。

Opera入口由owner明确提供，现tab44仍为独立workforce登录；Console成员Owner现有会话可按旧QA请求号66dd3e08精确看到AI Credits实扣1，仅证明成员扣量查询可用。原始token维度和每次模型日志对账仍未完成，不用模型HTTP200或整数Credit一行替代。累计AI-00及AI-01至04已上线；AI-05保留原生保存、项目回执、正式复盘／仅A沉淀／行动、显式carry／return、实际取消／计量及来源恢复验收。真实多成员／租户及beta继续按owner指令递延。

## 前置检查点：main1253723通过，计量请求身份窄修

[PR866](https://github.com/vxture/vx-agent-yucer/pull/866)的精确head`f3c639b7fb58d4278b92d05b1306f2cf24f8b530`通过全部六项必需检查，实际CodeQL PR告警0；实际Sonar质量门OK、新覆盖率100%、重复0%、BUG／漏洞／热点0。Node22全应用4879项／4253通过／626条件跳过／0失败，真实数据库528＋103项均通过、0跳过，双覆盖率报告正常，HTTP13／接线11及88页构建通过。期限修正已于UTC02:00:54 squash合并为`1253723a931b6f0444495f84a600abc360d8be66`，tree`adef1bc4d4c3659da892a3f3568eec6f029c1d92`与PR完全相同。

main CI47967334083独立六门通过，普通4253／4879及真实数据库528＋103项均通过、0失败，数据库0跳过。原期限用例和6个新增确定性反例通过；双数据库覆盖298＋321合为403文件，再与offline合为1128。实际CodeQL9个历史medium逐编号与v162相同；实际Sonar分析`0fde4aab`精确匹配1253723，16个历史BUG／漏洞逐key相同，新增／消除均0，主支质量门仍为既存ERROR，不表述成全局清零。证据`main1253723-release-ready-evidence.json`完整保留，但后述计量缺陷使1253723不再是最终发布候选，不能沿用其检查替代新head。

计量对账准备确认了代码缺陷：Yucer同一turn的多次Atlas chat原样复用`requestId=turn.id`；Atlas每次HTTP重新从primary attemptIndex0开始，平台C3对`(workspace,product,requestId,attemptIndex)`唯一键冲突直接重放原回执，不比较新token值。因此模型仍实际执行，而后续不同调用可能被归为旧计量。该结论由Yucer1253723、Atlas854e3fd9和平台3996767f固定源码及本地假传输复现支持；没有查询生产原始token账本，不认定历史漏记数量或金额。

修正只在runTurn每次逻辑chat边界派生稳定独立的有界ASCII requestId；相同chat的Atlas传输重试沿用该标识，taskId／applicationId／businessId保持分组，正式嵌套分析由各自runTurn派生，不在预算proxy二次分配。原rerank使用root且每轮只有一次，routeFor只读目录，不改其计量路径；模型预算、取消及数值usage契约保持。真实请求体构造器加本地假传输回归先在旧源码5项中4项失败，再在修正源码6项全部通过：更正、多轮／最终收口、503重试幂等、确定性及长／Unicode root、缺root隔离、rerank／route及formal内外归属均有断言。相关237项回归全部通过、0失败／跳过／取消，类型检查exit0，独立只读复核无阻断。日志为`model-identity-red.log`、`model-identity-green.log`、`model-identity-related-regressions.log`及`model-identity-types.log`。新的PR／main完整门禁仍必须执行，不沿用125结果，也不把模拟账本当成真实生产账本验收。证据为`ledger-request-identity-*`，没有DDL、依赖、环境或DS升级。

## 前置检查点：PR865与main期限回归

[PR865](https://github.com/vxture/vx-agent-yucer/pull/865)的精确head`131c85c1d26730abea8795f5a09242fca5e4c657`，CI47960485701六项必需检查全部通过。Node22.23.5普通测试4873项／4247通过／626条件跳过／0失败，真实数据库管理员528项＋服务角色103项全部通过且0失败／跳过／取消，两份覆盖率均正常生成；本地Node24报告器异常没有在该Node22运行复现。HTTP13、CI接线11及88页构建通过。实际CodeQL PR检查成功、开放告警0；Sonar精确PR质量门OK、新覆盖率94.2%、重复0%、BUG／漏洞／热点0，三项评级A、热点reviewed100%。实际覆盖合并为管理员298＋服务321→403个数据库文件，再与offline1128合为1128；扫描55项覆盖率不一致警告与v162旧日志同数量，不混同为新增问题或忽略实际质量门。

PR865于2026-12-08T01:27:34Z squash合并为`4a14e1e978d6035d7172a7341fa7924b597516a5`，完整tree`cc9973e91a7ae9cabfaa6e1642cf7a9be563a4ce`与PR head完全一致。main CI47962725784独立普通测试4873项／4246通过／626条件跳过／1失败，唯一失败为`app/agent/runos/client.test.ts:74`绝对期限测试：期望`ExecutionDeadlineError`，收到`RunosError: runos did not finish within 5000ms`，实际用例约31.65ms且尚未发业务请求，不是已运行5000ms或模型预算变更。代码会在任务期限controller已以deadline原因中止、重复时钟判断尚未跨过边界时丢弃该原因并误归为传输超时；精确远端时钟顺序未被直接记录。该分类竞态正在最小修正和确定性计时反例验证，未放宽原断言或通过重跑掩盖失败。main构建／静态／审计通过，真实数据库528＋103项已全部通过、0失败／跳过／取消，两份实际覆盖298＋321合计403文件，所有路径可解析，作业耗时10分10秒；Sonar实际因普通测试失败跳过，未产生该main分析。不得沿用PR绿灯发布v163。

main实际CodeQL已精确分析`4a14e1e`，9个历史medium告警与v162 main的编号集合完全一致，新增／消除均0。Sonar的16个历史BUG／漏洞基线继续保留；当前没有新main Sonar结果，不声称新main已完成该比较。当前本地分支`codex/xiaoyu-ai05-v163-release`从origin/main建立，修正完成后另走PR及完整CI。原始失败、PR检查和基线证据保留在`pr865-131c85c-release-ready-evidence.json`、`main4a14e1e-test-first-failure-diagnosis.json`及`main4a14e1e-codeql-diff.json`。

期限候选窄修已覆盖Runos及Atlas同类路径：先保留调用者取消／执行控制优先级，再在通用传输超时分类之前原样抛出controller已有的`ExecutionDeadlineError`原因；Atlas宽容JSON读取后的检查也一致。普通传输自身的AbortError仍用原分类，不改期限算法、预算或重试。6个确定性反例将Date.now固定1000、仅推进timer30ms，在mint／headers／body阶段分别证明相同错误对象得以保留；改前6项均失败、改后均通过，旧用例和断言不削弱。4源码文件独立只读复核无阻断，相关231项回归全部通过、0失败／跳过／取消，类型检查exit0，已冻结；日志`transport-deadline-final-regressions.log`及`transport-deadline-final-types.log`。该窄修不重复本地完整全应用，由新PR的远端完整测试／构建／数据库及六项必需门禁验证，不提前当作远端绿灯。

生产选段继承的单一路径已取得确切子任务证据：parent任务`ab193199-bffd-4ec9-937b-91fb825083d1`／revision10的私人note`2e44fd57-94e2-47ff-92bb-9deb78829bec`含`QA_SELECTED_HANDOVER_1207`，仅勾选这一条并给出不含私有canary的新目标，未运行模型。生成child`baa60f40-0dff-4931-8cee-4a70aa3b0718`／session`baeac817-e6c1-4276-bb07-e34e0dc862b8`／revision1／createdAt`2026-12-08T01:22:37.168Z`，UI URL精确指向child。GET只有所选内容note`ff292e66-b3f3-45af-a16a-a72a1bfdea09`和继承说明`37bba458-74c1-40d3-9202-7965639fe6aa`两个private-notes，messages／turns／businessforms／legacy均0；全JSON含所选note而不含`PRIVATE_ONLY_QA05_1207`。四个来源绑定原access／客户／商机A／项目，selectedTargets为空；执行GET显示canPrepare true、steps／receipts／grants均为空。该结果确认本次显式选段继承，不替代旧客户回执续接未捕获身份，也不代表双成员／双租户验收。

普通板块切换也完成一条生产反例：从含私有canary的parent任务工作区，不携带carry参数进入本次客户详情，打开助手并等待加载完成，显示客户管理／详情上下文及未创建任务的空欢迎，DOM不含`PRIVATE_ONLY_QA05_1207`。该次没有模型调用或业务写入，随后返回parent任务URL。这里只确认普通切换隔离，显式carry／return仍待真实验收。

## 原任务与顺序（历史执行快照）

| 任务 | 内容与完成标准 | 当前状态 |
| --- | --- | --- |
| AI05-01 | 对照远端main核对完整发布范围、依赖、DDL及凭据边界 | 已完成；基线a2b38eb6，220文件，201产品文件冻结一致 |
| AI05-02 | 核对真实测试环境、OIDC、工作空间与成员身份，禁止用mock或service冒充OBO | 生产既有成员OBO只读目录核验通过；用户决定生产QA验收，beta延期 |
| AI05-03 | CI完整数据库验收接线：旧管理员fixture与独立业务服务角色均必跑，覆盖率合并 | 接线已完成；v162为527＋99，PR865及main4a14扩展后为528＋103真库0跳过且两份覆盖齐全 |
| AI05-04 | 客户端取消信号贯穿HTTP、任务服务与模型／工具请求，保留总预算 | 本地修正及183项相关回归通过；实际平台取消／计量仍待联合验收 |
| AI05-05 | 真实Atlas／Runos成员OBO短问答、公开工具与正式拜访分析，记录真实来源 | 私人草稿及正式拜访准备成功，分目标块与来源已核实；复盘报告为空不算通过，平台计量对账待验 |
| AI05-06 | 任务聚焦、跨板块延续、选段继承及来源变化恢复的真实会话验收 | 单note继承、普通切板、显式carry／return、历史与前后API快照保持已验；来源变化正确拒绝旧上下文，但memory类恢复入口缺失，正在补齐并待生产续跑 |
| AI05-07 | 客户／商机／拜访／履约受控保存、明确确认、真实回执及刷新恢复 | v163反馈F6已正确绑定确认计划且历史保留；新客户AI草稿成功但首次原生保存未知，正式复盘F6／F7未通过，旧项目AI草稿尚未执行；继续诊断及复验 |
| AI05-08 | 双成员、双工作空间、双租户与撤权／恢复联合反例，不泄露私有正文 | 用户明确递延至后续公测beta，当前PG反例保留，不声称真实平台通过 |
| AI05-09 | 断网、并发、批次失败、跨日和用量／期限／取消反例 | 本地与真实平台分开记录，不互相替代 |
| AI05-10 | 冻结候选、建立PR，六项必需门禁及CodeQL／Sonar结果据实登记 | PR868及独立main46df完整门禁和真实数据库通过；来源恢复入口窄修须新head另走门禁 |
| AI05-11 | 按PR、squash、release tag、owner生产门流程发布 | v162、v163已上线；v164镜像构建后在owner审批前取消，待最终候选统一审批，不需要新增数据库初始化 |
| AI05-12 | 对照线上镜像／健康身份及真实业务验收，回填累计与剩余批次 | v163双仓／主机拉取／公网health匹配通过；本节明确记录已核实与失败项，AI-05仍进行中，真实平台账本需Opera登录 |

## 当前已核事实

- `HEAD`与获取后的`origin/main`均为`a2b38eb610d4ece1a2efdde137f340fe1cf32651`，无提交漂移。工作树中174／175及AI-01至04共享文件已交叉，按完整候选评审，不能把整树冻结结果套给任意拆分子集。
- 原候选220文件：18文档、2依赖文件、149源文件、51测试文件；暂存区原为空。201产品文件与AI-04冻结hash相同。全变更内容Gitleaks检查无泄漏；无DDL／Prisma schema／环境文件／数据导出变更。
- 依赖差异仅已批准的DS17.0→17.1、UI14.0→14.1，Tokens6.0.0未变；继续精确锁定。
- 发布前生产健康为`v0.1.161`／`953e9709`，当时不能验证候选新能力。当前已升级`v0.1.162`／`4630059b`，用户授权在Ruyin Studio默认工作空间使用明确QA标记对象验收，范围见下文生产进展；没有扩展到任意真实业务对象。
- 本机4060为dev／demo配置，没有真实Atlas／Runos／OIDC凭据；不能作为真实OBO验收入口，也不增加假登录绕过。
- beta已有部署SSH及三项栈变量，但没有完整应用环境secret；既有2026-11-22准备度运行45056379584虽工作流成功，报告为`not_ready`。不能把Actions成功当作环境可用。现有生产供给探针为service身份且选运营provisioning空间，不作为隔离QA验收。
- 2026-12-06已登录生产页面发送一次只读公开网页检索请求；页面返回“本次请求未完成”，点击核对未恢复。未得到成功结果或可核实回执，不宣称Atlas／Runos可用或计量通过；未保存客户、商机、合同等业务数据。
- 随后在相同真实登录会话打开GET `/api/platform-check`：C1／C2、Atlas与Runos成员OBO换票通过，Atlas认证目录12个模型及Runos11项能力可读。Atlas版本0.10.3，线上契约`c1-ccd1b2cb48f8`与旧钉`c1-5f484ea774f6`不同，正在审查请求／错误词汇后修正，不能盲目改钉消除告警。没有执行收费C3 replay probe，目录核验不等于模型业务成功。
- 本次只读beta诊断run47657000879成功执行，正文依旧`not_ready`：环境、compose、VERSION和三个容器均不存在。日志保留；没有借诊断创建配置、启动容器或读取生产凭据。
- 公开研究随后完成状态核对：旧版本工作板显示“模型用量达到限额”，耗时25.4秒、模型用量28135、4次模型请求／5次工具调用，没有交付答案。这里只能确认界面保留失败与用量记录，尚未对账平台账本，也不能据此证明候选预算／取消通过。没有重复发送相同研究以增加花费。
- 新建独立私人测试对话执行不调用工具的短问答，真实返回“AI05 基础模型连通成功”，工作板答复完成，耗时1.9秒／用量3785／外部能力调用0。可确认当前正式成员基础模型链路成功；它不是候选版本、业务写回或平台计量对账通过。没有读取业务资料。
- 官方Atlas v0.10.3提交`854e3fd9c40420ec4beeb1762e9cbfdd22b453d0`契约已审：请求必填规则未变，新增7个不可重试错误码，无删除／重分类。修正应用类型、强制工具选择结构、应用元数据成对发送及完整错误fallback后才更新指纹，79项定向和类型检查通过；未升级任何依赖。

## 真实测试矩阵

| 上下文 | 身份与范围 | 关键反例 |
| --- | --- | --- |
| A1 | 测试租户TA／WA1／负责人U1 | 本人任务、两个商机、原页面保存和回执 |
| A2 | TA／WA1／销售U2 | 私任务隔离、范围收窄、写权限／席位撤回和恢复 |
| A3 | TA／WA2／同一U1 | 跨工作空间拒绝，不复制授权／私有正文 |
| B1 | 独立租户TB／WB1／U3 | 同标识攻击、历史／导出／回执／继承拒绝 |
| ANON | 无会话 | 所有受保护端点拒绝，不返回业务正文 |

每个真实上下文使用独立会话，所有保存仅作用于带本次QA唯一标记的对象。报告记录经核实的身份、来源、request／call／task关联及使用量；不导出Cookie、成员票据或原始凭据。现有PG和ReactDOM模拟后端证据仍保留其边界，不记作本批真实平台完成。

## 发布边界

授权已经具备；用户已明确改为生产QA验收，后续再建beta。不得复制生产凭据到beta，不新增特权或削弱OIDC／租户／工作空间隔离来通过验收。生产测试只用明确标记的测试对象，不触发外部通知及实际收付款，不将测试动作伪装为真实业务成果。

生产部署门由owner在GitHub本人审批，依据[部署runbook](../50-deployment/30-deploy-review-runbook.md)。本任务可以准备候选、PR和发布运行，不能代替本人点击审批。线上验收按用户指定顺序在发布后执行，未做的真实多租户／多成员检查继续登记为递延。

证据目录：`/private/tmp/yucer-ai05-20261206/`。累计AI-00审计及AI-01至04本地实施完成；AI-05进行中。

## 发布前工程验证

- 数据库CI保留原DDL步骤及六个必需job名称，完整发现78个数据库测试文件，分为管理员67与服务角色11个互斥集合，缺失登记或错误角色立即失败。两组在schema成功后均必跑，前组失败不会跳过后组，也没有`continue-on-error`。CI数据库超时由10改20分钟：本机管理员组实测442秒，服务角色组225秒，加安装与DDL需保留完整运行容量。
- 两份真实数据库lcov都必需，缺失／空报告拒绝合并；先合并角色覆盖，再与offline合并。方括号路由的HTTP测试新增直接import桥接，确保既有三个真实处理器文件在CI必跑并进入实际覆盖，未只测试桥接脚本。9项库存／失败传播／覆盖完整性检查与13项真实HTTP处理器通过。
- 新建且仅用于本轮的隔离CI复现数据库，使用既有150个增量，不新增DDL。管理员组527/527、服务角色组99/99，0失败／跳过／取消。第一轮服务角色99项中旧`acceptance-chain`fixture缺可信回执读取器导致1失败；补上真实Prisma回执／确认grant读取，保留原7步业务断言后，单例及完整99项全部通过。未改为管理员运行或跳过。
- 首轮全应用因平台诊断3处旧Atlas指纹断言失败；修正为当前钉常量并保留契约变化及最低版本拒绝反例。其后完整应用4828项：4202通过、626数据库条件跳过、0失败。HTTP取消撤权边界进一步复核后还将冻结复跑最终候选；不把此中途结果当最终发布绿灯。
- 最终取消专项共13项、相关183项通过，Atlas与平台诊断96项通过。新增两项使用真实Atlas SSE响应体及AbortSignal，覆盖已显示部分文本后权限拒绝或复核抛错：先取消底层传输再关闭生成器，第二段不泄漏、只留原始问题、不保存部分旧答案、租约释放、不发送成功哨兵。正常完成和后续独立记忆提取保持原契约。
- 最终冻结全应用4830项：4204通过、626数据库条件跳过、0失败／取消；完整真实数据库另有527＋99项均通过。TypeScript及88页生产构建通过。212个产品文件hash在最终测试／构建后没有变化；暂存完整新文件时另发现一处多余EOF空行，提交前仅删该空行，逐字节等价核验见`post-freeze-whitespace-only.json`，没有业务语义变化。
- HTTP13项、CI接线9项、取消相关183项、Atlas与平台诊断96项通过；定向集合重叠，不与全应用累加。Gitleaks对238个变更文件全文扫描通过；无新增非ASCII源行、依赖或数据库结构变更。数据150表、错误信封、端口8载体、页面88／77槽位、DS精确锁定及SCA一致性检查通过。
- 最终日志为`app-frozen-final.log`、`build-frozen-final.log`、`db-admin-lane-first.log`、`db-service-lane-final-success.log`、`http-handler-ci-final.log`、`cancellation-targeted-final.log`、`atlas-platform-fixture-final.log`。原失败／中途结果保留，不覆盖成最终成功。数据库角色及覆盖率报告`ci-role-verification.json`，产品冻结`product-source-freeze.json`。

## 首个远端候选与安全修正

[草稿PR864](https://github.com/vxture/vx-agent-yucer/pull/864)首个head为`e6a076f89cb904bb0006e54cc4e76aed1431a71c`，CI47661005192。Git HTTPS两次传输失败后，使用官方Git Data API上传；远端commit SHA与本地完全一致，完整tree为`b4af8d226d8a4150816de7bd3852429a51351d36`，没有另造不同候选内容。

六项必需检查通过。远端Node22.23.5完整4830项：4209通过、621条件跳过、0失败；与本地Node24的4204／626差异按原始日志分别保留，不伪装相同计数。HTTP13项通过，实际handler进入覆盖；构建88页通过。真实数据库管理员527项＋服务角色99项全部通过，0跳过；数据库job11分28秒。两份数据库覆盖297／321文件合并为402，归一化后与offline合为1123个路径。日志及下载产物保留在本批目录。

CodeQL扫描作业成功但实际PR检查发现5项high告警，均为SSR测试使用正则删除HTML标签。已改用既有htmlparser2解析文本节点，保留原断言，新增含引号内大于号／实体／script/style反例；没有抑制规则、升级依赖或把扫描作业成功表述为安全通过。

Sonar扫描作业成功但实际PR质量门为ERROR：新增BUG11、漏洞1；新覆盖率约86.8%、重复约0.1%、热点0且reviewed100%，这些指标达标不抵消BUG和漏洞。排序告警改为显式比较；权限、UUID、来源key等保持旧code-unit顺序，保留缓存／hash／重放契约。CI运行器移除CLI lane拼入子进程参数，改固定coverage参数，测试路径拒绝控制字符、选项、穿越和软链越界，并添加Node真实option terminator及恶意名称负例。修正后需在新head重跑所有远端检查，不能沿用首head结果。

安全修正后的本地全应用4833项：4207通过、626条件跳过、0失败／取消；类型及88页构建通过。CI路径／参数硬化11项、HTTP13项、业务排序61项、SSR与详情44项通过。没有关闭规则、削弱检查或修改质量门，等待新远端结果。日志`app-security-final.log`、`build-security-final.log`、`ci-wiring-sonar-fix-final.log`、`sonar-advisor-task-sort.log`及`sonar-detail-sort-codeql-final.log`。

第二head`0589760fa8263fd867f27f599f7a1a6e89febf99`／CI47663872481的六门全部通过。Node22实际4833项：4212通过／621条件跳过／0失败；数据库527＋99项、HTTP13、CI接线11全部通过，数据库job11分32秒。实际CodeQL PR检查成功、开放告警0；Sonar精确head质量门OK，BUG／漏洞0，可靠性／安全性／可维护性均A，新覆盖率86.8%、重复0.1%、热点reviewed100%。不是仅凭扫描job成功下结论。

身份链路最后复核发现人工任务、手动记忆提取和技能目录在缺成员票据时可能把undefined传给客户端，触发合法后台service模式。新增人工HTTP共用票据检查：缺失／空串／空白401，读取异常脱敏503，在计量、轮次、模型或目录调用前拒绝。旧turn／stream及拜访空白票据同时一致化；记忆只读操作及真正后台服务身份路径保持。114项相关测试与类型检查通过，真实Atlas／Runos测试传输确认mint使用obo。第三head须独立跑全部远端检查后才合并。

第三head`cc3b4c91`的构建及CodeQL通过；远端全应用4847项：4225通过、621条件跳过、1失败，唯一失败是新记忆测试重复导入同一模块的仓库规范检查。已合并该测试导入，保留功能断言；原失败日志保存，修正后以新head重新检查，不沿用旧成功。

## 最终合并、发布与生产验收

最终PR head为`82966ebe4267221ba864af8808baa9b5f1d9bacb`，CI47666667299：六项必需检查通过，Node22全应用4847项／4226通过／621条件跳过／0失败，真实数据库527＋99项全部通过且0跳过，HTTP13、CI接线11及88页构建通过。实际CodeQL PR检查成功、开放告警0；Sonar精确head质量门OK，BUG／漏洞0、新覆盖率86.8%、重复0.1%。没有把条件跳过当作数据库验收。

PR864已squash合并为`4630059b85f5a96e5e74948a4f7f0fa015c9b8c2`，完整tree`2813788db862f0dd9a90054cfe3353aa169a70bb`与已验证head相同。main CI47668199893独立完成六门、4226项常规、626项真库、HTTP13／接线11及88页构建。main Sonar仍有既存5个BUG／11个漏洞，逐key对比原a2b38eb6均无新增或删除；CodeQL9个历史medium亦无新增。不把主支历史ERROR说成已清零。

用户12月7日在GitHub本人批准production。v0.1.162发布run47669416676于2026-12-07T23:33:45Z（PST15:33:45）成功，deploy日志两次health200。GHCR与ACR四个标签push摘要相同：`sha256:2de2c662eb2b0c7d1e1162204656301d2a0a37b0b5816443f298a0c22b2547d6`。独立公网health确认version v0.1.162、gitSha4630059b、stage production、status ok。没有新增DDL、环境修改或DS升级。

上线后浏览器曾因真实会话过期转到Vxture Accounts登录页。用户随后恢复登录，已按既有授权开始生产QA，最新已核实结果见下一节；不再沿用“尚无生产QA对象／模型请求”的旧状态，也不将上线完成代替全流程验收。

证据：`v162-deploy-final-evidence.json`、`remote-main-release-ready-4630059.json`、`main4630059-sonar-diff.json`、`main4630059-codeql-diff.json`及`production-qa-plan.json`，均在本批临时证据目录。累计AI-00审计和AI-01至04能力已随v0.1.162发布；AI-05工程及发布完成，生产业务验收仍在进行，真实多租户／多成员／beta按用户明确指令递延，不标记全批完成。

## 2026-12-07 生产QA进展

v0.1.162已在Ruyin Studio默认工作空间恢复真实登录。本节按主任务的生产浏览器观察登记，不使用本地模拟结果替代，也没有读取生产数据库或保存成员票据。结构化记录为证据目录的`production-qa-evidence-20261207.json`。

- 私人任务`b44a14d3-952b-473b-8658-e37dd0b8da01`已成功生成仅在任务内的草稿。工作板记录耗时13689ms、模型用量16316tokens、3次模型请求、2次工具调用；这不是已完成的平台账本对账或所有工具类型验收。
- 原页面首次受控保存两次显示未知结果，界面分别出现“UI操作被拒绝”和“结果尚未核实”。随后显式分开prepare／grant／execute，成功生成客户`491ded8b-fd9b-4ab0-ba04-a9f2d610f288`，编号`ACC0035`，名称`QA-AI05-20261207-客户（内部验收）`。执行步骤`01b8e17f-a829-4efb-90cf-f0704baa7c07`、回执`be73896c-c4f3-4b1e-be18-85b0a90acb15`、确认grant`5a6eb994-6120-47c8-9021-58728f83c4c7`均已核实。
- 此后用原页面相同请求重试，恢复的是同一客户，没有观察到重复新建。该结果确认本次请求恢复成功，不抵消首次原生保存未知结果；结构化执行超时修正已有本地49项真实服务角色数据库测试通过，但尚未部署，当前不把生产根因完全确认。
- QA联系人`QA陈工（内部验收）`已保存，GET核实标识`c8650531-6472-4c6b-8750-09666475d76c`，职务`QA技术评估`、部门`内部验收组`，未填写电话或邮箱。未把测试联系人伪装成真实业务人员。
- 基于客户回执继续后，页面已显示带业务记录的新空任务，未见旧私人对话或草稿复制。新任务URL／task标识尚未捕获，因此续接只记录局部观察，不能标完整通过。
- 原页面已分别新建同客户的两条商机：A为`7533e803-3f4f-4109-a888-7d968e68d16a`／`QA-AI05-20261207-设备诊断A（内部验收）`，需求聚焦试点范围与样本负责人；B为`c240ddb5-9022-4549-a5c7-0aafa045337a`／`QA-AI05-20261207-知识助手B（内部验收）`，需求聚焦知识资料负责人及授权边界。两单金额均为0，不代表真实交易或收付款。
- 联合拜访草稿`a907e16d-63e3-46a7-8b5f-fcb700904fa2`已保存，主题`QA-AI05-20261207-联合拜访（合成验收）`，对象QA陈工，方式solo，预计60分钟，计划时间填写为2026-12-08 14:00。这里只是未来计划及合成验收，不能由本机日期反推为已发生拜访。目标`4615bd6d-4adc-4149-911f-351a899856e7`关联A，事前预期mostly，期望初步范围及样本负责人；目标`3edc426b-b7ef-4e7a-bee6-b364586988fd`关联B，事前预期explore，期望找到负责人并待IT确认，不以全部资料授权作为本次预期。
- 正式智能准备已成功，报告`5e124896-4968-4151-8383-72aa2ee14a59`／运行`bdd0eb59-470e-bd1a-3eff-f2a547a48dbb`使用`deepseek-v4-flash`，两个独立目标块均含来源。A的预算、B的授权仍保留未知，没有把建议伪装为已确认事实。
- 确认计划修订`d24a826e-d0a3-48c8-a32f-246d1117f4a4`的创建时间为本次运行UTC00:07:29.983。原合成反馈标识前缀`a83a981c`／互动`1b3dd13c-963d-48ce-bf3d-0b07884a221a`，更正反馈前缀`e4fd5212`／互动`2c9176d1-469d-4971-b9ec-86ec21075b12`且关联更正原条，两条occurredAt均为UTC00:07:00.000、planRevisionId均为空。原始表单默认时间只有分钟精度，早于确认约29秒，因此不认定为计划数据丢失，也不事后将较晚计划回填为先前反馈依据。
- 复盘POST在界面先显示失败；GET核实有报告`6f002f6b-09cb-403c-82e9-07a7a407145b`／运行`d5849eaa-fcf2-bc24-72b1-2e7c05a1ccde`，创建于本次UTC00:08:49.359，但输入goals为空、planRevision为空，正文各项均为空数组。报告存在不能替代有效复盘，故本项未通过；时间默认精度与空报告处理正在本地修正，保持不得事后回填计划的约束。
- 合成合同`a4840006-368c-4875-8f7d-1d2c4695ae82`／`QA-AI05-20261207-CON`／`QA内部验收合同（非真实交易）`已保存，关联本次客户及商机A，CNY0，状态active，期限2026-12-07至2027-01-08、提前提醒30天。续约子合同`e1c2e6b2-03a2-4a67-bee4-479732a975a6`／`QA-AI05-20261207-CON-R1`／`QA内部验收续约合同（非真实交易）`为draft、CNY0、同A，期限2027-01-09至2027-02-10。页面前后续约链显示2/2、父子关系正确，父合同已续约且不能再重复续约。
- 合成项目`faef58af-fcb8-4c46-b70a-aee1241f84ca`／`QA-AI05-20261207-PRJ`／`QA内部验收交付（非真实交易）`已保存，关联同客户及A，CNY0，subscription模式。里程碑`c8233534-2087-41f0-a858-01a250be7a90`为第1项`QA验收门槛（内部合成）`、pending，当前due为空；最初日期填写在保存前被React重绘清空，不认定为服务端数据丢失，待通过小聿草稿纠正。
- 上述项目及里程碑的合成回款计划CNY0.01、到期2026-12-10已创建；原页面标记invoiced后，登记settled及实际金额CNY0.01成功，已了结列表可见且后续操作禁用。paymentId尚未捕获；这些只是合成账务状态，没有实际开票或资金流转，不记作真实收款。
- 新私人任务`ab193199-bffd-4ec9-937b-91fb825083d1`／会话`383e64ec-174b-450d-b1f5-ac0e18bff63e`要求精确读取上述项目里程碑，仅准备done草稿，预期due为2026-12-10、actual为2026-12-08。GET核实read／formDraft／save均为true，确有该项目引用，来源版本`71911706e80505933c714fcc65fb7876579a0920c46198e4982e559794ae6e11`；前两轮实际草稿只有private-notes／conversation-input，没有业务草稿。
- 该任务两轮`44c84d1a-4cd4-4003-adbb-47bc619abde7`／`66dd3e08-2951-43ed-8fac-182a7ae7fea5`的服务状态均为succeeded，但truncated均true、toolRounds均3、各3次模型请求，分别耗时44469ms／25203tokens和89675ms／27055tokens，externalcalls均为空。模型没有按要求产出业务草稿，故本项未通过，不能以服务轮次成功替代任务结果。私有标记`PRIVATE_ONLY_QA05_1207`尚无业务写入；因为没有实际业务保存，也不提前宣称完整私有标记排除验收通过，验证任务继续只读诊断。
- 页面仍保留旧任务`b44a14d3-952b-473b-8658-e37dd0b8da01`的URL，没有切换到上述新任务，刷新会恢复错误任务；此问题已确认待修。旧客户回执续接的新task身份未捕获也继续单独保留，不用本次私任务标识替代。
- 第三轮补充精确里程碑标识及reason后，同一任务成功生成项目草稿`42903e91-eebc-4841-964e-7ac0d099a1ea`／key`qa_ai05_milestone`／revision9，module为project、target为上述项目，base为上述来源版本。草稿仅变更指定里程碑：第1项原名保持、status done、due2026-12-10、completed2026-12-08，reason为“内部合成验收：补齐日期并验证里程碑完成登记，非真实客户验收”；基线pending、due／completed为空，未填acceptance。草稿正文确不含`PRIVATE_ONLY_QA05_1207`，但尚未执行或取得保存回执，只证明精确补充后适配器可产出草稿，不倒推前两轮确切错误码。
- 第三轮`42a3c783-9a71-45e7-a3c0-832378646ee2`耗时106260ms／28014tokens／3次模型请求／2个工具轮次，truncated仍为true但已交付业务草稿。该轮表单导航把URL更新到ab193任务；此前无表单时的新任务URL缺陷仍成立，不能以这次表单导航抵消。主任务正在打开复核页尝试受控保存。

下一步验证项目草稿明确确认保存／回执及私有标记排除，修正并复验无表单时的新任务URL身份、反馈时间精度和空复盘；继续有正确事前依据的复盘，补捕合成回款和续接任务准确身份。候选修正部署及复验、平台用量对账及取消／并发等仍按各自证据验收。仅处理明确QA对象，不触发外部通知或实际收付款；真实多租户／多成员／beta继续递延。

## 生产QA后的本地候选修正

本地中途完整应用4858项：4227通过、631数据库条件跳过、0失败；这些条件跳过不算真实数据库验收。原生保存真实服务角色PG49项、拜访真实PG4项、拜访定向60项及时间边界12项通过，定向集合可能重叠，不相加充当全仓计数。该轮完整生产构建88页通过。此后又增加任务URL同步与模型草稿收尾修正，最终候选还要重新全量运行；不能沿用4858项或该构建作为新增修正后的最终结果。全部仍为本地候选，尚未部署，不将其回写成v0.1.162已修复或生产QA通过。

草稿收尾的代码问题已确认：`BusinessReadContext.completing`阶段没有检查prepare工具返回的`ok:false`，就标记`privateFormsFinalized`并退出；任务服务捕获域错误后实际业务表单仍为0，界面只得到“未生成草稿”和收敛提示，没有具体可处理原因。项目表单契约虽说明精确里程碑标识，却没有告诉模型修改现有name／dueAt必须填写reason；实际领域服务一直严格拒绝缺reason的变更。生产的dueAt空值改为指定日期符合此规则条件，但当时没有记录prepare具体错误，不能断言生产必定由该错误造成。

对应候选修正补全真实项目契约，在草稿收尾失败时映射既有安全错误码为具体原因和需要补充的内容，继续如实保留“业务草稿0”的状态；不追加模型轮次、不扩大40000tokens／240秒预算，也不自动执行。新任务URL与实际任务身份同步另行修正。生产两轮没有业务草稿、错误任务URL和空复盘的原始失败证据继续保留，必须待候选最终回归、正常发布后分别复验，不能靠本地通过消除生产未通过记录。

任务URL修正已冻结7个客户端文件：协作空间新开任务先持久化旧私人输入，再清task／form／xyTask／xyForm；成功创建、选择历史及基于回执继续时同步精确task，刷新按该URL恢复。同task保留form，换task不沿用form，其他query／hash保留；后台refresh不主动导航，避免覆盖模型发起的业务页面导航。foreground及epoch／scope／location守卫阻止隐藏或延迟任务回写导航。旧显式续接仍保留历史且各模块指针独立；原生页面选择不同task回其协作空间，不能重绑旧xyForm。不扩大普通业务路由task参数契约，不改变拜访场景及继承子任务既有精确workspace链接。94项定向测试、类型和diff检查通过，最终独立只读复核无阻断；完整应用仍须由主任务在所有候选修正完成后重跑。

后续本地真实服务角色完整11文件执行103项全部通过，0失败／跳过／取消，测试耗时299158.973987ms；但Node24覆盖率报告器抛出`TypeError: Cannot read properties of undefined (reading 'startOffset')`，该命令最终exit1。因此只能登记“103项测试通过、覆盖率报告失败”，不能说整条带覆盖服务lane已绿。原日志`prod-fixes-service-lane-final.log`保留；同103项无覆盖完整重跑已exit0，0失败／跳过／取消，耗时202917.572444ms，日志`prod-fixes-service-without-coverage.log`。远端Node22带覆盖的必需检查仍必须执行，不改CI或绕过报告要求。

新增精确项目配置及失败反馈后，第一次完整应用4873项出现1项既有compound首问题预算边界失败：全局工具说明增加了schema开销，使收尾容量不足。仅压缩工具description并删除target／action重复说明，保留schema字段／枚举、成对校验、40000tokens／240秒预算、原fixture及断言。最终r2完整应用已exit0：4873项／4242通过／631数据库条件跳过／0失败／取消，日志`prod-fixes-final-r2-tests.log`。本机聚合覆盖率91.36%行／89.57%分支／79.13%函数，不是PR新代码覆盖率或远端Sonar结果。

精确契约及草稿反馈最终174项定向和类型检查通过。98条各类授权客户／商机／项目／合同的合成内存fixture中，module-only契约64756bytes，精确项目milestone契约2358bytes，减少96.36%；证据`exact-project-contract-size.json`。这是受控合成数据的字节量比较，生产token节省未实测。旧module-only及UI表单目录兼容保留，精确target／action只读所需配置并绑定重查来源，不扩大业务范围或自动执行。

工具说明压缩后重新执行11项必要非测试守卫全部通过；33个变更文件完整内容Gitleaks扫描0发现，新增704行源代码ASCII检查通过，30个源码文件扫描前后SHA一致。证据`prod-fixes-r2-final-guards-result.json`及同前缀日志。最后r2完整构建已exit0，88页及类型检查通过，日志`prod-fixes-final-r2-build.log`；该结果属于最后源码，未沿用此前构建。原生PG49、完整服务角色103、拜访PG4、URL94及其他定向集合重叠，不累计相加。候选本地验证已冻结，准备提交33个文件并进行远端门禁；尚未部署，生产原始失败及未完成项继续保留。
