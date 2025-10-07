/* global hexo */
'use strict';

const { fetchAndInjectWebmentions } = require('./lib/webmention_fetcher');

// Load plugin config with defaults
hexo.config.webmention = Object.assign({
  enable: true,
  api_endpoint: 'https://webmention.io/api/mentions.jf2',
  domain: null,
  token: null,
  per_page: 200
}, hexo.config.webmention);

const config = hexo.config.webmention;

if (!config.enable) {
  return;
}

hexo.extend.generator.register('webmention', async function (locals) {
  if (!config.domain) {
    this.log.warn('Webmention domain is not configured. Please set webmention.domain in _config.yml');
    return [];
  }
  
  await fetchAndInjectWebmentions(this, config);
  
  return [];
});