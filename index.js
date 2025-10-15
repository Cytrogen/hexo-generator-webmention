'use strict';

const {
  fetchWebmentions,
  updateWebmentionsCache,
  loadWebmentionsCache
} = require('./lib/webmention_fetcher');

hexo.config.webmention = Object.assign({
  enable: true,
  debug: false,
  domain: null,
  token: null,
  mode: 'static'
}, hexo.config.webmention);

const config = hexo.config.webmention;

if (config.enable) {
  // 1. Generator: 在生成时获取数据并注入到 hexo.locals
  hexo.extend.generator.register('webmention', async function () {
    const hexo = this;
    let allMentions = [];

    try {
      const newWebmentions = await fetchWebmentions(hexo, hexo.config);
      allMentions = updateWebmentionsCache(hexo, newWebmentions);
    } catch (error) {
      hexo.log.error(error.message);
      hexo.log.warn('[Webmention] Falling back to local cache due to fetch error.');
      allMentions = loadWebmentionsCache(hexo);
    }

    hexo.locals.set('all_webmentions', allMentions);
    if (config.debug) {
      hexo.log.info(`[Webmention] Injected ${allMentions.length} total mentions into hexo.locals.`);
    }

    return [];
  });

  // 2. Helper: 从 hexo.locals 读取数据并渲染
  hexo.extend.helper.register('render_webmentions', function (pageUrl) {
    const webmentionConfig = this.config.webmention;
    const mode = webmentionConfig.mode || 'static';

    // 从 hexo.locals 获取 webmention 数据
    const allMentions = this.locals.get('all_webmentions') || [];

    // 文字截断函数
    const truncateContent = (content, maxLength = 200) => {
      if (!content) return '';
      const textContent = content.replace(/<[^>]*>/g, '');
      if (textContent.length <= maxLength) {
        return content;
      }
      const truncatedText = textContent.substring(0, maxLength).trim();
      return content.includes('<') ? `<p>${truncatedText}…</p>` : `${truncatedText}…`;
    };

    if (!pageUrl) {
      pageUrl = this.page.path || this.page.url || this.url;
    }

    if (!pageUrl) {
      return '<div class="webmention-section webmention-empty"><span>无法获取页面URL</span></div>';
    }

    const fullUrl = new URL(pageUrl, this.config.url).href;

    const mentionsForThisPage = allMentions.filter(mention => {
      const targetUrl = mention.target;
      return targetUrl === fullUrl ||
        targetUrl.endsWith(pageUrl) ||
        fullUrl.endsWith(mention.target.split('/').pop()) ||
        mention.target.includes(pageUrl.replace(/^\//, ''));
    });

    if (mode === 'dynamic') {
      return `<div class="webmention-section webmention-loading" data-full-url="${fullUrl}" data-mode="${mode}">
              <span>正在加载 Webmentions...</span>
            </div>`;
    }

    if (!mentionsForThisPage || mentionsForThisPage.length === 0) {
      return `<div class="webmention-section webmention-empty" data-page-url="${pageUrl}" data-full-url="${fullUrl}" data-mode="${mode}">
              <h3 class="webmention-title">Webmentions (<span class="webmention-count">0</span>)</h3>
              <div class="webmention-list"></div>
              <span>暂无 Webmentions</span>
            </div>`;
    }

    let html = `<div class="webmention-section" data-page-url="${pageUrl}" data-full-url="${fullUrl}" data-mode="${mode}">
                <h3 class="webmention-title">Webmentions (<span class="webmention-count">${mentionsForThisPage.length}</span>)</h3>
                <div class="webmention-list">`;

    mentionsForThisPage.forEach(mention => {
      const authorHtml = mention.author.url
        ? `<a class="webmention-author-name" href="${mention.author.url}" target="_blank" rel="noopener ugc">${mention.author.name}</a>`
        : `<span class="webmention-author-name">${mention.author.name}</span>`;

      const photoHtml = mention.author.photo
        ? `<img class="webmention-author-photo" src="${mention.author.photo}" alt="${mention.author.name}" loading="lazy">`
        : '';

      html += `
      <div class="webmention-item" id="webmention-${mention.id}" data-webmention-id="${mention.id}">
        <div class="webmention-author">
          ${photoHtml}
          ${authorHtml}
          <span class="webmention-date">${new Date(mention.published || mention.received).toLocaleDateString('zh-CN')}</span>
        </div>
        <div class="webmention-content">
          ${truncateContent(mention.content.html || mention.content.text)}
        </div>
        <div class="webmention-meta">
          <a class="webmention-source" href="${mention.source}" target="_blank" rel="noopener ugc">查看原文</a>
        </div>
      </div>
    `;
    });

    html += '</div></div>';
    return html;
  });
}
