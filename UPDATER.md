# 绘迷咖 V4.2.8 自动更新

## 用户侧
- 正式便携版必须保留同目录的 ArtMika.exe 和 ArtMikaUpdater.exe。
- 默认开启自动检查；设置菜单可关闭、检查和查看下载/校验状态。启动最多检查一次，跨启动至少间隔 6 小时，GitHub 403/429 至少退避 12 小时。使用 ETag 降低无变化的检查开销。
- 下载在后台完成，不停止当前浏览；只有显示已校验并且用户正常关闭软件，才尝试替换；下一次启动生效。
- 只替换 ArtMika.exe，不读取或写入登录、收藏、标签、用户 WebView2 配置。保留同磁盘的旧 executable 及失败原因在安装目录 .ArtMika-update 下。有权限、文件占用、签名哈希或格式问题时拒绝替换。首次从 4.2.5 安装 4.2.8 需人工更新。4.3.0 已从公开更新渠道撤下；已安装 4.3.0/4.2.9 必须先正常退出再手工改用 4.2.8 完整包，自动更新机制不降级。
- 安装位置必须为正常可写目录，不支持重解析点/符号链接路径。关闭更新只写安装目录的 auto-update.off；不会修改用户的应用资料。

## 发布侧（4.2.8 正式稳定版）
自动更新查询的是固定的官方 GitHub Release:
https://api.github.com/repos/Senseleo/ArtMika/releases/latest
仅接收非草稿、非预发布、严格增长的 vX.Y.Z 正式版。目前使用 GitHub Release Assets API 的 asset.digest，格式为 sha256:<64位小写十六进制>。缺失或校验不一致必须手动更新。不要使用可直接执行的网络脚本、第三方 URL，或将凭证放入更新器。

首次手工安装包必须包含 ArtMika.exe、ArtMikaUpdater.exe 和原正常运行所需依赖。后续支持自动更新的发布：
- 仅在 runtime、DLL、本地模型、配置与 helper 没有变化且与旧版本兼容时提供名为 ArtMika-Update-X.Y.Z.zip 的升级资产。
- ZIP 根目录只允许 ArtMika.exe 和可选 使用说明.txt（允许 byte-identical helper，但建议以后不要放入）。
- ZIP 和解压内容大小有明确上限；拒绝未知、重复、链接、路径穿越条目，拒绝目标 exe AssemblyVersion 不匹配。
- 如果存在依赖/更新助手变化，**不要提供该命名的升级 ZIP**；发布完整安装包，提示用户手工升级。
- 发布后检查 GitHub 返回的 asset.digest 与本地 Get-FileHash -Algorithm SHA256 一致；正式资产缺 digest 不支持自动更新。
- 正式升级不做自动提权，不自动重启或强制退出，不改用户数据。遇到许可不足/被占用/异常不会执行更新。

## 独立测试
PowerShell 执行 tests/updater/run.ps1。只使用 TEMP 隔离 fixture，生成两个合成程序 4.2.6 / 4.2.7 并用虚构 JSON 和 ZIP 测试解析、拒绝、下载校验、真实 File.Replace、模拟提交后失败回滚、helper 等待父进程退出和回读。不会打开用户真实 ArtMika、不会访问 GitHub、不会更新正式版。测试当前 34/34 通过。
独立测试不是正式 GitHub Release 端到端验证；必须在 4.2.6 真实发布并有更高版稳定升级资产后才能验明在线更新流程。
