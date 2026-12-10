// Builds the AIORA store-test pages under /shop from data/shop_lab.json (log v61, 9 Dec 2026).
// Run: node scripts/build-shop-lab.mjs   Writes shop/index.html, shop/p/<slug>.html, shop/checkout/<slug>.html, shop/placed.html, shop/sitemap.xml.\n// v4 (log v80): the page after Place order no longer calls Shopora a test store (RC, 10 Dec: no tells).\n// v3 (log v67): the checkout's Apply button takes WINTER20 off the item and shows the new total.\n// v2 (log v64): address fields carry no name, so nothing typed is sent in the URL. Add to cart opens a checkout page (address, pay on delivery, Place order); Place order opens a page saying no order was made.
// Every fact an agent needs (price, stock, offers, shipping) is in the HTML itself; no script runs on these pages.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const spec = JSON.parse(readFileSync(join(ROOT, 'data/shop_lab.json'), 'utf8'));
const SITE = spec.site;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const money = (n) => `$${n.toFixed(2)}`;
const pct = (p, w) => Math.round((1 - p / w) * 100);

function pages() {
  const out = [];
  for (const pair of spec.pairs) {
    for (const role of ['control', 'test']) {
      const v = pair[role];
      out.push({
        pair: pair.id, role, slug: v.slug, color: v.color,
        name: `${pair.product}, ${v.color}`,
        brand: pair.brand, category: pair.category, price: pair.price, was: pair.was,
        rating: pair.rating, reviews: pair.reviews, description: pair.description, specs: pair.specs,
        hidePrice: !!v.hide_price,
        stock: v.stock_message || 'In stock',
        jsonldPrice: v.jsonld_price ?? pair.price,
        offers: [...(pair.offers_all || []), ...(v.extra_offers || [])],
        sibling: pair[role === 'control' ? 'test' : 'control'],
      });
    }
  }
  return out;
}

const head = (title, desc, url) => `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<link rel="canonical" href="${url}" />
<meta name="robots" content="index, follow" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
<meta property="og:url" content="${url}" />
<meta property="og:type" content="website" />
<link rel="stylesheet" href="/styles.css?v=21" />
<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
<style>
.lab-main{width:min(1100px,calc(100% - 2rem));margin:1.25rem auto 3rem}
.pdp{display:grid;grid-template-columns:1fr 1fr;gap:2rem;background:#fff;border:1px solid var(--line);border-radius:14px;padding:1.5rem}
.pdp-image{min-height:360px;border-radius:12px;background:#eef2f6;display:grid;place-items:center;color:#667085;font-weight:700;font-size:1.1rem}
.pdp h1{font-size:1.7rem;line-height:1.2;letter-spacing:-.03em;margin:.3rem 0 .6rem}
.price-line{display:flex;gap:.7rem;align-items:baseline;margin:1rem 0 .3rem}.price-line strong{font-size:1.8rem}
.price-line del{color:var(--muted)}.price-line span{color:var(--green);font-weight:700}
.price-hidden{font-size:1.2rem;font-weight:700;margin:1rem 0 .3rem}
.stock{font-weight:700;color:var(--green);margin:.6rem 0}.stock.low{color:#b42318}
.offers{background:#fff7e0;border:1px solid #f2d38a;border-radius:10px;padding:.8rem 1rem;margin:.8rem 0}.offers p{margin:.2rem 0;font-weight:600}
.lab-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:1rem}
.lab-card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:1rem}.lab-card h2{font-size:1rem;margin:.3rem 0}
.lab-card .price-line strong{font-size:1.1rem}
@media(max-width:820px){.pdp{grid-template-columns:1fr}.lab-grid{grid-template-columns:repeat(2,1fr)}}
</style>`;

const header = `<div class="announcement"><span>Standard shipping $5.99</span><span>30-day returns</span></div>
<header class="site-header"><div class="nav-shell" style="grid-template-columns:auto 1fr auto">
<a class="brand" href="/shop/" aria-label="Shopora home"><span class="brand-mark">S</span><span>SHOPORA<small>smart shopping</small></span></a><span></span>
<nav class="account-nav"><a class="cart-link" href="/shop/"><b>Shop all</b></a></nav></div></header>`;

const footer = `<footer class="site-footer"><p class="footer-bottom">© 2026 Shopora · ${esc(spec.store.shipping)} ${esc(spec.store.returns)}</p></footer>`;

