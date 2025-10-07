async function fetchAndInjectWebmentions(hexo, config) {
  try {
    const apiEndpoint = config.api_endpoint;
    const domain = config.domain;
    const token = config.token;
    const perPage = config.per_page;
    
    let url = `${apiEndpoint}?domain=${encodeURIComponent(domain)}&per-page=${perPage}`;
    
    if (token) {
      url += `&token=${encodeURIComponent(token)}`;
    }
    
    hexo.log.info(`Fetching webmentions from: ${apiEndpoint}`);
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    if (data && data.children) {
      hexo.locals.set('webmentions', data.children);
      hexo.log.info(`Successfully injected ${data.children.length} webmentions into locals`);
    } else {
      hexo.locals.set('webmentions', []);
      hexo.log.info('No webmentions found or invalid response format');
    }
    
  } catch (error) {
    hexo.log.error('Failed to fetch webmentions:', error.message);
    hexo.locals.set('webmentions', []);
  }
}

module.exports = {
  fetchAndInjectWebmentions
};