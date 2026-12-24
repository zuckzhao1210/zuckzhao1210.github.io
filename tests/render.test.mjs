import test from 'node:test';
import assert from 'node:assert/strict';
import { article, escape, validSlug } from '../scripts/render.mjs';
test('Render headings, code, images and searchable text', () => {
  const result = article(
    '<h2>笔记</h2><p>测试内容</p><pre><code class="language-python">print(1)</code></pre><img src="image-1.png" alt="示例">',
    '示例'
  );
  assert.match(result.toc, /section-1/);
  assert.match(result.body, /hljs/);
  assert.match(result.body, /\/posts\/%E7%A4%BA%E4%BE%8B\/image-1.png/);
  assert.match(result.plain, /测试内容/);
  assert.deepEqual([...result.images], ['image-1.png']);
});
test('Drop active HTML and local paths from rendered articles', () => {
  const x = article(
    '<script>alert(1)</script><img src="../private.png"><p onclick="bad()">安全</p><a href="javascript:bad()">X</a><a href="https://example.org/">Y</a>',
    'hello'
  );
  assert.doesNotMatch(x.body, /private|onclick|javascript:|script|bad\(/);
  assert.match(x.body, /https:\/\/example.org/);
  assert.equal(x.images.size, 0);
  assert.equal(escape('<title>'), '&lt;title&gt;');
  for (const bad of ['..', 'a/b', 'foo.bar', '']) assert.equal(validSlug(bad), false);
});
