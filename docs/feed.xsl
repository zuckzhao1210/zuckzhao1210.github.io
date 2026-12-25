<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title><xsl:value-of select="/rss/channel/title"/> · RSS Feed</title>
        <style>
          :root {
            --bg: #faf9f5;
            --surface: #f2f1ed;
            --ink: #152e33;
            --muted: #5c6b6a;
            --rule: #d8d9cf;
            --port: #102e34;
            --brass: #e8af58;
            --accent: #af3900;
          }
          @media (prefers-color-scheme: dark) {
            :root {
              --bg: #0d1d21;
              --surface: #13282d;
              --ink: #ebe7dc;
              --muted: #9eb3b0;
              --rule: #233f45;
              --accent: #f3bc65;
            }
          }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            background: var(--bg);
            color: var(--ink);
            font: 500 16px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif;
            cursor: url('/media/cursor-default.svg') 2 2, auto;
          }
          a, button { cursor: url('/media/cursor-pointer.svg') 2 2, pointer; }
          .top {
            background: var(--port);
            color: #fff8e6;
            border-bottom: 2px solid #aa8145;
            padding: 16px 24px;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
          }
          .top a {
            color: var(--brass);
            text-decoration: none;
            font-weight: 700;
          }
          .wrap {
            max-width: 880px;
            margin: 0 auto;
            padding: 32px 24px 64px;
          }
          .banner {
            background: var(--surface);
            border: 1px solid var(--rule);
            border-left: 4px solid var(--brass);
            padding: 18px 20px;
            margin-bottom: 28px;
          }
          .banner h1 {
            margin: 0 0 8px;
            font-size: 26px;
          }
          .banner p {
            margin: 6px 0 0;
            color: var(--muted);
            font-size: 14px;
          }
          .feed-url {
            margin-top: 12px;
            padding: 8px 12px;
            background: var(--bg);
            border: 1px solid var(--rule);
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            font-size: 13px;
            word-break: break-all;
          }
          .count {
            font-size: 13px;
            color: var(--muted);
            margin-bottom: 12px;
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          }
          .item {
            padding: 20px 0;
            border-top: 1px solid var(--rule);
          }
          .item:last-child {
            border-bottom: 1px solid var(--rule);
          }
          .item h2 {
            margin: 0 0 8px;
            font-size: 20px;
            line-height: 1.35;
          }
          .item h2 a {
            color: inherit;
            text-decoration: none;
          }
          .item h2 a:hover {
            color: var(--accent);
            text-decoration: underline;
          }
          .meta {
            font-size: 13px;
            color: var(--muted);
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            margin-bottom: 8px;
            display: flex;
            flex-wrap: wrap;
            gap: 8px 12px;
          }
          .cat {
            padding: 1px 8px;
            background: var(--surface);
            border: 1px solid var(--rule);
          }
          .desc {
            margin: 0;
            color: var(--muted);
            font-size: 15px;
          }
        </style>
      </head>
      <body>
        <header class="top">
          <strong><xsl:value-of select="/rss/channel/title"/> · RSS</strong>
          <a href="/">← 返回主页 / Home</a>
        </header>
        <main class="wrap">
          <section class="banner">
            <h1><xsl:value-of select="/rss/channel/title"/> RSS 订阅源</h1>
            <p><xsl:value-of select="/rss/channel/description"/></p>
            <p>复制下方地址到 RSS 阅读器（如 Follow、Inoreader、Feedly、NetNewsWire）即可订阅更新：</p>
            <div class="feed-url"><xsl:value-of select="/rss/channel/link"/>feed.xml</div>
          </section>
          <div class="count">共 <xsl:value-of select="count(/rss/channel/item)"/> 篇文章</div>
          <xsl:for-each select="/rss/channel/item">
            <article class="item">
              <div class="meta">
                <xsl:if test="pubDate">
                  <span><xsl:value-of select="pubDate"/></span>
                </xsl:if>
                <xsl:for-each select="category">
                  <span class="cat"><xsl:value-of select="."/></span>
                </xsl:for-each>
              </div>
              <h2>
                <a>
                  <xsl:attribute name="href"><xsl:value-of select="link"/></xsl:attribute>
                  <xsl:value-of select="title"/>
                </a>
              </h2>
              <xsl:if test="description">
                <p class="desc"><xsl:value-of select="description"/></p>
              </xsl:if>
            </article>
          </xsl:for-each>
        </main>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
