# 188 - 小聿客户登记与保存恢复

## 当前阶段

2026-12-16（America/Los_Angeles），Yucer v0.1.185已由stonesmoker本人批准上线。
仓库仅 `vxture/vx-agent-yucer`；源码PR909正常合并，发布提交
`32c2da4fe02ef9d8adedc20948548ff2b34e3ac0`。独立构建49747449996／1和
部署49752661415／1成功，实际主机与公网两次health均确认生产身份。
当前CR01–04完成，CR05等待原账号恢复登录后的只读界面走查及本收尾文档PR／精确main检查。
不自动重提原客户草稿：输入名称与检索到的公司全称不同，需用户确认主体和精确字段。
本批无Atlas／Platform修改，无DDL、业务配置或DS升级；不重开已完成AI05计量批次。
CI发现既有semver7.8.5的GHSA-rfgr-cjwv-66j6，追加最小7.8.6修复，仅package.json及lockfile。

## 问题与结果

给出公司名称后，应完成“主体核实／查重→检索基础资料→只补必填缺口→一次复核→保存与回执”。
原任务的持久保存状态为failed／segment_unknown，回执0；客户创建适配器遗漏strategy store，
导致原生服务无法校验已选细分市场。已补齐与原生创建页面相同的上下文，保留权限、事务及来源检查。
未知非必填资料允许留空，默认普通级／当前创建人沿用原生规则。

保存失败不再继续显示普通“请确认”状态或无提示关闭窗口，改为“保存未完成”、具体业务原因及
复核重试。仅客户新建、已确认segment_unknown前置拒绝、无已保存回执且用户重新明确确认时可重试；
未知结果、部分成功、其他模块与其他错误仍只读核对。成功后关闭复核窗口，显示真实已保存回执。

前端任务上下文只显示“焦点”，标题与选择器居中对齐；后台目标、页面、对象及继承状态仍保留。
表单选项由同身份／任务／版本Provider共享，工作板／对话／复核三消费者从3次重复读取变成1次；
30秒等待后明确显示失败和重试，不跨成员／空间缓存。已通过授权词表解析的名称不再重复读取清单。
客户登记提示遵循真实必填项与已核实信息，名称歧义先确认，不把相似公司静默当成目标主体。
同批包含客户列表空关注事项时隐藏孤立说明icon。

## 任务与退出条件

| 任务 | 范围 | 状态 |
| --- | --- | --- |
| CR01 | 根因、原生保存、空可选项及幂等 | 完成；真实PG通过 |
| CR02 | 清晰失败／成功状态、明确重试、焦点与读取合并 | 完成；本机实际UI通过 |
| CR03 | 代码复核、原PR／精确main门和实际Sonar | 完成；PR实际Sonar通过，main原15项存量不变 |
| CR04 | 正式镜像核验、隔离启动、owner审批上线 | 完成；v0.1.185与生产身份通过 |
| CR05 | 生产版本与原任务只读走查、最终台账 | 版本通过；等待原账号登录及文档收尾，不自动重提 |

## 已有验证与边界

Node22定向回归171项＋实际PostgreSQL18.7服务角色39项通过，失败0、跳过0。
新增PG覆盖有效市场客户创建、空可选值、默认归属／级别、同一步同回执和跨空间／失效市场拒绝。
实际UI与客户端配合合成身份／HTTP的浏览器验证通过：首次读取1次、切换身份累计2次、版本变化累计3次，
失败窗口保留及错误可见、明确重试后成功关闭、旧身份内容排除；焦点中心差0.0078125px。
Next生产构建、独立tsc、88页库存、设计锁定和错误信封通过；本机软链依赖的standalone tracing警告保留，
未将本机构建视为部署镜像。首次夹具外键清理顺序错误和只读属性赋值类型错误已修，原日志保留。
临时数据库／网络／UI服务已清理。当前新增生产模型0、业务写0。

