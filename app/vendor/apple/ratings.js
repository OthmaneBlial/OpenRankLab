// Adapted from app-store-scraper 0.18.0. See docs/notices/app-store-scraper.txt.


import {Parser} from 'htmlparser2';
import common from './common.js';

function ratings (opts) {
  return new Promise(function (resolve) {
    if (!opts.id) {
      throw Error('id is required');
    }

    const country = opts.country || 'us';
    const storeFront = common.storeId(opts.country);
    const idValue = opts.id;
    const url = `https://itunes.apple.com/${country}/customer-reviews/id${idValue}?displayable-kind=11`;

    resolve(common.request(url, {
      'X-Apple-Store-Front': `${storeFront},12`
    }, opts.requestOptions));
  })
    .then((html) => {
      if (html.length === 0) {
        throw Error('App not found (404)');
      }

      return parseRatings(html);
    });
}

export default ratings;

function parseRatings (html) {
  const tags=[];
  const ratingsByStar=[];
  let ratings=0;
  new Parser({
    onopentag(_,attrs){ tags.push((attrs.class||"").split(/\s+/)) },
    onclosetag(){tags.pop()},
    ontext(text){
      const count=Number.parseInt(text.replace(/[,\s]/g,""),10);
      if(!Number.isFinite(count))return;
      if(tags.some(list=>list.includes("rating-count")))ratings=count;
      if(tags.some(list=>list.includes("vote")) && tags.some(list=>list.includes("total"))) ratingsByStar.push(count);
    }
  }).end(html);
  if(ratingsByStar.length!==5) return {ratings,histogram:null};
  const histogram = ratingsByStar.reduce((acc, ratingsForStar, index) => {
    return Object.assign(acc, { [5 - index]: ratingsForStar });
  }, {});

  return { ratings, histogram };
}
