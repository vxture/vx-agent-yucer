# 184 AI05-A 原项目保存与回执可靠性

日期：2026-12-09，America/Los_Angeles。用户已批准AI05-A按流程执行。
承接[183后续批次](183-xiaoyu-acceptance-followup-batches.md)。状态：本批六项当前范围通过。
v173已由owner本人审批上线，原项目保存、持久回执、独立业务读回及刷新一致均完成。
AI-05父批仍未结案，来源更新后的成果续接归AI05-B；历史失败保留。

## 最新结果：v173已上线，原项目保存闭环通过

owner账号stonesmoker批准production；独立deploy48276158785于2026-12-09 10:15:26 UTC完成成功，
即当地12月9日02:15 PST。审批后重新核验同一build48273081340／attempt1及真实artifact，
主机实际ACR拉取下文精确manifest，按digest启动且不重建镜像；两次部署health200及独立公网
health均为v0.1.173／5a4fa56d／production／buildTime09:40:11Z。没有平台／Atlas或DDL发布。

10:20 UTC重新预检原task007d12cd／revision3、draft97fc6116、step19fb8b6e及来源2f9b21ed，
原proposal13:44:42.901 UTC尚未到期，实际项目仍0%、里程碑未开始／无日期。
页面慢核对完成后，按原差异只选原步骤、勾复核，点击一次“授权并执行”。未新建任务／草稿、
重新prepare、续期、发起模型请求或另点原生表单保存。

服务端持久receipt4739cbd8-4af7-46d1-b6f9-6c64ac015f35于10:21:35.168 UTC建立，
关联原step19fb8b6e、task007d12cd及grant eedc1b95-1e1a-4265-afa6-1afde7f0fce1；
ask_always、confirmedIds只含原step、maxActions1／remaining0。result精确指向原projectfaef58af，
版本更新为0799b804，step succeeded、lastError=null。execution GET刷新后仍是同一receipt1条。

独立正常交付页显示原项目进展100%、金额仍0，原里程碑已完成、改期记录1次且reason为原文；
正常原生表单选择同project＋序号1，读回name不变、status done、dueAt2026-12-10、
completedAt2026-12-08、acceptanceBy及acceptanceAt均空。刷新后再次选序号1，全部字段相同。
该页面不暴露milestone UUID；原不可变表单锁定UUID，服务及数据库project＋sequence唯一约束
保证此独立读取对应原节点，不以名称相同代替身份校验。没有提交此原生表单或制造重复写入。

工作板刷新后保留“已完成 · 保存”及业务记录入口；自有写入使来源版本改变，旧任务正文暂停，
显示“关联资料已更新，旧上下文暂停使用”。这是合法来源失效，不能把旧资料继续当当前信息；
canPrepare=false不表示回执失败。尚未点击基于回执继续，此真实成果接续留给AI05-B。

原受控写入、回执及独立读回已审；本次只读唯一回执核对结合隔离PG并发／回滚负例完成A05，
没有在生产重复提交或制造撤权／并发事故，不能扩大为真实多成员／租户或provider取消已通过。

## 已完成的发布检查

PR878最终751455c8及精确squash主干5a4fa56d全部检查完成，文件树ad054c71一致。
主干CI48269423046真实PG643／643、普通4329通过／638条件跳过、动态HTTP14、发布回归106及88页构建通过。
最终PR实际Sonar质量门OK、新增覆盖率92.0354%、重复0、问题0；main analysis90c461df
仍为历史ERROR，4273项旧问题逐标识新增／移除／变化均0，CodeQL9项旧medium无变化。

v0.1.173／build48273081340 attempt1构建成功，完整提交5a4fa56d4f7ff801f41d3f398964213020c7b547。
发布artifact16268383076实际ZIP555字节SHA256校验通过；GHCR发布标签及SHA标签原始manifest、config及
全部运行身份一致。实际Trivy analysis2353230971 HIGH／CRITICAL结果0，SARIF完成且精确回链，密钥无泄漏。
manifest为sha256:b3bdb71c007d02112ede3b7acb5d14a6f4862d2382bf64a924af3dc006270c99，
config为sha256:4bd7c4577bd5fee543f31073fc53df35c8a164a5f3bb8a9db56e1072f98d1289，
buildTime2026-12-09T09:40:11Z。ACR为可信原工作流实际核验层级，不冒称独立读取ACR原始字节。

