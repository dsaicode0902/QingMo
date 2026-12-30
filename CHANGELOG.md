# 轻墨更新日志

## [v1.2.0](https://github.com/hxbycode/QingMo/releases/tag/v1.2.0) · 文档导出

从 **文件** 菜单选择导出格式，再指定保存位置。编辑和阅读模式均可使用。

| 新功能 | 适用场景 |
| --- | --- |
| 导出为 PDF | 按 A4 分页打印，文字可选中，尽量让标题和后续内容、短代码块保持在同一页 |
| 导出为 Word | 生成可编辑的 `.docx`，保留标题层级、列表、表格、图片、代码和链接，无需安装 Office |
| 导出为 HTML | 样式和图片内嵌在单个网页中，可离线查看和分享 |

- 导出包含未保存的修改，原文档、撤销记录和保存状态保持不变。
- 选择保存位置后才加载导出模块。取消保存对话框不会生成文件。
- 发布包仍为单个 `QingMo.exe`，大小 474 KiB，比上一版增加 11 KiB。

[查看代码变更](https://github.com/hxbycode/QingMo/compare/v1.1.0...v1.2.0) · [下载此版本](https://github.com/hxbycode/QingMo/releases/download/v1.2.0/QingMo.exe)

## [v1.1.0](https://github.com/hxbycode/QingMo/releases/tag/v1.1.0) · 编辑与阅读

- 打开 Markdown 文档默认进入编辑模式，可切换到阅读模式。
- 支持大纲折叠和章节跳转、查找、表格、代码块、任务列表、图片和链接。
- 支持设置为 Windows 的 `.md` 默认应用，优化长文档输入响应和内存占用。
