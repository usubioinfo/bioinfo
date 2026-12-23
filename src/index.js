const cors = require('cors');
const express = require('express');
const path = require('path');
const nunjucks = require('nunjucks');
const SetAsyncExtension = require('nunjucks-setasync');
const rateLimit = require('express-rate-limit');

const assetPath = path.resolve(__dirname, '../assets');
console.log(__dirname);

// Prevent DDoS
// This should be done on every application at KAABiL regardless of how much traffic we get
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100
});

// Routes
const resourceRoutes = require('./rsc-routes');

const baseUrl = '/';
const port = 3000;

const app = express();

let nunEnv = nunjucks.configure(__dirname + '/views', {
  autoescape: true,
  noCache: process.env.NODE_ENV !== 'production',
  express: app
});


const fs = require('fs');
const localWebassets = path.resolve(__dirname, '../../webassets');
const hasLocalWebassets = fs.existsSync(localWebassets);
const raikouServer = (process.env.NODE_ENV === 'production' || !hasLocalWebassets)
  ? 'https://bioinfocore.usu.edu/raikou'
  : '';

nunEnv.addGlobal(`RaikouServer`, raikouServer);


nunEnv.addExtension('SetAsyncExtension', new SetAsyncExtension());

// Shortens a long author list for the home page: first three authors, Dr. Kaundal, and the last author.
// The Publications page always shows the full list.
nunEnv.addFilter('shortAuthors', (authors, max = 6) => {
  const plain = (text) => text.replace(/<[^>]+>/g, '').replace(/[*^$\s]/g, '');
  const parts = authors.trim().split(/,?\s+and\s+|,\s*/).filter(Boolean);

  // "Kaundal, R." splits into surname + initials, so join those pairs back together
  let names = parts;
  if (parts.length > 1 && /^([A-Z]\.?-?)+$/.test(plain(parts[1]))) {
    names = [];
    for (let i = 0; i < parts.length; i += 2) {
      names.push(parts.slice(i, i + 2).join(', '));
    }
  }

  if (names.length <= max) return authors;

  const last = names.length - 1;
  const pi = names.findIndex((name) => name.includes('Kaundal'));
  const keep = [...new Set([0, 1, 2, pi, last])].filter((i) => i >= 0).sort((a, b) => a - b);

  return keep.map((i, n) => (n > 0 && i - keep[n - 1] > 1 ? '&hellip; ' : '') + names[i]).join(', ');
});

app.use(cors());

// Images can be retrieved with http://url/biotec/image/:imagename
require('./rsc-routes')(app);

let routeDict = {
  home: 'home',
  research: 'research',
  people: 'people',
  publications: 'publications',
  tools: 'tools',
  events: 'news',
  news: 'news'
}

// Pages
app.get(baseUrl, (req, res, next) => {
  let data = {
    activeRoute: routeDict['home']
  }

  res.render(__dirname + '/views/pages/home/home.njk', data, (err, html) => {
    if (err) return next(err);
    res.send(html);
  });
});

app.get(['/header-img', '/assets/header-img'], (req, res, next) => {
  const date = new Date();
  const imgName = (date.getMonth() <= 1 || date.getMonth() >= 10) ? 'usuwinter.jpeg' : 'ususpring6.jpg';
  const localImg = path.join(localWebassets, 'bioinfo/kbl-img', imgName);
  if (fs.existsSync(localImg)) {
    return res.sendFile(localImg);
  }
  return res.redirect(`https://bioinfocore.usu.edu/raikou/header-img`);
});

// Default browser behaviour fix
app.get('/favicon.ico', (req, res, next) => {
  return res.sendStatus(404);
})

app.get('/publications', (req, res, next) => {
  let content = 'pub';

  if (req.query.content) {
    content = req.query.content;
  }

  let data = {
    activeRoute: routeDict['publications'],
    content
  };

  res.render(__dirname + `/views/pages/publications/publications.njk`, data, (err, html) => {
    if (err) return next(err);
    res.send(html);
  });
});

app.get('/publications/conferences', (req, res, next) => {
  let routerYearRange = '2020-2021';
  if (req.query.range) {
    routerYearRange = req.query.range;
  }

  let data = {
    routerYearRange,
    activeRoute: routeDict['publications']
  };

  res.render(__dirname + `/views/pages/publications/conferences/conferences.njk`, data, (err, html) => {
    if (err) return next(err);
    res.send(html);
  });
});

app.get('/events', (req, res, next) => {
  let routerEventsYearRange = '2026';
  if (req.query.range) {
    routerEventsYearRange = req.query.range;
  }

  let data = {
    routerEventsYearRange,
    activeRoute: routeDict['events']
  };

  res.render(__dirname + `/views/pages/events/events.njk`, data, (err, html) => {
    if (err) return next(err);
    res.send(html);
  });
});

app.get('/news', (req, res, next) => {
  let routerNewsGeneral = 1;
  let routerNewsScience = 1;
  let routerNewsMedia = 1;
  if (req.query.General) {
    routerNewsGeneral = req.query.General;
  }
  if (req.query.Science) {
    routerNewsScience = req.query.Science;
  }
  if (req.query.Media) {
    routerNewsMedia = req.query.Media;
  }

  let data = {
    routerNewsGeneral,
    routerNewsScience,
    routerNewsMedia,
    activeRoute: routeDict['news']
  };

  res.render(__dirname + `/views/pages/news/news.njk`, data, (err, html) => {
    if (err) return next(err);
    res.send(html);
  });
});



app.get('/:topLevelPage', (req, res, next) => {
  let data = {activeRoute: routeDict[req.params.topLevelPage]};

  res.render(__dirname + `/views/pages/${req.params.topLevelPage}/${req.params.topLevelPage}.njk`, data, (err, html) => {
    if (err) return next(err);
    res.send(html);
  });
});

app.get('/:topLevelPage/:midLevelPage', (req, res, next) => {
  let data = {activeRoute: routeDict[req.params.topLevelPage]};

  res.render(__dirname + `/views/pages/${req.params.topLevelPage}/${req.params.midLevelPage}/${req.params.midLevelPage}.njk`, data, (err, html) => {
    if (err) return next(err);
    res.send(html);
  });
});

// Handle 404s
app.use((err, req, res, next) => {
  console.log(err);
  let data = {activeRoute: '404'};
  res.render(__dirname + '/views/pages/err/404/404.njk', data, (err, html) => {
    if (err) console.log(err);
    res.status(404).send(html);
  });
});

app.listen(port, () => {
  console.log('Backend started on port ' + port);
});
