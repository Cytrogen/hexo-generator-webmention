const fs = require('fs');
const path = require('path');
const https = require('https');
const url = require('url');

// --- 辅助函数 ---

function getWebmentionsCacheFile(hexo) {
  return path.join(hexo.base_dir, '.webmentions-cache.json');
}

function loadWebmentionsCache(hexo) {
  const cacheFile = getWebmentionsCacheFile(hexo);
  try {
    if (fs.existsSync(cacheFile)) {
      const data = fs.readFileSync(cacheFile, 'utf8');
      return JSON.parse(data);
    }
  } catch (error) {
    hexo.log.error('[Webmention] Error loading cache:', error);
  }
  return [];
}

function processWebmentions(webmentions) {
    return webmentions.map(mention => ({
      id: mention['wm-id'],
      source: mention['wm-source'],
      target: mention['wm-target'],
      received: mention['wm-received'],
      published: mention.published,
      property: mention['wm-property'],
      type: mention.type,
      author: {
        name: mention.author ? mention.author.name || 'Anonymous' : 'Anonymous',
        photo: mention.author ? mention.author.photo : '',
        url: mention.author ? mention.author.url : ''
      },
      content: {
        html: mention.content ? mention.content.html : '',
        text: mention.content ? mention.content.text : ''
      },
      url: mention.url,
      inReplyTo: mention['in-reply-to']
    }));
}

function updateWebmentionsCache(hexo, newWebmentions) {
    const cacheFile = getWebmentionsCacheFile(hexo);
    const existingMentions = loadWebmentionsCache(hexo);
    const processedNewMentions = processWebmentions(newWebmentions);

    const existingIds = new Set(existingMentions.map(m => m.id));
    const uniqueNewMentions = processedNewMentions.filter(m => !existingIds.has(m.id));

    if (uniqueNewMentions.length === 0) {
        if (hexo.config.webmention && hexo.config.webmention.debug) {
            hexo.log.info('[Webmention] No new mentions to add to cache.');
        }
        return existingMentions;
    }

    const allMentions = [...existingMentions, ...uniqueNewMentions];
    allMentions.sort((a, b) => new Date(a.received) - new Date(b.received));

    try {
        fs.writeFileSync(cacheFile, JSON.stringify(allMentions, null, 2));
        if (hexo.config.webmention && hexo.config.webmention.debug) {
            hexo.log.info(`[Webmention] Cache updated with ${uniqueNewMentions.length} new mentions.`);
        }
        return allMentions;
    } catch (error) {
        hexo.log.error('[Webmention] Error updating cache:', error);
        return existingMentions;
    }
}

function fetchWebmentions(hexo, config) {
  return new Promise((resolve, reject) => {
    const webmentionConfig = config.webmention;
    if (!webmentionConfig || !webmentionConfig.enable) {
      resolve([]);
      return;
    }
    const { domain, token, debug } = webmentionConfig;
    if (!domain || !token) {
      if (debug) hexo.log.warn('[Webmention] Missing domain or token configuration');
      resolve([]);
      return;
    }

    const apiUrl = `https://webmention.io/api/mentions.jf2?token=${token}&domain=${domain}&per-page=999`;
    if (debug) hexo.log.info(`[Webmention] Fetching from: ${apiUrl}`);

    const options = url.parse(apiUrl);
    options.headers = { 'User-Agent': 'hexo-webmention-receiver/1.0.1' };

    const req = https.get(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const response = JSON.parse(data);
          resolve(response.children || []);
        } catch (error) {
          reject(new Error(`[Webmention] API response parse error: ${error.message}`));
        }
      });
    });
    req.on('error', (error) => reject(new Error(`[Webmention] API request error: ${error.message}`)));
  });
}

module.exports = {
  loadWebmentionsCache,
  updateWebmentionsCache,
  fetchWebmentions
};
