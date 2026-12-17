# MyCrypt 发布与持续更新

[English](PUBLISHING.md) · **简体中文**

[使用说明](README.zh-CN.md) · [更新记录](CHANGELOG.zh-CN.md)

版本包由 [GitHub Releases](https://github.com/zhiyzheng/MyCrypt/releases) 公开提供。源码公开可读，分发遵循 [有限使用与分发许可](LICENSE)。请将插件项目与个人笔记仓库分开。

## 每个版本的流程

1. 从 `main` 更新，检查 `git status`，在独立测试库验证。开发机建议使用 Node.js 22.12+。令牌只由本机凭据管理器或环境变量提供，不放进 URL、源码、说明或发布包。
2. 同步更新根目录的 `manifest.json` 与 `package.json` 的版本号。运行 `npm install --package-lock-only` 同步锁文件。在 `versions.json` 新增版本与最低兼容 Obsidian 版本的对应项，保留历史项，同步更新两种语言的文档及更新记录。
3. 运行 `npm ci` 和 `npm run release`。在测试库替换三个插件文件并重载。确认旧版向量可读，测试多密码、局部保存、错密、文件冲突、锁定、换密前后、目录导出、离线网页、CLI 恢复及各语言。用测试资料测试，真实内容不得进入仓库。
4. 检查暂存清单和差异，不要提交下载包、依赖目录、用户配置、密钥或私人资料。提交到 `main` 并推送。下面的示例假设 GitHub CLI 已登录且具备该仓库的内容写入权限。

```sh
npm ci
npm run release
V=$(node -p "require('./manifest.json').version")
git status --short
# 审查、暂存并提交本次版本后执行
git push origin main
git tag -a "$V" -m "MyCrypt $V"
git push origin "refs/tags/$V"
gh release create "$V" --verify-tag --title "MyCrypt $V" --notes-file CHANGELOG.md dist/"$V"/{main.js,manifest.json,styles.css,*.zip,SHA256SUMS}
gh release view "$V" --json url,tagName,assets
```

5. 版本标签必须等于 manifest 中的 `x.y.z`，不要加 `v`。上传独立的 `main.js`、`manifest.json`、`styles.css`，同时提供安装 ZIP、完整工具 ZIP 和校验文件。离线网页、命令行及文档随完整包分发。下载同一版本所有资产并在其目录运行 `shasum -a 256 -c SHA256SUMS`。修复问题用新版本，避免悄悄替换旧包。不要覆盖已经发布的标签。

## 首次申请官方目录

请先阅读 [Obsidian 官方提交指南](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin)、[开发者政策](https://docs.obsidian.md/community-directory/developer-policies) 与 [插件审核要求](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins)。以提交当天的官方指引为准。

1. 检查公开仓库的提交历史、资产、许可、作者和插件 ID。请勿提交个人笔记、配置或凭据。确认版本包内同时包含中英文说明。
2. 确保审查人员能访问公开源码，核实插件 ID 唯一、名称及描述符合政策。特别复核桌面限定、macOS 锁屏事件、剪贴板、批量写入和加密安全说明。先进行独立安全审查与兼容性测试。仓库根目录提供 README、LICENSE、manifest.json，发布相同版本号的 GitHub Release 和独立插件资产。
3. 登录 [Obsidian Community](https://community.obsidian.md)，在账号资料中关联 GitHub。选择添加插件，按界面提交仓库。系统读取默认分支最新提交的 manifest。处理自动检查和人工反馈，按要求发布修订版本。通过审核并发布后才可在社区插件中搜索安装。
4. 首次上架后，常规更新保持插件 ID 和仓库稳定，按上面的流程发布新版本。Obsidian 从匹配标签的 GitHub Release 获取插件文件。通常不需要每次重新提交首次上架申请。

如果上架规则变化，先核对官方指南，再调整版本流程。
