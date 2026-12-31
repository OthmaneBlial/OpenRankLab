// Adapted from app-store-scraper 0.18.0. See docs/notices/app-store-scraper.txt.


import app from './app.js';
const BASE_URL = 'https://apps.apple.com/us/app/id';
import common from './common.js';

function similar (opts) {
  return new Promise(function (resolve, reject) {
    if (opts.id) {
      resolve(opts.id);
    } else if (opts.appId) {
      app(opts).then((app) => resolve(app.id)).catch(reject);
    } else {
      throw Error('Either id or appId is required');
    }
  })
    .then((id) => common.request(
      `${BASE_URL}${id}`,
      {
        'X-Apple-Store-Front': `${common.storeId(opts.country)},32`
      },
      opts.requestOptions
    ))
    .then(function (text) {
      const index = text.indexOf('customersAlsoBoughtApps');
      if (index === -1) {
        return [];
      }
      const regExp = /customersAlsoBoughtApps":(.*?\])/g;
      const match = regExp.exec(text);
      const ids = JSON.parse(match[1]);

      return common.lookup(ids, 'id', opts.country, opts.lang, opts.requestOptions, opts.throttle);
    });
}

export default similar;
