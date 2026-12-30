# 轻墨 QingMo

轻墨是一款 Windows 单文件 Markdown 编辑器。打开文档即可编辑，左侧大纲用于定位章节。写好后，可以直接导出为 **PDF、Word 或离线 HTML**。

**[下载最新版 QingMo.exe](https://github.com/hxbycode/QingMo/releases/latest/download/QingMo.exe)** · [版本说明](https://github.com/hxbycode/QingMo/releases/latest) · [更新日志](CHANGELOG.md) · [测试报告](轻墨测试报告.md)

![轻墨打开示例文档，文件菜单中可选择导出为 PDF、Word 或 HTML](docs/export-menu.png)

## 开始使用

1. 下载 `QingMo.exe`，放在固定目录后双击运行。使用源码仓库时也可直接运行 `dist\QingMo.exe`。
2. 按 `Ctrl+O` 打开文档，或直接输入内容。按 `Ctrl+/` 可切换到阅读模式。
3. 按 `Ctrl+S` 保存 Markdown 原文，或从 **文件** 菜单导出其他格式。

适用于装有 .NET Framework 4.8 和 Microsoft Edge WebView2 运行时的 64 位 Windows。程序在 `%LOCALAPPDATA%\QingMo` 存放加载器和 WebView2 缓存。升级时，退出轻墨后用新版 EXE 替换原文件即可。

想试试图片、表格、代码块和链接，可以打开仓库里的 [Markdown 格式示例](dist/Markdown%20格式示例.md)。将示例复制到别处时，请把同目录的 `示例图片` 文件夹一起带上。文档中的日出插画使用相对路径，气温图直接嵌在正文里。

## 打开 Markdown 文档

先把 EXE 放在固定位置，再选择 **文件 → 设为 .md 默认应用**。在 Windows 默认应用设置中选中 `.md`，将其关联到轻墨。如果列表中没有轻墨，右键一个 `.md` 文件，选择“打开方式 → 选择其他应用”，浏览到 `QingMo.exe` 并选择始终使用。移动 EXE 后需重新关联。

## 编辑

- 支持六级标题、粗体、斜体、删除线、行内代码、代码块、引用、列表、任务清单、表格、图片和链接。点击任务框即可切换完成状态。
- 启动、新建或打开文档后，光标会自动进入编辑区。右上角高亮当前模式，手动选择“阅读”后才进入只读视图。
- 点击表格或图片可以编辑 Markdown 源文。左侧大纲支持折叠和跳转。
- 编辑模式下按住 `Ctrl` 单击链接，阅读模式下直接单击。支持文内标题、网页链接、当前目录或子目录内的 Markdown 和 TXT 文件，跨文档链接可指定标题位置。
- `Ctrl+O` 打开，`Ctrl+N` 新建，`Ctrl+S` 保存，`Ctrl+Shift+S` 另存为。
- `Ctrl+/` 切换阅读和编辑，`Ctrl+F` 查找，`Ctrl+Shift+L` 显示或隐藏大纲。
- `Ctrl+1` 至 `Ctrl+6` 设置标题，`Ctrl+0` 恢复正文。选中文字后可用 `Ctrl+B` 加粗，`Ctrl+I` 倾斜，`Ctrl+K` 添加链接。
- 图片支持文档目录及其子目录下的相对路径，也支持内嵌位图。外部图片不会自动下载。原始 HTML 按文本显示。
- 代码块保留缩进并使用等宽字体，暂不按语言着色。公式、脚注等扩展语法保留原文，Mermaid 以代码块显示。

## 导出文档

在编辑或阅读模式下，打开 **文件** 菜单，选择导出格式和保存位置。导出使用当前内容，包括尚未保存的修改。导出不会改写原文，也不会清除“未保存”标记。

| 菜单 | 生成文件 |
| --- | --- |
| 导出为 PDF | A4 分页文档，文字可选中，适合打印和分享 |
| 导出为 Word | 可编辑的 `.docx`，保留标题层级、列表、表格、图片和链接。导出时无需安装 Office |
| 导出为 HTML | 自带样式和图片的单个网页，可离线打开 |

网页链接和文内跳转会保留。跨文档的本地链接只保留文字。导出不会下载外部图片，缺失图片显示替代文字。HTML 和 Word 中的图片转为静态 PNG，最长边限制为 2560 像素。当前支持从 Markdown 导出，暂不支持将 PDF、Word 或 HTML 导入为 Markdown。

## 构建与测试

在 Windows x64 上使用 Node.js 24 和 PowerShell 7，运行 `npm run build` 生成 EXE，然后运行 `npm test`。首次构建会下载依赖。测试在 `build` 下生成示例、截图和临时 WebView2 配置，文件关联测试使用内存记录，不修改注册表。第三方许可已嵌入程序，构建时同时生成 `build/licenses.txt`。

`npm test` 使用无窗口模式，从 EXE 中提取网页资源并用独立的 Edge 验证，文件及链接的宿主调用由测试脚本模拟。结果写入 `build\前端格式复测.md`。

`npm run test:desktop` 启动真实的 EXE，结果写入 `build\Markdown 格式实测.md`。桌面测试会切换焦点并操作打开文件对话框，适合在空闲的独立桌面上运行。设定环境变量 `QINGMO_CHECK_LINK=1` 时，还会通过系统默认浏览器访问一次测试脚本建立的本地回环地址。其他外部链接仅验证传递给宿主的目标地址。

运行 `npm run test:export` 在独立配置下启动 EXE，使用保存对话框将示例和未保存修改导出到 `build/export-*`，检查导出文件和编辑状态。

完成测试后，运行 `node tests/bench.mjs` 记录编辑过程的性能数据，运行 `./tests/idle.ps1` 测试独立启动和空闲占用。内存统计覆盖轻墨及其 WebView2 子进程。总工作集会重复计入进程之间共享的内存页，比较时以专用工作集为主。
