import assert from 'node:assert/strict';
import { auditPage, auditBundle } from './check-offers.mjs';

const form = '<form><input aria-label="Child or grandchild&#x27;s first name"/><button>Free 3D Poster</button></form>';
const email = '<form><input type="email"/></form>';
const page = ({ top = '<header>Free Preview</header>', main = '<h1>Answer</h1><table></table>', after = form + email } = {}) =>
  `<body>${top}<main class="flex-1">${main}</main>${after}</body>`;
const fails = (html, path, pattern, opts) => assert.match(auditPage(html, path, opts).join('; '), pattern);
const passes = (html, path, opts) => assert.deepEqual(auditPage(html, path, opts), []);

// Real production shapes pass
passes(page(), '/words/love');
passes(page({ main: '<p>Bible verses about Christmas</p><div class="prefixed table-fixed"></div>' }), '/');
passes(page({ main: '<p>Christmas morning readings</p>' }), '/verses/christmas');
passes(page({ main: '<p>Rest yourselves under the tree. Genesis 18:4</p>' }), '/words/tree');
passes(page({ after: email }), '/verses/suicide', { sensitive: true });
passes(page({ main: form + form + '<p>Christmas Gift</p>' }), '/create');
passes(page() + '<script>"Christmas morning"</script>', '/words/love');

// Each December 31 fault is blocked
fails(page({ after: form + form }), '/words/love', /2 movie forms/);
fails(page({ main: form + '<table></table>', after: '' }), '/words/love', /before the end of the content/);
fails(page({ after: '' }), '/words/love', /0 movie forms/);
fails(page(), '/verses/suicide', /1 movie forms, expected 0/, { sensitive: true });
fails(page({ after: `${form}<p>Golden Gift Ticket for Christmas morning</p>` }), '/words/love', /Christmas gift copy/);
fails(page({ main: '<a href="/create?story=noah&amp;occ=christmas">Movie</a>' }), '/bible-reading-plan', /occ=christmas/);
fails(page({ top: '<div>Personal Faith Keepsake: 3D kids Bible movie</div>' }), '/words/love', /ribbon/);
fails(page({ after: `${form}<button class="fixed right-3 bottom-3">Free Poster</button>` }), '/words/love', /pinned/);
fails('<body></body>', '/words/love', /no <main>/);
assert.equal(auditBundle('x("engagement_bar")').length, 1);
assert.deepEqual(auditBundle('x("mobile_header_pill")'), []);
console.log('check-offers selftest passed');
