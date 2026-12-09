# 185 AI05-B 业务成果续接与异常恢复

日期：2026-12-09，America/Los_Angeles。用户已批准按[183批次计划](183-xiaoyu-acceptance-followup-batches.md)执行。
状态：进行中，未通过本批退出标准；AI05-A六项已完成，不重复其业务写入。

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

## 剩余与证据

本批仍须完成可用页面恢复、有用业务成果续跑、具体选择继承、来源变化恢复及影响范围真实走查，
最后独立审查并回填181／183／索引／记忆。AI05-C、D和E05继续待执行，AI-06六项继续递延，54项能力数不变。

本地证据/private/tmp/yucer-ai05-B-20261209/：production-preflight.json、
project-receipt-continuation-first-observation.json、project-receipt-child-preflight.json、
local-validation/summary.json及independent-plan/。私有验收工件不进入公开仓库。
