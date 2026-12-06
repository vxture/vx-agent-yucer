# 175 商机图标统一与 DS 17.1 精确锁定

2026-12-02（America/Los_Angeles）。本轮用户明确批准为握手图标补齐并升级DS；此前版本锁定限制继续有效，
本次授权只覆盖该图标的兼容小版本。Yucer应用上线未在此轮授权。
2026-12-06用户已授权继续推进，应用发布候选由[181 AI-05](181-xiaoyu-ai05-joint-acceptance-release.md)承接；版本锁定继续有效。

## 上游与版本

上游仓库vxture/vxture-design新增Phosphor HandshakeIcon到Business & billing字典及运行时registry，
复用现有Phosphor依赖，新增渲染回归核对实际glyph、16px尺寸与aria-hidden，避免只有类型而运行时占位。
已发布UI14.1.0、DS17.1.0，Tokens6.0.0保持。PR164精确head为682747274fb8fa9a18123253e1e4261aacb01248，
CI46899614267、实际Sonar PR门OK；新增BUG／漏洞／热点／异味均0，重复率0%，未取得coverage值。
Squash提交1dcf99685e467cbee788cbab00e99dbea762d059与已审head同树，main CI46901103460成功。
同一SHA的dry run46902542091及正式发布46902971521均成功，分别发布UI与DS，Tokens已存在并跳过。
上游组件61文件、1141项通过。首次本机Node26的System套件因localStorage setup冲突失败；
Codex bundled Node24.22.3复验449/449成功，UI692项亦通过，原失败日志保留，没有修改测试或源码规避。

## Yucer统一范围

`lib/business-icons.ts`集中定义OPPORTUNITY_ICON；19个消费者文件24处对象标识统一引用。
覆盖商机导航／配置、左档案、客户列表摘要／明细／新建操作、三个诊断引用、named关联商机、
拜访目标／反馈范围／背景及行动关联、漏斗商机节点、首页商机存量入口、复盘商机卡、大屏及开发预览。
需求、竞争、阶段、规划目标趋势、方案行项编辑和打开动作等功能图标保留原语义。

客户与商机左档案标题已经共用两行名称／编号组件；不因图标统一修改数据或写服务。

## 验证及交付

### 官方包及锁定

Yucer现有只读probe46903356099取得官方发布包和registry解析记录。空Tokens输入在该工作流中回退到默认^2.0.0，
其结果附带旧Tokens2.2.3及tslib去重，因此未整拷probe锁文件或manifest。只使用经sha512核验的DS／UI官方包及
其真实manifest／dist记录，填充本地pnpm缓存后，通过pnpm offline add --save-exact生成本地最小锁文件。
冻结离线安装通过，依赖差异仅DS17.0→17.1、UI14.0→14.1；没有Tokens2或tslib变化。

| 包 | 精确版本 | 官方tarball完整性 |
| --- | --- | --- |
| @vxture/design-system | 17.1.0 | sha512-IDjuQmGHLmXo6onPRUu8AnpnkZSKmDDi4ZWjemYbBFEp1J2NErra8ZvQQATy0wzoodUg0Og+9BzKk3m+zULugQ== |
| @vxture/design-ui | 14.1.0 | sha512-ccJr6GB2SFgFhdTpbfblDhR/wJgfxDg61tYIvaANBuNb619fU0/deH2ygAdOnWNNu+zmRn7U6U3q5w7wYX3vQQ== |

System66个安装文件、UI27个安装文件逐文件sha256与官方tgz一致。System精确依赖UI14.1.0及Tokens6.0.0；
应用直接UI与伞包同一peer上下文，Tokens6.0.0唯一。CLAUDE当前批准版本同步，既有Dependabot排除及未来明确指令规则继续有效。

### 验证

本地类型、最终生产构建（88个受审页面）、页面规范（88页／77槽／1238源码／1416控件声明、0错误）、
冻结安装、精确锁定守卫和7项异常fixture、6项既有排版／文案测试、差异检查通过。
安装后的真实SSR图形与Phosphor Handshake regular一致，16px尺寸核对通过。未重跑Yucer全量常规／真库套件或远端CI。

实际本地合成ENT浏览器：客户与商机两行左档案标题均39.890625px，名称14px／22.1px行高、编号12px／17.8px行高；
名称及编号不换行。商机左档案24px握手与功能域导航16px握手的SVG path一致，页面实际图形可见。
菜单关闭，客户与商机预览保留。此次没有重复全平台窄屏或所有消费者的视觉验收；既有独立盘点确认19文件24处均引用统一常量。
重启开发服务后旧内存生成ID不可用，使用稳定opp_demo_1样例完成验收，未对真实业务数据保存或手动发模型请求。

[飞书版本登记](https://vxturestudio.feishu.cn/wiki/Pd7Bwhp38iTFPbkxw5icB4Eqnpf#T2GUdQq7ioYrJDxiIvjcVT5knDf)
已追加2026-12-02批准升级记录，Saved to cloud及重新载入后正文核验通过；明确区分DS包已发布与Yucer本地未部署。
证据目录：`/private/tmp/yucer-handshake-ds171/`。Yucer应用改动未提交／合并／发布，未创建应用tag或执行DDL。

原DS17.0/UI14.0版本记录见170，客户／商机及最后一域布局仍分别由169／171／174跟踪。
