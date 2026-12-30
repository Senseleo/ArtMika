# 绘迷咖 ArtMika 4.2

Windows x64 画师作品浏览、参考检索与本地收藏工具。

[下载 Windows 版](https://github.com/Senseleo/ArtMika/releases/tag/v4.2.0) · [使用说明](使用说明.txt)

## Windows 版

- [完整包](https://github.com/Senseleo/ArtMika/releases/download/v4.2.0/ArtMika-Desktop-4.2.zip) 适合首次使用或从早期版本升级。
- [4.1 升级包](https://github.com/Senseleo/ArtMika/releases/download/v4.2.0/ArtMika-Update-4.2.zip) 需要已有完整 4.1。先退出程序，将包内两个文件覆盖到原程序目录。

使用完整包时，解压后运行 `ArtMika.exe`，保留随附的 DLL 和 Vision 文件夹。需要 .NET Framework 4.8 和 Edge WebView2 Runtime。程序未签名。

## 4.2 更新

- 顶部菜单支持悬停展开和方向键切换。单击画作使用快捷操作，按 I 展开详情。
- 刷新优先读取合适的预览图，打开大图、保存或收藏时按需获取高清文件。大图使用有容量上限的临时缓存。
- 画风、画师署名、创作过程和非 AI 声明不再是入选条件。保留 AI 风险、转载、日常随拍、低完成度及手动屏蔽筛选。筛选结果不能证明创作方式。
- 作品出处、角色、发布平台和识别线索分开显示。内置 68 组作品与角色名称词条，自动识别可能有误。
- 默认暂停访问遇到登录拦截、验证或限流的平台 10 分钟，可在「平台登录」中复查或关闭自动跳过。

## 功能

- 刷图模式搜索 8 个平台。AI 模糊默认开启，关闭前需要确认。
- 个性化模式轮换推荐不同平台的作品，使用 ← 不感兴趣、空格略过、→ 喜欢，浏览时自动补图。
- 收藏模式支持批量拖入图片和文件夹，按内容去重，在本机检索文件和标签。
- 内置平台登录窗口支持自动识别和单站复查。
- 离线 CLIP 画面匹配支持多张参考图，识别结果仅供参考。
- 推荐日历按收录日期回看作品，支持四种主题和自定义轮换背景。

## 从源码构建

在 Windows x64 上安装 PowerShell 7，下载本仓库 v4.2.0 的 `ArtMika-Desktop-4.2.zip`，原样放在仓库根目录。在根目录运行以下命令。

```powershell
pwsh -NoProfile -File ./build.ps1
```

脚本校验官方包的 SHA-256，仅提取运行库、模型、词表和第三方声明，使用本机 .NET Framework 编译器从 C# 源码和 ui 资源构建新的 `dist/ArtMika/ArtMika.exe`。也可用 `-Archive` 指定压缩包路径。

## 工程结构

- App.cs 和 Vision.cs 负责窗口、WebView2 通信与本机特征提取。
- Sites.cs、Session.cs 和 Transport.cs 管理站点读取和会话。
- Catalog.cs 和 Vault.cs 管理图库、收藏和原图文件。
- ui 包含页面、样式、站点解析、搜索、推荐和内置示例资源。
