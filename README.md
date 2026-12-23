# Personal homepage

在线地址为 [zuckzhao1210.github.io](https://zuckzhao1210.github.io/)。GitHub Pages 发布 main 分支的 docs 目录。无需安装前端依赖或运行构建。

## 填写内容

编辑 [docs/content.js](docs/content.js)，保存后提交到 main。也可以直接在 GitHub 网页编辑该文件。文件中有注释示例，删除对应的 // 并替换内容即可。

| 字段 | 用途 |
| --- | --- |
| name | 站点名称，替换导航和页脚的 Portfolio |
| headline、intro | 首屏标题与简介。标题可用 `\n` 换行 |
| bio、avatar | 简介和头像。头像放在 docs/media 下，使用相对路径，例如 `media/avatar.webp` |
| links | 公开联系方式。每项填 label 和 url，支持 https 和 mailto。留空时隐藏 |
| projects、notes | 项目与笔记。每项填 title，选填 description、url、date、icon，按数组顺序展示。留空时显示空列表 |

图标可选 planet、bolt、flame、flower、eye、phones。未指定链接的条目只显示内容。站点和仓库均为公开，请只填写准备公开的信息。

## 开发

在项目根目录执行 `node preview.mjs`，打开 [本地预览](http://127.0.0.1:4180/)。修改动效使用 [scroll.js](docs/scroll.js)，修改样式使用 [site.css](docs/site.css)。页面使用本地字体与 [GSAP](https://gsap.com/standard-license/)，保留了相应许可。