本机首次pull180秒超时记INCOMPLETE；第二次拉取及镜像／隔离／TCP通过，但后续探针FAIL，旧记录保留。
最小临时harness补固定阶段诊断、保留部分响应，两次GET各10秒、总25秒，无重试；身份／隔离／清理未变。
新harness独立10项离线与审查通过；最后实际运行3531e23e PASS，两次health200精确身份，
非root、internal唯一网络、namespace地址、无宿主端口／挂载、capdropALL及清理通过，源码hash前后稳定。
这是启动验证，不替代生产业务验收；前两次结果不追认为通过。

独立deploy48276158785明确选择build48273081340，审批前后发布记录校验通过，owner本人已批准并上线。
本次归档仅改文档，不再打应用tag、重建或重复部署；已验证镜像身份保持下文记录。

## 历史：v171原案例与一次受控提交

仅恢复原QA task007d12cd／revision3、form qa_ai05_v165_milestone、draft97fc6116、step19fb8b6e，
目标为projectfaef58af下milestonec8233534。当前成员／workspace及来源版本2f9b21ed经现有只读入口核实，
未改任何身份、来源或授权政策。里程碑原状态pending、无计划／完成日期，项目进展0%、金额0。
批准差异仅登记该内部合成里程碑完成及两个日期，不涉及真实验收、合同、金额或回款。

08:14:16 UTC预检时proposal到期为13:44:42.901 UTC，尚未过期；不能按日期猜测已过期。
08:18:36.850 UTC在v0.1.171／671a964c正常界面仅点击一次“授权并执行”。响应HTTP503，
页面提示提交响应中断；当前任务仍保留。独立execution读取仍为原step pending、lastError=null、
可见grants／receipts为空；独立交付页及刷新仍未开始／无日期、项目0%。

v171当时只证实本次未核实成功。grants投影按session过滤，空列表不能证明DB无历史grant；
HTTP503／无可见回执不能证明未入库、完整回滚或唯一失败位置。当时保留原请求场景，在修正上线前未再次提交、
未重新prepare、未替换草稿、未续期、未发起模型请求。上线后先重新读取当前状态及实际时钟，
再选择同一业务目标的正常恢复；若已过期须明确记录，不能静默延长或替换案例冒充通过。

## 确认缺陷与候选范围

普通grantExecution在25秒Serializable事务内、首次任务锁前后合计五次刷新完整远端身份链。
该链含Accounts／C2等依赖；虚拟每次6秒可使五次刷新超过25秒并产生P2028／503。
真实隔离PG红绿测试也证明原版五次均在事务内，候选为事务前一次、获锁后一次。
这是确定的代码与本地因果证据，生产尚未取得错误码／阶段，不能宣称此次503根因已唯一确定。

候选在获锁后重新核验当前权限，嵌套读取仅复用本操作当前身份；任务、来源、权限、记忆、知识、
期限仍实际重读，原生写适配器保留独立刷新。无跨请求缓存，不调整事务期限、隔离、重试或proposal。

HTTP错误及200 partial路径增加固定响应header；客户端仅投影合法阶段、固定错误类别、随机UUID、
有界耗时和P加四位数据库码，不读响应正文，不记录身份／URL／SQL／原始异常，不自动重试。
区分context／read／grant／batch／execute／native_save等业务边界及response序列化失败，
原有body形状、status、retryable及授权处理保持一致。

## A01至A06进度

| 任务 | 当前结果 | 证据／剩余 |
| --- | --- | --- |
| A01 原任务预检 | 通过 | 同任务／身份／来源／差异／实际对象与未过期期限核实 |
| A02 恢复与执行清单 | 通过（本次范围） | v173原草稿／清单可恢复，正常保存完成；来源变更后合法暂停旧正文，回执保留 |
| A03 一次受控保存 | 通过 | v173原不可变步骤一次提交，精确grant／receipt／原project关联；旧503仍保留 |
| A04 回执与独立读回 | 通过 | 独立交付页及原生表单读回全部字段，业务／回执／工作板刷新一致 |
| A05 幂等／并发／回滚 | 通过（约定的隔离验证＋真实只读范围） | 真PG并发／来源／撤权／回滚及同receipt恢复通过；生产仅一次写入和刷新唯一回执，无生产故障注入 |
| A06 证据与独立审查 | 通过（本次归档范围） | 候选、精确PR／main、镜像、部署、真实业务及独立审查齐全；当前提交归档台账 |

