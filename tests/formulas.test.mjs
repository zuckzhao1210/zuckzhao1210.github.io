import test from 'node:test';
import harborIcons from '../docs/icons.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import markdownit from 'markdown-it';
import * as mdItPluginTex from '@mdit/plugin-tex';
import { article } from '../scripts/render.mjs';

const editor = await readFile(new URL('../docs/admin/markdown.js', import.meta.url), 'utf8');

async function publish(source) {
  const context = vm.createContext({ harborIcons, window: { markdownit, mdItPluginTex }, session: 1 });
  vm.runInContext(editor, context);
  const draft = { file: { text: async () => source }, name: 'test' };
  await context.load(draft);
  assert.equal(draft.loaded, true, draft.issue);
  return article(draft.html, 'test');
}

test('Markdown preserves inline and block TeX through publication', async () => {
  const result = await publish(String.raw`误差为 $(x,y)$，残差为 $-y$ 和 $y$。

$$ E(x,y)=(-y)^2+y^2=2y^2 $$

$$ \mathbf n_1=-\mathbf n_2 $$

$$
\begin{aligned}
x &= 3 \\
y &= 4
\end{aligned}
$$

行内 \(x_1 < x_2\)

\[y=x\]`);
  assert.equal((result.body.match(/class="katex"/g) || []).length, 8);
  assert.equal((result.body.match(/class="katex-display"/g) || []).length, 4);
  assert.doesNotMatch(result.body, /katex-error|\$\$/);
  assert.match(result.body, /msub/);
  assert.match(result.body, /msup/);
  assert.match(result.plain, /误差为/);
  assert.doesNotMatch(result.plain, /katex|mathml/);
});
test('Literal dollars, code and blocked commands never become active HTML', async () => {
  const result = await publish(
    '`$a$` 和 $10 和 $20，\\$x\\$\n\n```js\nconst s="$y$"\n```\n\n$\\href{javascript:alert(1)}{link}$'
  );
  assert.match(result.body, /<code>\$a\$<\/code>/);
  assert.match(result.body, /\$10 和 \$20，\$x\$/);
  assert.match(result.body, /\$y\$/);
  assert.doesNotMatch(result.body, /<a\s|<script/);
});
