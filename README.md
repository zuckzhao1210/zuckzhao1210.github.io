# 个人主页与 Markdown 发布

[主页](https://zuckzhao1210.github.io/) · [文稿管理](https://zuckzhao1210.github.io/admin/) · [部署记录](https://github.com/zuckzhao1210/zuckzhao1210.github.io/actions/workflows/pages.yml)

## 从 Typora 或 Obsidian 发布

1. 在本机保存 Markdown。打开管理页，点“打开文件夹”选择文稿和配图所在的共同目录。单篇纯文字笔记可以直接拖进网页。只选择文件时，配图需一并选中。
2. 左侧点标题预览，右侧调整标题、标签及文章 ID。属性优先取自 YAML；没有属性时用一级标题或文件名、文件名生成的 ID 和首次发布日。正文支持表格、代码块、相对路径图片和常见 Obsidian 嵌入方式，例如 `![[board.webp|480]]`。默认禁用内嵌 HTML。外部图片不会自动下载。无法匹配的图片会列入确认清单并略过。
3. 勾选要发布的文章，点“发布”。首次连接时使用仓库所有者的 [GitHub 细粒度令牌](https://github.com/settings/personal-access-tokens/new?name=Portfolio+Publisher&target_name=zuckzhao1210&contents=write)。选择 **Only select repositories**，只选 **zuckzhao1210.github.io**，授予 **Contents → Read and write**，设定有效期。令牌只填在自己的 HTTPS 管理页，勿写进文章、代码或聊天。刷新页面或断开连接后重新输入。
4. 核对文章标题、ID、标签、图片和替换提示，确认后才会写入 main。等页面显示“已上线”。已提交但未上线时可查看部署记录。发布时不需要安装软件或手动改代码。
5. 再次发布相同 ID 会更新文章，保留原始发布日期和地址。文件改名后可在“更新已有文章”中选择旧文，或在原稿属性里固定 slug。撤回时切到“已发布”，选中要撤回的条目并确认。撤回不影响原稿，历史提交和缓存仍可能保留公开内容。

选取文件夹仅在浏览器本地读取。发布只提交所选文章的 HTML、公开元数据及引用的图片。原始 Markdown、未勾选的笔记和令牌不会被工具提交。请检查正文和图片是否适合公开，图片将以原文件内容提交。发布设置的临时调整不会写回本地文件，建议把需要长期保留的属性写进原稿。

可选文档属性示例

```markdown
---
title: 记录一次性能优化
slug: profiling-python
tags: [Python, 性能分析]
date: 2026-01-01
description: 比较两次采样的耗时
---

## 测量过程

![结果](images/profile.png)
```

## 维护与恢复

- [docs/content.js](docs/content.js) 保留个人资料、项目与原有手工笔记。`name` 替换 Portfolio，`headline` 与 `intro` 是首页标题及简介，`bio` 与 `avatar` 对应个人介绍和头像，`links` 为公开联系方式。项目使用 `title`、`slug`、`tags`、`description`、`date`、`icon`、`url` 和 `body`。像素图标可选 planet、bolt、flame、flower、eye、phones。
- `docs/admin` 包含静态管理页。`published/index.json` 保存发布目录，`published/<slug>/` 保存对应正文和图片。写入使用 GitHub Git Data API 一次提交，非强制更新 main。提示远端已变化时重新连接并核对版本。后台发布后，本地仓库修改前先同步远端。
- [Pages 工作流](.github/workflows/pages.yml) 使用 GitHub Actions 从 main 构建并部署 `_site`。构建时生成文章静态页面、导航及搜索数据。若部署失败，请在 Actions 中检查日志，可重新运行工作流或恢复对应提交。`_site` 是可重新生成的输出，不要在其中维护原稿。
- 本地开发使用 Node 24，先运行 `npm ci --ignore-scripts`、`npm test`、`npm run build`，再用 `node preview.mjs` 打开 [本地预览](http://127.0.0.1:4180/)。改动后重新构建再刷新。页面使用本地字体和 [GSAP](https://gsap.com/standard-license/)，保留了相应许可。
