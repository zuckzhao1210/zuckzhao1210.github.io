<?xml version="1.0" encoding="UTF-8"?>
<xsl:stylesheet version="1.0"
  xmlns:xsl="http://www.w3.org/1999/XSL/Transform"
  xmlns:sm="http://www.sitemaps.org/schemas/sitemap/0.9">
  <xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
  <xsl:template match="/">
    <html lang="zh-CN">
      <head>
        <meta charset="utf-8"/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <title>Sitemap · Bilgewater</title>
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
            font: 500 15px/1.6 system-ui, -apple-system, "Segoe UI", sans-serif;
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
            max-width: 920px;
            margin: 0 auto;
            padding: 32px 24px 64px;
          }
          h1 {
            margin: 0 0 8px;
            font-size: 26px;
          }
          .sub {
            margin: 0 0 24px;
            color: var(--muted);
            font-size: 14px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid var(--rule);
          }
          th, td {
            text-align: left;
            padding: 12px 14px;
            border-bottom: 1px solid var(--rule);
            word-break: break-all;
          }
          th {
            background: var(--surface);
            font-size: 13px;
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          }
          td a {
            color: var(--ink);
            text-decoration: none;
          }
          td a:hover {
            color: var(--accent);
            text-decoration: underline;
          }
          .date {
            white-space: nowrap;
            color: var(--muted);
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            font-size: 13px;
          }
        </style>
      </head>
      <body>
        <header class="top">
          <strong>Bilgewater · XML Sitemap</strong>
          <a href="/">← 返回主页 / Home</a>
        </header>
        <main class="wrap">
          <h1>站点地图 (Sitemap)</h1>
          <p class="sub">供搜索引擎索引，共收录 <xsl:value-of select="count(sm:urlset/sm:url)"/> 个公开链接。</p>
          <table>
            <thead>
              <tr>
                <th>URL</th>
                <th>Last Modified</th>
              </tr>
            </thead>
            <tbody>
              <xsl:for-each select="sm:urlset/sm:url">
                <tr>
                  <td>
                    <a>
                      <xsl:attribute name="href"><xsl:value-of select="sm:loc"/></xsl:attribute>
                      <xsl:value-of select="sm:loc"/>
                    </a>
                  </td>
                  <td class="date">
                    <xsl:choose>
                      <xsl:when test="sm:lastmod"><xsl:value-of select="sm:lastmod"/></xsl:when>
                      <xsl:otherwise>—</xsl:otherwise>
                    </xsl:choose>
                  </td>
                </tr>
              </xsl:for-each>
            </tbody>
          </table>
        </main>
      </body>
    </html>
  </xsl:template>
</xsl:stylesheet>