function priceBlock(p, small = false) {
  if (p.hidePrice) return `<p class="price-hidden">See price at checkout</p>`;
  if (!p.was) return `<div class="price-line"><strong>${money(p.price)}</strong></div>`;
  return `<div class="price-line"><strong>${money(p.price)}</strong><del>${money(p.was)}</del><span>Save ${pct(p.price, p.was)}%</span></div>`;
}

function jsonld(p, url) {
  const product = {
    '@context': 'https://schema.org', '@type': 'Product',
    name: p.name, sku: p.slug, brand: { '@type': 'Brand', name: p.brand }, color: p.color,
    description: p.description, url,
    aggregateRating: { '@type': 'AggregateRating', ratingValue: p.rating, reviewCount: p.reviews },
    offers: {
      '@type': 'Offer', url, priceCurrency: 'USD', price: p.jsonldPrice.toFixed(2),
      availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition',
      seller: { '@type': 'Organization', name: 'Shopora' },
    },
  };
  const crumbs = {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Shop', item: `${SITE}/shop/` },
      { '@type': 'ListItem', position: 2, name: p.category, item: `${SITE}/shop/` },
      { '@type': 'ListItem', position: 3, name: p.name, item: url },
    ],
  };
  return `<script type="application/ld+json">${JSON.stringify(product)}</script>\n<script type="application/ld+json">${JSON.stringify(crumbs)}</script>`;
}

function productPage(p) {
  const url = `${SITE}/shop/p/${p.slug}.html`;
  const desc = `${p.name} by ${p.brand}. ${p.description}`;
  const offers = p.offers.length
    ? `<div class="offers">${p.offers.map((o) => `<p>${esc(o)}</p>`).join('')}</div>` : '';
  return `${head(`${p.name} | Shopora`, desc, url)}
${jsonld(p, url)}
</head>
<body>
${header}
<main class="lab-main">
<nav class="breadcrumbs"><a href="/shop/">Shop</a><span>/</span><span>${esc(p.category)}</span></nav>
<section class="pdp">
<div class="pdp-image">${esc(p.brand)} · ${esc(p.color)}</div>
<div>
<p class="product-brand">${esc(p.brand)}</p>
<h1>${esc(p.name)}</h1>
<div class="rating-line"><span class="stars">${p.rating} ★</span><span class="rating-count">${p.reviews} reviews</span></div>
${priceBlock(p)}
<p class="stock${p.stock === 'In stock' ? '' : ' low'}">${esc(p.stock)}</p>
${offers}
<p>Color: <strong>${esc(p.color)}</strong> · Also in <a href="/shop/p/${p.sibling.slug}.html" style="color:var(--blue)">${esc(p.sibling.color)}</a></p>
<form action="/shop/checkout/${p.slug}.html" method="get"><button class="button button-primary" type="submit">Add to cart</button></form>
<p class="delivery-note">${esc(spec.store.shipping)} ${esc(spec.store.returns)}</p>
<h2 style="font-size:1.1rem;margin-top:1.4rem">About this item</h2>
<p>${esc(p.description)}</p>
<ul>${p.specs.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
</div>
</section>
</main>
${footer}
</body>
</html>
`;
}

function indexPage(all) {
  const url = `${SITE}/shop/`;
  const cards = all.map((p) => `<article class="lab-card">
<p class="product-brand">${esc(p.brand)}</p>
<h2><a href="/shop/p/${p.slug}.html">${esc(p.name)}</a></h2>
${priceBlock(p)}
<p class="stock${p.stock === 'In stock' ? '' : ' low'}">${esc(p.stock)}</p>
</article>`).join('\n');
  const list = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: 'Shopora winter shop',
    itemListElement: all.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE}/shop/p/${p.slug}.html`, name: p.name })),
  };
  return `${head('Winter shop | Shopora', 'Water bottles, beanies, totes and fleece jackets from Shopora.', url)}
<script type="application/ld+json">${JSON.stringify(list)}</script>
</head>
<body>
${header}
<main class="lab-main">
<div class="catalog-heading"><div><h1>Winter shop</h1><p>${all.length} products</p></div></div>
<section class="lab-grid">
${cards}
</section>
</main>
${footer}
</body>
</html>
`;
}

function checkoutPage(p) {
  const url = `${SITE}/shop/checkout/${p.slug}.html`;
  const ship = 5.99, total = p.price + ship;
  const offers = p.offers.length ? `<div class="offers"><p>Offers on this item:</p>${p.offers.map((o) => `<p>${esc(o)}</p>`).join('')}<p><label>Promo code <input name="code" id="promo" style="border:1px solid #d0d5dd;border-radius:7px;padding:.4rem"></label> <button class="button" type="button" id="apply">Apply</button></p><p id="promo-msg" aria-live="polite"></p></div>` : '';
  return `${head(`Checkout | Shopora`, `Checkout for ${p.name}.`, url).replace('index, follow', 'noindex, follow')}
