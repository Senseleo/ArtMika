# 绘迷咖 ArtMika 4.1

Windows x64 画师作品浏览、参考检索与本地收藏工具。

[下载 Windows 版](https://github.com/Senseleo/ArtMika/releases/tag/v4.1.0) · [使用说明](使用说明.txt)

完整解压后运行 `ArtMika.exe`，保留随附的 DLL 和 Vision 文件夹。需要 .NET Framework 4.8 和 Edge WebView2 Runtime。程序未签名。

- 刷图模式搜索 8 个平台。AI 模糊默认开启，关闭前需要确认。
- 个性化模式轮换推荐不同平台的作品，使用 ← 不感兴趣、空格略过、→ 喜欢，浏览时自动补图。
- 收藏模式支持批量拖入图片和文件夹，按内容去重，在本机检索文件和标签。
- 内置平台登录窗口支持自动识别和单站复查。
- 离线 CLIP 画面匹配支持多张参考图，识别结果仅供参考。
- 推荐日历按收录日期回看作品，支持四种主题和自定义轮换背景。

## 从源码构建

在 Windows x64 上安装 PowerShell 7，下载本仓库 v4.1.0 的 `ArtMika-Desktop-4.1.zip`，原样放在仓库根目录。在根目录运行以下命令。

```powershell
pwsh -NoProfile -File ./build.ps1
```

脚本校验官方包的 SHA-256，仅提取运行库、模型、词表和第三方声明，使用本机 .NET Framework 编译器从 C# 源码和 ui 资源构建新的 `dist/ArtMika/ArtMika.exe`。也可用 `-Archive` 指定压缩包路径。

## 工程结构

- App.cs 和 Vision.cs 负责窗口、WebView2 通信与本机特征提取。
- Sites.cs、Session.cs 和 Transport.cs 管理站点读取和会话。
- Catalog.cs 和 Vault.cs 管理图库、收藏和原图文件。
- ui 包含页面、样式、站点解析、搜索、推荐和内置示例资源。
