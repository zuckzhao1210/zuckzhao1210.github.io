import sanitize from 'sanitize-html';
import hljs from 'highlight.js';
import katex from 'katex';

function typeset(_, kind, text) {
  // Only process escaped text from a sanitized math span, never raw submitted markup.
  const tex = text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  const formula = katex.renderToString(tex, {
    displayMode: kind === 'block',
    throwOnError: false,
    trust: false,
    maxSize: 20,
  });
  return '<span class="tex-' + kind + '">' + formula + '</span>';
}

export function escape(value) {
  return String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}
export const validSlug = (value) => typeof value === 'string' && /^[\p{L}\p{N}_-]+$/u.test(value);
export const validImage = (value) => /^image-[0-9]+\.(?:png|webp|gif|jpe?g|avif)$/.test(value);
export function article(html, slug) {
  if (!validSlug(slug)) throw new Error('Invalid article ID');
  const images = new Set();
  const toc = [];
  const url = '/posts/' + encodeURIComponent(slug) + '/';
  const cleaned = sanitize(html, {
    allowedTags:
      'p span br h1 h2 h3 h4 h5 h6 strong em del s blockquote pre code ul ol li a img table thead tbody tr th td hr'.split(
        ' '
      ),
    allowedClasses: { span: ['tex-block', 'tex-inline'] },
    allowedAttributes: {
      span: ['class'],
      a: ['href', 'rel'],
      img: ['src', 'alt', 'loading'],
      ol: ['start'],
      code: ['class'],
    },
    allowedSchemes: ['https', 'http', 'mailto'],
    allowProtocolRelative: false,
    transformTags: {
      img: (tag, { src, alt }) => {
        if (!validImage(src)) return { tagName: 'span', attribs: {} };
        images.add(src);
        return { tagName: tag, attribs: { src: url + src, alt: alt || '', loading: 'lazy' } };
      },
      a: (tag, { href = '' }) => ({
        tagName: tag,
        attribs: { href: /^(https?:\/\/|mailto:)/i.test(href) ? href : '', rel: 'noreferrer' },
      }),
    },
  });
  const body = cleaned
    .replace(/<(h[23])>([\s\S]*?)<\/\1>/g, (_, tag, text) => {
      const id = 'section-' + (toc.length + 1);
      toc.push(`<a class="${tag}" href="${url}#${id}">${text.replace(/<[^>]*>/g, '')}</a>`);
      return `<${tag} id="${id}">${text}</${tag}>`;
    })
    .replace(/<span class="tex-(inline|block)">([^<]*)<\/span>/g, typeset)
    .replace(/<pre><code class="language-([\w+-]+)">([\s\S]*?)<\/code><\/pre>/g, (block, language, code) => {
      if (!hljs.getLanguage(language)) return block;
      const text = code.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
      return '<pre><code class="hljs">' + hljs.highlight(text, { language }).value + '</code></pre>';
    });
  const plain = sanitize(cleaned.replace(/<[^>]*>/g, ' '), { allowedTags: [] })
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .replace(/\s+/g, ' ')
    .trim();
  return { body, plain, images, toc: toc.join('') };
}