## 验证检查点

初轮必要真实PG18.6服务角色回归19／19通过，零失败／跳过／取消：获锁后NOWAIT锁证明、
权限／身份／空间变化拒绝、来源／过期拒绝、immutable proposal不续期、并发授权与单一回执、
真实原生里程碑写入、丢响应恢复、写入边界撤权／来源变化、单项及批次回滚。
Node22类型、变更diff及两完整服务／测试文件Gitleaks通过。随后增补4／4真正HTTP＋PG失败阶段接线测试，分别证实grant失败无新增授权、
batch失败可已有授权、execute失败返回200 partial，以及已落库回执后的response503；
最后一种用原step及receipt所属grant恢复同一回执，实际业务仍只有一条。两组共23项、零失败／跳过／取消，
不是全仓数据库回归计数；最终PR及main另有643项真实数据库全门通过。

固定脱敏诊断7项、真实动态HTTP处理器14项及相关客户端22项共43／43通过；
11项动态路由／数据库角色lane守卫、文档编号、DS精确锁定及错误信封守卫通过，
Node22生产构建88页通过。独立实际客户端接线6项通过：503／200 partial仅输出固定投影、
成功无告警、畸形header降级、预先取消零POST、网络异常不自动重试。
动态路由测试必须通过scripts/ci/http-handler-tests.mjs显式import，CLI方括号glob不能替代。
既有DS精确17.1.0／14.1.0／6.0.0、依赖、DDL、平台和Atlas均无改动。
所有远端必需门、实际Sonar／CodeQL和精确main已核实，历史ERROR基线不得描述为全绿。
生产已按新独立build／deploy流程选择已验证run和digest，owner本人审批完成，未代批。

## PR878 首轮远端结果与最小清理

首轮head b272ce19、base b0145f63，CI48264133872及CodeQL48264133879、密钥检查全部通过。
六项必需门保持不变；真实PG管理员528＋服务角色115＝643／643，零失败／跳过。
普通测试4967项中4329通过、638因无数据库条件跳过，另有14项真实动态HTTP、106项发布回归、
11项lane／HTTP守卫、19项supply与29项Python检查通过，生产构建88页通过。

实际Sonar analysis e492e7cd-3418-4ff6-b3d2-2f6d9de2a424匹配head，质量门OK；新增覆盖率91.6667%、
重复率0，BUG／漏洞／热点0，仅1项非阻断MINOR S7744：diagnostic中object spread前多余空对象兜底。
选择移除这一冗余写法；原生object spread本来忽略null，既有缺失／非法header反例验证行为一致。
这是首轮通过后的规范清理，不描述为质量门失败。新head须重新跑完整远端门，首轮结果不替代新head。
精确CodeQL analysis2352844903绑定merge d9e02799（父提交为精确base＋head），结果0；
主干历史9项medium继续保留，不把PR结果倒推为main清零。

## 累计与剩余

AI-00审计及AI-01至04共54项实施能力已完成并上线。AI-05父批仍未完成；
A六项当前范围通过；B成果续接五项、C真实取消恢复五项、D异常计量五项尚未执行。
E01台账及本批E02工程门、E03首次独立晋升、E04影响范围回归已有通过证据；
这些门后续修正仍需持续执行，E05父批结案等待B至D，不把A通过等同AI-05全部完成。
AI-06六项beta／真实多成员／空间／租户验收按用户决定继续递延。

本轮没有追加平台诊断、收费模型探针、DS升级、依赖升级或DDL，不复用旧一次性诊断授权。
证据位于/private/tmp/yucer-ai05-A-20261209/，包括原预检／单次提交观测／独立复核、
execution-503-readonly、local-safety-review、v173-production-independent-review、
v173-original-project-save-and-readback.json及其独立审查；私有运行工件不进入公开仓库。
