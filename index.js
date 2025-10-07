const { fetchAndInjectWebmentions } = require('./lib/webmention_fetcher');

hexo.extend.generator.register('webmention', async function (locals) {
  const config = this.config.webmention || {};
  
  if (!config.enable) {
    this.log.info('Webmention generator is disabled');
    return;
  }
  
  if (!config.domain) {
    this.log.warn('Webmention domain is not configured. Please set webmention.domain in _config.yml');
    return;
  }
  
  await fetchAndInjectWebmentions(this, config);
  
  return [];
});