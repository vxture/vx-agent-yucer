# 182 构建与部署独立工作流

## 当前调整：Deploy 使用真实发布 tag ref

2026-12-10，owner 明确版本号应出现在 Actions 列表的 ref 标签列，而非只写进标题。
后续 deploy 从与成功 Build 相同的发布 tag 显式 dispatch；其真实 ref／完整 SHA 在
prepare 输出前及审批后记录／SSH 前，必须与已验证构建清单精确一致。工作流及控制器
checkout 固定到该 tag 对应、已在 main 历史中的提交。原 Build run／attempt、tag 不动、
artifact checksum、环境、镜像 digest、本人生产审批、无重建及拒绝降级检查均保留。
平台独立发布规范不限制 dispatch ref；本次只调整 Yucer 的既有实现，不修改平台规范。

v0.1.180 已按原 main 入口发布并完成实际核验：build48517990962／1、deploy48523062716／1，
owner stonesmoker 本人审批；主机两次健康检查及公网身份均为 v180／333610a6。
该历史运行的 main 标签不改变；旧版本重试重跑原 deploy run。新入口随包含本改动的
后续自然发布生效，不为 ref 显示单独构建或部署应用。下文的 main-only 描述为原实现记录。

## 后续验证：v173首次独立生产晋升通过

2026-12-09，AI05-A修正PR878已合并，v173／5a4fa56d的build48273081340 attempt1构建成功。
独立deploy48276158785明确选择该成功build，审批前后同一真实artifact、tag／fullSHA／双仓digest
及运行身份校验通过；owner本人批准后主机按digest启动、无重建，两次部署health及公网身份一致。
本机最终隔离启动亦通过；原pull超时及探针失败保留，临时探针诊断改善后实际两health200不覆盖旧记录。
v172本身仍仅构建，此首次晋升使用的是包含必要修正的v173，详见[184](184-ai05a-project-save-reliability.md)。
此处只关闭正常成功晋升链路，不声称已进行真实生产回滚／降级故障演练，AI05-E父批结案仍等待B至D。

## 当前结果：拆分已合并，首次独立构建验收完成

平台PR786合并为ede4a0c7，Yucer PR877合并为b0145f63，两仓PR及独立main检查完成。
首轮Sonar新增的2个PATH安全问题和5个规范问题已在最终head9ef212e9修复，实际PR质量门OK；
主干存量门仍ERROR，完整基线新增0、旧全局写权限漏洞修复1项，不描述为全平台问题清零。

v0.1.172／build48249409428 attempt1已成功，完整提交b0145f637461234d828df832675ccc7cf2408f05。
真实artifact16258228513／ZIP553字节校验通过，SHA256为
`828dfddfa9465de3f8d6b2feb2d0f46f98b2bb75979cc2882a437b651cd4e5d9`；
manifest为`sha256:40aa47d7962cbe728e5dea59a472039f19f7e175f7eae083a49439b561497087`，
config为`sha256:a0e6c016f9e5ccc31c0abe1a9d9154eea4024eae65c655849e68475eba56bb2b`。
双仓镜像身份及独立GHCR原始字节核验通过，实际Trivy配置扫描的HIGH／CRITICAL结果0。

Node22发布回归106／106，真实数据库管理员528＋服务角色107均通过、零失败或跳过。
Docker Desktop29可用，实际v172镜像已启动，两次health200身份一致，测试资源清理完成。
原本地Descriptor注解假设已改用标准OCI原始哈希链核实；额外sysfs目录数量网络断言仍使原smoke
总结果为FAIL，保留分项启动／健康成功与未采集namespace接口／路由的界限，不修改原失败记录。

本批未dispatch deploy，新提交无production deployment，线上仍v0.1.171／671a964c。
新deploy首次真实晋升列入[183的AI05-E](183-xiaoyu-acceptance-followup-batches.md)，
届时选择最新已验证候选，按对应执行授权和owner本人生产审批进行；本轮规划不启动部署。

执行证据位于`/private/tmp/yucer-ai05-20261206/`：`build-deploy-split-completion.md`、
`build-deploy-split-final-production-separation-proof.json`及`v172-image-independent/`。
下文保留提交时的候选、验证和首轮失败记录，过去的“尚待PR／main／首build”已由本节覆盖。

## 本批范围与状态

2026-12-08（America/Los_Angeles），owner 指示本机 Docker Desktop 已安装，
并要求拆分当前合并运行的 GitHub build/deploy。本批为发布工程调整。本地候选完成后，
owner 已批准本次两仓提交、PR、原有 CI、检查通过后合并及首次独立构建验证；
生产部署不在本次执行范围内。下文为提交时的实施和本地验证记录，远端状态以 PR／
Actions 的精确提交及构建回执为准。

权威标准先在平台既有 governance §4、git workflow §4.1、repo-template 及自整顿
runbook 四份文档形成最小修订，再在 Yucer 实现；保留其他仓的既有形态，不自动迁移。
平台四份文档已按本次授权经 PR786 合并，main 为 ede4a0c7；原有五项必需检查与格式检查通过，docs-only 的 Sonar 跳过如实保留。

