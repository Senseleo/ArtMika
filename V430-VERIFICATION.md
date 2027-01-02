# 4.3.0 免登录模式设计与验证

## 网络边界
- 自动采集只允许固定公开 API 路径与限定的图片 CDN/缩略图路径，不接受账户凭据、不发送 Cookie、不允许自动跳转到第三方站点。每个来源单并发，Booru/Openverse 元数据间隔 10 秒、图片间隔 1.5 秒；403/401/429 暂停相同来源，遵循服务端 Retry-After（最低10分钟）。适配器对相同查询缓存6小时（进程内）；关闭程序、网络异常或服务调整仍可能影响可用性。
- Bluesky：公共 AppView 画师 feed、搜索（若拒绝，不使用其他境外代理或备用地址）、头像/媒体接口受白名单约束。作者原帖链接来自公开 DID/记录 ID，尊重不允许未登录查看的标签。
- Safebooru：明确个人参考的可选图源；不默认开启，不可广告或付费墙。使用 API 返回的 sample/preview 和已校验 HTTPS URL 格式的原始来源。转载库 uploader/creator_id 不当作真实作者；未验证的作者明确标注。
- Openverse：开放许可参考，严格限定官方缩略图 API，不自动访问原站原图。保存 creator、creator_url、foreign_landing_url、license、license_url、attribution。资料来源和许可由上游提供，必须核实。并非 Openverse 的官方产品、无背书。
- 仅 Pixiv、小红书、米画师可主动打开原站可见登录/浏览窗口；原软件持久会话不删除，但禁用自动账号检查、脚本采集、共享账户后台刷图。禁止 X/Pinterest/花瓣/ArtStation 登录桥接；其旧收藏内容及安全链接仍可本地显示。

官方资料：
https://github.com/bluesky-social/bsky-docs/blob/main/docs/advanced-guides/api-directory.mdx
https://safebooru.org/index.php?page=help&topic=dapi
https://www.safebooru.org/index.php?page=tos
https://docs.openverse.org/meta/media_properties/frontend.html
https://docs.openverse.org/terms_of_service
https://help.x.com/en/rules-and-policies/x-automation
https://policy.pinterest.com/en/terms-of-service

## 验证
- 使用官方4.2.5依赖包（原SHA256校验），PowerShell 7构建4.3.0原生程序。
- 新原生安全策略17/17；匿名适配器20个断言；已有JS回归、真实 WebView2 合成回话、更新器34/34通过。
- 独立 Temp profile：原生 WebView2 桥接拒绝8个越权旧登录/采集/CDN请求；3个允许的手动登录入口用 mock 检查，不打开真实帐号；旧X收藏使用本地合成图片写入、重启恢复，来源指向测试URL，未接触实际用户数据。
- 额外显式 QA：设置 ARTMIKA_ANON_LIVE_QA=1 后运行候选 --self-test，少量匿名真实 API 请求经原生 C#、WebView2 UI 解码：Safebooru 返回2个合格来源样本，首图850×1133；Openverse 8个合格来源样本，首图600×412；Bluesky 9个画师图源，首图696×1000。三个均有来源字段。未访问原始X/Pinterest站点、未使用真实账号，遥测非持续可用性承诺。该测试不会自动运行。
- 不读取旧实际账号会话、不覆盖安装、不发布 Release 或 tag。截图/可持续刷新质量及真人身份仍需使用时人工检查；匿名接口可能限流、失败或更改规则。