本机结果不能替代真实模型研究速度或公司身份准确率验收。本批直接降低重复读取并修复已观察保存故障；
既有B整轮恢复性能、真实多成员／空间／租户与beta验收按用户决定延期，不能据本批局部优化改记全部通过。
AI00、AI01–04共54项能力以及AI05-A／B／C／D／E既有约定范围已结案，AI06本机522项另行完成。

私有证据：`/Users/stonesmoker/.codex/xiaoyu-registration-20261215/`，入口`FIX-REPORT.md`、
`FIX-RESULT.json`、`unit-results.json`、`realpg-results.json`、`browser-results.json`、`build.log`。
最终源码及部署证据见下；原本机结果保持历史原件，未以新状态覆盖。

## PR909 首轮门与必要补正

初始head84ade61a已通过build／静态／gitleaks，原门发现两项阻断：audit报告semver7.8.5的
Medium GHSA-rfgr-cjwv-66j6，修复为7.8.6；普通回归中原有复合研究流程因通用提示词增长触发
task_budget_exhausted。客户登记说明移至account business_form_contract的按需configuration，
不再增加所有任务每轮系统输入；原40k预算与断言不变，受影响15项本地重跑通过。
原失败日志保留为audit-first.log／unit-ci-first.log；最终精确head已另行完整检查，结果见下。


## PR909最终检查与生产发布

源码复核由当前开发代理完成，证据 `source-review-final.json`；不记为独立子代理审查。
PR909精确head `60c6e68fd72f7a398ad3b4d6c28fb71dcd4ed595` 六项必需检查、
CodeQL及实际Sonar通过，新增覆盖85.7%、新增bug／漏洞0、重复0%。原普通CI5127项中
4478通过、649项数据库条件跳过；独立db-contract以真实PG执行531管理＋123服务角色＝654项，
跳过0。精确main `32c2da4f` 六门与654项真实PG通过，树与审查head一致。
main实际Sonar仍ERROR；与基线相同15个BUG／VULNERABILITY问题键，新增0、清除0，不称全绿。

独立build [49747449996](https://github.com/vxture/vx-agent-yucer/actions/runs/49747449996)／1
绑定v0.1.185及完整发布SHA，核实构建回执ZIP校验、GHCR版本／SHA标签、原始manifest和config。
正式manifest `sha256:9b831167a7e99967282c3d78f9769a9c34c5543a3dffabcfda610c73ef341994`，
config `sha256:66b34ad7d0fb2363c67eea56c2f899b9110fc2a3c35d18024296d48f82b0cefb`。
配置的Trivy SARIF实际分析2412899421报告0项；精确正式镜像在本机Docker internal网络、
无凭据／挂载／host端口、非root及scheduler关闭条件下启动，两个health通过，临时资源清理完成。

本人批准的deploy [49752661415](https://github.com/vxture/vx-agent-yucer/actions/runs/49752661415)／1
于2026-12-16T08:38:21Z成功，代理审批0。部署日志确认拉取上述完整digest，两个主机health200；
公网两次200均为v0.1.185／32c2da4f／production／buildTime2026-12-16T07:50:50Z。
证据 `release/deployment-result-verification.json`、`release/deploy-owner-approval.json`、
`release/deploy-complete.json`、`release/deploy.log`及`release/production-health.json`。

## 生产原任务走查及结案边界

部署后打开原任务，页面显示“等待恢复登录”。正常Accounts页面已交给用户恢复原账号；
登录恢复前不宣称焦点、失败提示、复核表单或客户清单的生产界面验证通过。
生产新增模型请求0、业务保存0，未清除或改写原失败执行，也未把“西安庆安制冷设备股份有限公司”
静默替代最初输入“庆安制冷科技有限公司”。主体确认与真实保存是尚未执行的业务动作，
本机真实PG成功和UI合成HTTP成功不能替代该次生产保存回执。
本批文档合并不再次构建或发布应用。
