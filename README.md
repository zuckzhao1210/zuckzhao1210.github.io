# 个人主页与 Markdown 发布

[主页](https://zuckzhao1210.github.io/) · [文稿管理](https://zuckzhao1210.github.io/admin/) · [部署记录](https://github.com/zuckzhao1210/zuckzhao1210.github.io/actions/workflows/pages.yml)

## 发布博客

打开[比尔吉沃特创作中心](https://zuckzhao1210.github.io/admin/)，点击「使用 GitHub 登录」。使用仓库所有者账号授权，通过账号和仓库权限校验后，选择「写博客」或「写笔记」。中间可切换编辑、分屏和预览，右侧设置封面、主题和标签。没有勾选时发布当前文章，有勾选时只发布所选文稿。提交前核对确认框中的栏目、地址和资源。

也可以导入本地 Markdown，在“发布到”选择 Blog，或在 YAML 中填写 `section: blog`。新导入的文章默认属于 Notes，更新时省略栏目会沿用原设置。两个栏目共用文章 ID，切换栏目时文章地址保持不变。

## 创作中心

- **正文编辑** 支持选中文本后应用格式，使用 Ctrl+B、Ctrl+I、Ctrl+K，可从工具栏插入图片、公式、表格、脚注、代码和表情。空间不足时在「更多」中选择。目录按正文标题定位，Ctrl+Z 撤销，Ctrl+Y 重做。可直接粘贴截图。提示块支持 Markdown 引用语法，例如首行写 `> [!TIP]`，第二行写 `> 提示内容`。还支持 NOTE、IMPORTANT、WARNING、CAUTION。
- **封面与图标** 在发布设置中上传封面，也可以点击发布设置中的正文配图缩略图。选择像素图标后会显示在文章标题上方；没有上传封面时，卡片也使用该图标。再次点击选中的图标可取消。更新旧文会保留封面，点击“移除”可取消。封面在不同宽度下会居中裁切。
- **编辑中** 左侧只显示本次打开的文稿，每页 6 篇。可切换到「已选」检查批量发布范围。关闭文稿会保留已保存的草稿。
- **文稿管理** 分为草稿箱、已发布、回收站，每页 8 篇。各分区分别记住本次会话的筛选和页码，可按标题、主题、标签或文章 ID 搜索，也能按栏目、主题和日期排序或筛选。
- **本地草稿** 点击「保存草稿」或按 Ctrl+S 保存到当前浏览器。最近 5 次历史版本可以恢复为副本。没有手动保存的修改在刷新后会丢失。删除草稿会将当前内容和历史移入本机回收站，可恢复或确认后永久删除。清除站点数据会删除本机的草稿和回收站。

- **修改信息** 在「文稿管理」的「已发布」分区选择「修改信息」，修改标题、栏目、主题、标签、摘要和图标，点「核对更新」并确认。仅更新文章索引，保留原始正文、附件、封面和地址。保存草稿不会修改线上文章。
- **已发布文章** 在「文稿管理」的「已发布」分区点「编辑」，编辑器将已发布的 HTML 转回 Markdown，请先核对排版。撤回需要再次确认，会先尝试在本机草稿箱备份正文、封面和附件。要重新发布，打开备份并核对文章 ID 后发布。仅删除本地草稿不会影响线上内容。
- **视频与附件** 支持 MP4、WebM 和 PDF、ZIP、Word、Excel、PowerPoint、CSV、TXT。视频会随文章上传，文件受 GitHub 单文件限制。附件以下载链接展示。草稿和备份保留引用的文件，导出 Markdown 仅包含文本。

## 从 Typora 或 Obsidian 发布

1. 在本机保存 Markdown。打开管理页，点“文件夹”选择文稿和配图所在的共同目录。单篇纯文字笔记可以直接拖进网页。只选择文件时，配图需一并选中。
2. 左侧点选文稿，中间修改标题和正文，右侧调整标签及文章 ID。属性优先取自 YAML；没有属性时用一级标题或文件名、文件名生成的 ID 和首次发布日。正文支持表格、代码块、相对路径图片和常见 Obsidian 嵌入方式，例如 `![[board.webp|480]]`。默认禁用内嵌 HTML。外部图片不会自动下载。无法匹配的图片会列入确认清单并略过。
3. 发布当前文章时直接点「发布」。批量发布时先勾选文稿，再点「发布」。刷新后需重新登录。
4. 核对文章标题、ID、标签、图片和替换提示，确认后才会写入 main。等页面显示“已上线”。已提交但未上线时可查看部署记录。发布时不需要安装软件或手动改代码。
5. 再次发布相同 ID 会更新文章，保留原始发布日期和地址。文件改名后可在“选择要更新的文章”中选择旧文，或在原稿属性里固定 slug。撤回时切到“已发布”，点“编辑”，在发布设置里点“撤回文章”并确认。撤回不影响原稿，历史提交和缓存仍可能保留公开内容。

选取文件夹仅在浏览器本地读取。发布只提交所选文章的 HTML、公开元数据及引用的图片、附件和视频。原始 Markdown、发布范围之外的笔记和令牌不会被工具提交。请检查正文和图片是否适合公开，图片将以原文件内容提交。发布设置的临时调整不会写回本地文件，建议把需要长期保留的属性写进原稿。

可选文档属性示例

```markdown
---
title: 记录一次性能优化
slug: profiling-python
topic: 性能优化
icon: cutlass
cover: images/profile.png
tags: [Python, 性能分析]
date: 2026-01-01
description: 比较两次采样的耗时
---

## 测量过程

![结果](images/profile.png)
```

文章图标在发布设置中分为“英雄”和“道具”，也可将下列名称写入 Markdown 的 `icon` 属性。

- 英雄包括 `captain`（普朗克）、`twisted-fate`（崔斯特）、`miss-fortune`、`graves`、`pyke`、`nautilus`、`illaoi`、`fizz`、`tahm-kench`。
- 道具包括 `cutlass`（比尔吉沃特弯刀）、`cards`、`keg`、`anchor`、`compass`、`pistol`、`lantern`、`ship`。
- 旧名称 `planet`、`bolt`、`flame`、`flower`、`eye`、`phones` 分别显示为罗盘、弯刀、火药桶、纸牌、提灯和船锚，保留原稿中的名称。
- 新绘制的像素图案参考了 [比尔吉沃特](https://universe.leagueoflegends.com/en_US/region/bilgewater/)、[普朗克](https://www.leagueoflegends.com/en-us/champions/gangplank/)、[崔斯特](https://www.leagueoflegends.com/en-us/champions/twistedfate/) 和 [弯刀](https://wiki.leagueoflegends.com/en-us/Bilgewater_Cutlass)。这是非官方个人项目。

## 主题与标签

在发布设置中点击已有主题，或输入新主题名。每篇文章可选一个主题。发布后，Notes 按主题分组，Topics 列出主题和文章数量。未填写主题的新文章显示在 Notes 的“未分类”下。更新文章时，省略 `topic` 会沿用线上主题，清空输入框可取消归类。

标签用逗号分隔，支持 `#Python` 和 `Python` 两种写法。站内搜索可输入主题名、关键词或 `#标签`。

## 数学公式

行内公式使用 `$x_i$` 或 `\(x_i\)`，独立公式使用 `$$ E(x,y)=2y^2 $$` 或 `\[E(x,y)=2y^2\]`。多行公式可将两侧的 `$$` 各放一行。预览和文章页使用本地 KaTeX 排版，代码块和行内代码里的公式按原文显示。

## 登录服务

- 管理页通过 GitHub App 网页授权，配合随机 state 和 PKCE。回调固定在 https://zuckzhao1210.github.io/admin/oauth.html 。弹窗仅将一次性授权码发给起始页，起始页校验后交给 Cloudflare Worker 兑换。应用密钥仅保存在 Worker Secrets，应用用户访问令牌只在页面内存中使用。退出本页不会注销 GitHub 账号，撤销应用授权请使用 GitHub 的 Applications 设置。
- GitHub App 为私有应用，仅安装在个人主页仓库，Repository permissions 中的 Contents 为读写，不需要 webhook。Worker 校验 GitHub 账号和安装范围。Worker 项目位于 `auth/`，使用 Wrangler 独立部署，需设置 `APP_CLIENT_ID` 和 `APP_CLIENT_SECRET`。密钥不进入 Git 或 Pages。Worker 地址改变时同步更新 `docs/admin/login.js` 与管理页的 CSP。
- 修改 Worker 或升级兼容日期时，在仓库根目录执行 `npm install --prefix auth --no-save --package-lock=false miniflare@5.20261217.1`，再运行 `node --test auth/check-runtime.cjs`。此检查用 Workers 运行时和模拟的上游响应验证请求及重定向行为，无需真实密钥。
- 发布前可直接在浏览器导入和预览，不必先授权。若弹窗被拦截，请允许此管理页打开弹窗。若关闭了授权页，可以在原页取消登录后重试。

## 维护与恢复

- 右上角可切换中文和英文，浏览器记住选择。文章及用户填写的主题和标签保留原文。公开页面的英文资料和中文资料分别由 `docs/content.js` 和其中的 `zh` 字段提供。
- [docs/content.js](docs/content.js) 保留个人资料、项目与原有手工笔记。`name` 设置站名（当前为 Bilgewater），`headline`、`intro` 和 `introAuthor` 设置首页标题、引语及署名，`footerQuote` 设置页脚引语，`bio` 与 `avatar` 对应个人介绍和头像，`links` 为公开联系方式。项目使用 `title`、`slug`、`tags`、`description`、`date`、`icon`、`url` 和 `body`。图标名称与上面的文章图标相同。
- `docs/admin` 包含静态管理页。`published/index.json` 保存发布目录，`published/<slug>/` 保存对应正文和图片。写入使用 GitHub Git Data API 一次提交，非强制更新 main。提示远端已变化时重新连接并核对版本。后台发布后，本地仓库修改前先同步远端。
- [Pages 工作流](.github/workflows/pages.yml) 使用 GitHub Actions 从 main 构建并部署 `_site`。构建时生成文章静态页面、导航及搜索数据。若部署失败，请在 Actions 中检查日志，可重新运行工作流或恢复对应提交。`_site` 是可重新生成的输出，不要在其中维护原稿。
- 本地开发使用 Node 24，先运行 `npm ci --ignore-scripts`、`npm test`、`npm run build`，再用 `node preview.mjs` 打开 [本地预览](http://127.0.0.1:4180/)。改动后重新构建再刷新。页面使用本地字体和 [GSAP](https://gsap.com/standard-license/)，保留了相应许可。
