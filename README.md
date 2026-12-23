# Personal homepage

[个人主页](https://zuckzhao1210.github.io/) 由 GitHub Pages 自动发布，源目录为 `main` 分支的 `docs/`。可直接在 GitHub 编辑 [docs/content.js](docs/content.js) 并提交，无需安装前端依赖或运行构建。请只填写准备公开的信息。

## 填写内容

- `name` 替换站点名称 Portfolio。`headline` 和 `intro` 对应首屏标题和简介，可在标题里用 `\n` 换行。
- `bio` 和 `avatar` 用于首页简介和 About me。头像放在 `docs/media/`，路径写成 `media/avatar.webp`。
- `links` 的每项填写 `label` 和 `url`，支持 HTTPS 和 mailto。留空会隐藏联系方式。
- `projects` 和 `notes` 分别填写项目和笔记。首页按数组顺序各展示前三项，二级菜单各展示前两项。项目页支持左右切换，笔记页按列表展示。

每条内容只需填写 `title`。以下是可放入数组中的完整示例。

```js
{
  title: '标题',
  slug: 'first-entry',
  date: '2026-01-01',
  tags: ['设计', 'Web'],
  description: '摘要',
  body: ['第一段', '第二段'],
  icon: 'planet',
  url: 'https://example.org/'
}
```

每项都有站内详情页，例如 `project.html?id=first-entry` 或 `note.html?id=first-entry`。建议给每项设置栏目内唯一、稳定的 `slug`，这样改名后旧链接仍能打开。未填时使用标题。`body` 接受纯文本或段落数组，`url` 会显示为详情页外链。图标可选 planet、bolt、flame、flower、eye、phones。

[主题](https://zuckzhao1210.github.io/topics.html) 和栏目筛选从 `tags` 自动生成。[笔记归档](https://zuckzhao1210.github.io/archive.html) 按 `date` 的年份分组，推荐使用 YYYY-MM-DD。点击放大镜或按 `/` 搜索全站，按 Esc 关闭。

## 开发

执行 `node preview.mjs`，打开[本地预览](http://127.0.0.1:4180/)。[navigation.js](docs/navigation.js) 管理共享导航和搜索框，[home.js](docs/home.js) 根据内容渲染各页和搜索结果。[site.css](docs/site.css) 和 [pages.css](docs/pages.css) 控制样式，[scroll.js](docs/scroll.js) 控制动效。页面使用本地字体与 [GSAP](https://gsap.com/standard-license/)，保留了相应许可。