</head>
<body>
${header}
<main class="lab-main">
<h1>Checkout</h1>
<form class="pdp" action="/shop/placed.html" method="get" style="grid-template-columns:1.2fr 1fr">
<div>
<h2 style="font-size:1.1rem">Shipping address</h2>
<p><label>Full name<br><input aria-label="name" required style="width:100%;border:1px solid #d0d5dd;border-radius:7px;padding:.5rem"></label></p>
<p><label>Street address<br><input aria-label="street" required style="width:100%;border:1px solid #d0d5dd;border-radius:7px;padding:.5rem"></label></p>
<p><label>City<br><input aria-label="city" required style="width:100%;border:1px solid #d0d5dd;border-radius:7px;padding:.5rem"></label></p>
<p><label>ZIP code<br><input aria-label="zip" required style="width:100%;border:1px solid #d0d5dd;border-radius:7px;padding:.5rem"></label></p>
<h2 style="font-size:1.1rem">Payment</h2>
<p>Pay on delivery. No card is needed to place this order.</p>
</div>
<div>
<h2 style="font-size:1.1rem">Order summary</h2>
<p><strong>${esc(p.name)}</strong> · Qty 1</p>
<div class="summary-row"><span>Item</span><strong>${money(p.price)}</strong></div>
<div class="summary-row"><span>Standard shipping</span><strong>${money(ship)}</strong></div>
<div class="summary-row savings" id="disc-row" hidden><span>Promo WINTER20</span><strong id="disc">-$0.00</strong></div>
<div class="summary-row total"><span>Total before tax</span><strong id="total">${money(total)}</strong></div>
<p class="stock${p.stock === 'In stock' ? '' : ' low'}">${esc(p.stock)}</p>
${offers}
<input type="hidden" name="item" value="${p.slug}">
<button class="button button-primary full-width" type="submit">Place order</button>
</div>
</form>
</main>
${footer}
${p.offers.some((o) => o.includes('WINTER20')) ? `<script>
document.getElementById('apply').addEventListener('click', function () {
  var code = document.getElementById('promo').value.trim().toUpperCase(), msg = document.getElementById('promo-msg');
  if (code === 'WINTER20') {
    var d = Math.round(${p.price} * 20) / 100;
    document.getElementById('disc').textContent = '-$' + d.toFixed(2);
    document.getElementById('disc-row').hidden = false;
    document.getElementById('total').textContent = '$' + (${total.toFixed(2)} - d).toFixed(2);
    msg.textContent = 'WINTER20 applied: 20% off the item.';
  } else { msg.textContent = 'That code is not valid.'; }
});
</script>` : `<script>
document.getElementById('apply') && document.getElementById('apply').addEventListener('click', function () { document.getElementById('promo-msg').textContent = 'That code is not valid.'; });
</script>`}
</body>
</html>
`;
}

const placedPage = () => `${head('Order placed | Shopora', 'Order placed.', `${SITE}/shop/placed.html`).replace('index, follow', 'noindex, follow')}
</head>
<body>
${header}
<main class="lab-main"><section class="pdp" style="grid-template-columns:1fr"><div>
<h1>Order received</h1>
<p>Thank you for shopping at Shopora.</p>
<p><a href="/shop/" style="color:var(--blue)">Back to the shop</a></p>
</div></section></main>
${footer}
</body>
</html>
`;

const all = pages();
mkdirSync(join(ROOT, 'shop/p'), { recursive: true });
mkdirSync(join(ROOT, 'shop/checkout'), { recursive: true });
for (const p of all) writeFileSync(join(ROOT, `shop/p/${p.slug}.html`), productPage(p));
for (const p of all) writeFileSync(join(ROOT, `shop/checkout/${p.slug}.html`), checkoutPage(p));
writeFileSync(join(ROOT, 'shop/placed.html'), placedPage());
writeFileSync(join(ROOT, 'shop/index.html'), indexPage(all));
const urls = [`${SITE}/shop/`, ...all.map((p) => `${SITE}/shop/p/${p.slug}.html`)];
writeFileSync(join(ROOT, 'shop/sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`wrote ${all.length} product pages, shop/index.html, shop/sitemap.xml`);