## 实现

1. `build.yml` 由合法 production/beta release tag 独立触发，也可在该 tag 上重跑；
   要求提交属于 main 历史。只负责 runner 镜像构建、双仓身份核验、按确切 manifest
   digest 扫描及发布记录，不进入 Environment 或连接部署主机。保留不可变 sha-tag
   复用保护，补充 full commit OCI revision，禁止用短前缀掩盖不同提交。
2. 清单绑定同仓 build run/attempt、tag、完整 SHA、环境、双 registry repository、
   manifest/config digest 和 buildTime。artifact ZIP 自身 SHA256 单独校验；只在内存
   解析唯一小型 JSON，不解压执行代码，拒绝缺失、过期、重复、篡改或身份错配。
3. `deploy.yml` 仅从 main 手动 dispatch，输入成功的 `build_run_id`，无环境 override。
   prepare 只有只读权限，先核验 build/清单/tag/main；保留 owner 本人 production
   审批，审批后在 SSH 前重复核验，精确 checkout release SHA。重试部署不再构建。
4. 主机按 `repo@digest` 拉取和启动；缓存、fallback 仍绑定同一 digest，
   `compose up --no-build --pull never` 禁止隐式构建。正常晋升依据实际运行镜像的
   full revision 或 main 历史唯一解析的旧八位身份拒绝降级／分叉；固定可信 Git 绝对路径，避免 PATH 污染。有意降级使用 rollback。
5. 成功的 runtime provenance、容器镜像身份和 health 校验后，才原子更新 VERSION
   及已核验清单。主机临时脚本按产品／环境／run／attempt 加随机名隔离。既有
   env-update/rollback tag 接口兼容；不改变 DB、业务数据、依赖或 DS 版本。
6. deploy/env-update/rollback/db-init 保留同环境互斥组。GitHub concurrency 非 FIFO，
   且仅保留一个 pending；每次明确调度一个 promotion，不宣称所有排队发布都会执行。

## 验证与上线边界

- 本地 Node22 全部 106 项回归通过（0 失败／跳过／取消），含新增恶意 PATH 真正执行反例；初版独立 105 项及修正后针对性复核通过；覆盖生产／beta 身份、构建来源、失败／取消／重跑、tag 移动、
  artifact 完整性、JSON 边界、仓库配置和实际 Git 祖先关系；主机命令回归覆盖
  digest primary/cache/fallback、错误身份及健康失败，旧 tag 兼容另外验证。
- 独立审评另用 Python 生成真实 stored/deflated/streaming ZIP 格式，以及主机
  docker ps/inspect 异常边界；不是实际 GitHub release artifact 验收的替代。
- actionlint 1.7.12（下载哈希核验）解析本批三份 workflow；未安装 ShellCheck，
  未宣称 ShellCheck 已执行。STACK_ROOT、文档编号、差异与 Gitleaks 独立检查。
- 本机 Docker29 离线 scratch build/create 实测确认 `image.Id == container.Image`，
  与 manifest config.digest 不同；当前主机只把两者作同一 engine 内的身份关联。
  合成容器从未启动，任务镜像、容器和精确缓存清理完成，不能替代应用 runtime smoke。
- Docker Desktop daemon 可用；Compose v5.8.1 用隔离空 env/config 对 legacy tag
  和 digest fallback 解析通过，没有读取真实应用配置或连接业务服务。
- 旧 v171 镜像首次匿名拉取成功后身份断言保守失败，后两次拉取网络超时；没有
  启动本地容器，清理完成。不得把本地 Linux runtime smoke 标为通过。
- 尚待当前候选的 PR 六项必需检查、独立 main 检查、首次独立 build 真实 artifact／
  镜像检查及显式 promotion 验收。不能用本地结果代替远端或生产验收。

首轮 PR877／1266588c 六项硬门通过，真实数据库 admin528＋service107 均零失败／跳过，
但实际 Sonar 检出两处命令 PATH 安全问题与五处新增规范问题，不能合并。已固定
`/usr/bin/git`、补 PATH 污染反例，并最小整理环境校验、tag 解引用和 shell default；
递归仍最多解引用五层，异常拒绝策略不变。新提交须重新通过原有全部检查及实际
Sonar，不复用首轮绿灯或撤销首轮阻断证据。

## 累计批次与剩余

AI-00 审计、AI-01 至 AI-04 共 54 项能力已上线；AI-05 继续进行。
本轮只读核实生产 v0.1.171／671a964c 部署成功及公网 health 匹配，不能代表业务验收完成。
原生客户保存及固定五调用计量对账已有通过证据；原项目实际保存／回执、部分续接／
幂等、真实 provider 在途取消／恢复和扩展计量仍待完成。多成员／工作空间／租户及
beta 真实业务验收按 owner 既有决定递延。详见 181。
