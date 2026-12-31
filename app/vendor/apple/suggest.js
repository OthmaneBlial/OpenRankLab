// Adapted from app-store-scraper 0.18.0. See docs/notices/app-store-scraper.txt.


import common from './common.js';
import {XMLParser} from 'fast-xml-parser';

const BASE_URL = 'https://search.itunes.apple.com/WebObjects/MZSearchHints.woa/wa/hints?clientApplication=Software&term=';

function parseXML (xml) {
  return new XMLParser({processEntities:false,parseTagValue:false,isArray:(_,path)=>path!=='plist'}).parse(xml);
}

function extractSuggestions (xml) {
  const toJSON = (item) => ({
    term: item.string[0]
  });

  const list = xml.plist?.dict?.[0]?.array?.[0]?.dict || [];
  return list.map(toJSON);
}

// TODO see language Accept-Language: en-us, en;q=0.50

function suggest (opts) {
  return new Promise(function (resolve) {
    if (!opts && !opts.term) {
      throw Error('term missing');
    }

    return resolve(BASE_URL + encodeURIComponent(opts.term));
  })
    .then(url => common.request(url, {'X-Apple-Store-Front': `${common.storeId(opts.country)},29`}, opts.requestOptions))
    .then(parseXML)
    .then(extractSuggestions);
}

export default suggest;
