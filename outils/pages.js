#!/usr/bin/env node
// Pages pour les moteurs de recherche : une vraie page HTML par sujet (agenda, cinéma, marées, restaurants, marchés, plages,
// que faire), régénérée chaque matin à partir des mêmes données que le site, avec un bouton vers la bonne rubrique de l'app.
// Le site lui-même ne change pas. Écrit aussi sitemap.xml.
//   node outils/pages.js            (depuis la racine du dépôt)
// Les marées et les fiches des lieux viennent du code d'app.js (lignes 1 à 84 : TIDE, ACTS, calcul des marées).
var fs = require('fs'), path = require('path');
var R = path.resolve(__dirname, '..'), J = function (f) { return JSON.parse(fs.readFileSync(path.join(R, f), 'utf8')); };
var SITE = 'https://lepetitpref.fr';
var L = fs.readFileSync(path.join(R, 'app.js'), 'utf8').split('\n');
var stub = 'var document={documentElement:{},querySelector:()=>null,getElementById:()=>null,addEventListener(){}},localStorage={getItem:()=>null,setItem(){}},navigator={language:"fr",userAgent:""},window={addEventListener(){},matchMedia:()=>({matches:false})},location={hash:"",search:"",hostname:"x"},matchMedia=()=>({matches:false});';
var A = new Function(stub + L.slice(0, L.findIndex(function (x) { return /^\/\* -{10} activities -{10} \*\//.test(x); })).join('\n') + ';return {ACTS,KINDS,CATS,tidesOfDay,maxCoef};')();
var TZ = 'Europe/Paris', DJ = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
var auj = new Date().toLocaleDateString('sv-SE', { timeZone: TZ });
var plus = function (j, n) { var d = new Date(j + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
var jourL = function (j) { return new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }); };
var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
var esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
// décalage horaire de Paris ce jour-là (+01:00 l'hiver, +02:00 l'été), pour les dates lues par Google
var decal = function (j) { var p = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, timeZoneName: 'shortOffset' }).formatToParts(new Date(j + 'T12:00:00Z')).find(function (x) { return x.type === 'timeZoneName'; }).value.replace('GMT', ''); var m = p.match(/([+-])(\d+)(?::(\d+))?/); return m ? m[1] + ('0' + m[2]).slice(-2) + ':' + (m[3] || '00') : '+00:00'; };
var heure = function (ms) { return new Date(ms).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: TZ }).replace(':', 'h'); };
var majTxt = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ });
var PAGES = [], ETATF = path.join(__dirname, 'pages-etat.json'), ETAT = {};
try { ETAT = JSON.parse(fs.readFileSync(ETATF, 'utf8')); } catch (x) {}
var empreinte = function (t) { return require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 16); };
var CP = { 'Préfailles': '44770', 'La Plaine-sur-Mer': '44770', 'Pornic': '44210', 'Saint-Michel-Chef-Chef': '44730', 'Saint-Brevin-les-Pins': '44250', 'Chauvé': '44320', 'La Bernerie-en-Retz': '44760', 'Les Moutiers-en-Retz': '44760', 'Villeneuve-en-Retz': '44580', 'Chaumes-en-Retz': '44320', 'Saint-Père-en-Retz': '44320', 'Saint-Hilaire-de-Chaléons': '44680', 'Sainte-Pazanne': '44680', 'Corsept': '44560', 'Saint-Viaud': '44320', 'Vue': '44640', 'Paimbœuf': '44560' };

var ICI = { 'Pornic': 'pornic', 'Saint-Brevin-les-Pins': 'brevin', 'La Bernerie-en-Retz': 'bernerie', 'Saint-Michel-Chef-Chef': 'tharon' };
function page(o) {
  var ici = o.ici !== undefined ? o.ici : (ICI[o.ville] || ''), typ = (o.cle || o.chemin.split('/')[0]).replace(/[^a-z-]/g, '').slice(0, 24), lien = function (h) { var q = String(h).split('#'), a = q[0].replace(/^\?/, ''); if (ici && !/(^|&)ici=/.test(a)) a = 'ici=' + ici + (a ? '&' + a : ''); return '/?' + (a ? a + '&' : '') + 'via=g-' + typ + '#' + (q[1] || 'sejour'); };
  LIEN = lien;
  var ville = o.ville || 'Préfailles', rub = /^cinema/.test(o.chemin) ? 'cine' : /^(marees|plages)/.test(o.chemin) ? 'mer' : /^(restaurants|marches)/.test(o.chemin) ? 'food' : 'act';
  // o : chemin, titre, desc, h1, intro, corps, app (hash), ld (objets JSON-LD)
  var url = SITE + '/' + o.chemin + '/', emp = empreinte(o.titre + o.corps + JSON.stringify(o.ld || []).replace(/"startDate[^,]*,/g, ''));
  var et = ETAT[o.chemin] || {}; if (et.e !== emp) et = { e: emp, j: auj }; ETAT[o.chemin] = et;
  var majP = new Date(et.j + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  var autres = PAGES_LIENS.filter(function (p) { return p[0] !== o.chemin; }).map(function (p) { return '<a href="/' + p[0] + '/">' + esc(p[1]) + '</a>'; }).join(' · ');
  var ld = [{ '@context': 'https://schema.org', '@type': 'WebPage', name: o.h1, url: url, description: o.desc, inLanguage: 'fr', dateModified: et.j, isPartOf: { '@type': 'WebSite', name: 'Le Petit Préf', url: SITE + '/' } }, { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Le Petit Préf', item: SITE + '/' }, ].concat(o.parent ? [{ '@type': 'ListItem', position: 2, name: o.parent[1], item: SITE + '/' + o.parent[0] + '/' }, { '@type': 'ListItem', position: 3, name: o.h1, item: url }] : [{ '@type': 'ListItem', position: 2, name: o.h1, item: url }]) }].concat(o.ld || []);
  var html = '<!doctype html>\n<html lang="fr">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    '<title>' + esc(o.titre) + '</title>\n<meta name="description" content="' + esc(o.desc) + '">\n<link rel="canonical" href="' + url + '">\n' +
    '<meta property="article:modified_time" content="' + et.j + '">\n<meta property="og:title" content="' + esc(o.titre) + '">\n<meta property="og:description" content="' + esc(o.desc) + '">\n<meta property="og:url" content="' + url + '">\n<meta property="og:type" content="website">\n<meta property="og:site_name" content="Le Petit Préf">\n<meta property="og:image" content="' + esc(o.image || SITE + '/images/partage.jpg?v=5') + '">\n' + (o.tete || '') +
    '<meta name="theme-color" content="#f6f6f3" media="(prefers-color-scheme: light)">\n<meta name="theme-color" content="#121317" media="(prefers-color-scheme: dark)">\n<link rel="icon" href="/icons/icon-192.png" type="image/png">\n<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">\n<link rel="manifest" href="/manifest.webmanifest">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Le Petit Préf">\n' +
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600&family=Newsreader:opsz,wght@6..72,400;6..72,500&display=swap">\n' +
    '<style>' + CSS + '</style>\n' + ld.map(function (x) { return '<script type="application/ld+json">' + JSON.stringify(x).replace(/</g, '\\u003c') + '</script>'; }).join('\n') + '\n</head>\n<body class="r-' + rub + '">\n' +
    '<header class="top"><a class="marque" href="/" data-o="marque"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2.5 14.5c2.2-4.6 6.3-6.6 10.4-5.6-2.6.3-4.4 2-4.4 4.2 0 2.6 2.5 3.9 5.5 3.9 3.2 0 5.6-1.3 7.5-3.4"/></svg><span>Le <em>Petit Préf</em></span></a><a class="ouvrir" data-o="entete" href="' + lien(o.app) + '">Ouvrir l\'app</a></header>\n' + onglets(rub, o) + '<main>\n' +
    '<nav class="fil"><a href="/">Accueil</a> › ' + (o.parent ? '<a href="/' + o.parent[0] + '/">' + esc(o.parent[1]) + '</a> › ' : '') + esc(o.h1) + '</nav>\n' + tete(o, ville, rub) + (o.haut || '') +
    '<p class="cta"><a class="btn" data-o="haut" href="' + lien(o.app) + '">' + esc(o.bouton || 'Voir dans Le Petit Préf') + ' →</a><small class="promesse"><span>✓ Gratuit</span><span>✓ Sans compte</span><span>✓ Sans pub</span><span>✓ Pas d\'App Store</span></small></p>\n' + blocs(couper(avecEncart(o.corps, o.app, ville, o.encartFin), o.app)) + '\n' +
    '<p class="maj">Vérifié chaque matin (dernière modification le ' + esc(majP) + '). Le Petit Préf, carnet gratuit et sans publicité de Préfailles et des alentours : les informations viennent des communes, des offices de tourisme, des cinémas et des associations, qui restent la référence.</p>\n' +
    '<nav class="autres"><b>Aussi sur Le Petit Préf :</b> ' + autres + '</nav>\n</main>\n' + '<div class="barre" hidden><img src="/icons/icon-192.png" width="32" height="32" alt=""><span><b>Le Petit Préf</b><small>gratuit, sans compte</small></span><a class="btn" data-o="barre" href="' + lien(o.app) + '">Ouvrir l\'app</a></div>\n' + "<script>(function(){if(!/(^|\\.)lepetitpref\\.fr$/.test(location.hostname))return;try{if(localStorage.getItem('pp-editeur')==='1'||navigator.webdriver||/bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview/i.test(navigator.userAgent||''))return;}catch(e){return;}\nvar U='https://compteur.square-brook-9d65.workers.dev/hit?n=1&i=0&k=',j=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Paris'}),P='" + (o.cle || o.chemin) + "',ok=0;\nfunction h(k){try{fetch(U+encodeURIComponent('quiz-pp-'+k),{method:'POST',cache:'no-store',keepalive:true}).catch(function(){});}catch(e){}}\nh('seo-brut-'+j);function go(){if(ok)return;ok=1;var r=document.referrer||'';h('seo-'+j);h('seo');h('seo-'+P+'-'+j);h('seo-source-'+(/google|bing|qwant|duckduckgo|ecosia|yahoo|yandex/i.test(r)?'moteur':r&&r.indexOf(location.hostname)<0?'site':'direct')+'-'+j);}\n['pointerdown','touchstart','keydown','wheel','scroll'].forEach(function(e){addEventListener(e,go,{once:true,passive:true});});setTimeout(go,10000);\ndocument.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a.btn,a.ouvrir,a.btn2');if(a&&a.getAttribute('href').charAt(0)==='/'){go();h('seo-vers-app-'+j);h('seo-vers-app-'+(a.getAttribute('data-o')||'autre')+'-'+j);}},true);\nwindow.ppH=function(k){go();h(k+'-'+j);};})();</script>" + INSTALL_JS + "" + '\n</body>\n</html>\n';
  fs.mkdirSync(path.join(R, o.chemin), { recursive: true });
  fs.writeFileSync(path.join(R, o.chemin, 'index.html'), html);
  PAGES.push(o.chemin);
}
var CSS = ':root{--bg:#f6f6f3;--card:#fff;--ink:#1c1d22;--muted:#5d6068;--line:#e4e3de;--accent:#1d5b86}' +
  '@media (prefers-color-scheme:dark){:root{--bg:#121317;--card:#1b1c21;--ink:#ecece7;--muted:#a1a3ab;--line:#2c2e35;--accent:#5c9bd0}}' +
  'body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Inter Tight",-apple-system,system-ui,sans-serif}' +
  '.top{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line);background:var(--card)}' +
  '.marque{font:500 22px "Newsreader",Georgia,serif;color:var(--ink);text-decoration:none}.ouvrir{color:var(--accent);font-weight:600;text-decoration:none;min-height:44px;display:flex;align-items:center}' +
  'main{max-width:760px;margin:0 auto;padding:16px}h1{font:500 30px/1.15 "Newsreader",Georgia,serif;margin:8px 0}h2{font:500 22px/1.2 "Newsreader",Georgia,serif;margin:24px 0 8px}' +
  '.fil{font-size:14px;color:var(--muted)}.fil a{color:var(--muted)}.intro{color:var(--muted)}' +
  '.btn{display:inline-flex;align-items:center;min-height:48px;padding:0 18px;border-radius:12px;background:var(--accent);color:#fff;font-weight:600;text-decoration:none}' +
  '.liste{list-style:none;padding:0;margin:0;background:var(--card);border:1px solid var(--line);border-radius:12px}' +
  '.liste li{padding:12px 14px;border-bottom:1px solid var(--line)}.liste li:last-child{border-bottom:0}' +
  '.liste b{display:block}.liste small{display:block;color:var(--muted);font-size:14px}' +
  'table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:12px;font-variant-numeric:tabular-nums}' +
  'th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);font-size:15px}th{color:var(--muted);font-weight:500;font-size:14px}' +
  'h3{font-size:17px;font-weight:600;margin:16px 0 4px}.fiche{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:4px 14px;margin:12px 0}.fiche p{margin:10px 0}.liste b a{color:var(--ink)}' +
  '.maj{color:var(--muted);font-size:14px;margin-top:28px}.autres{font-size:15px;margin:16px 0 32px;line-height:2}.autres a{color:var(--accent)}a{color:var(--accent)}' +
  '.marque{display:flex;align-items:center;gap:9px;font:500 22px/1.05 "Newsreader",Georgia,serif;color:var(--ink);text-decoration:none}.marque em{font-style:normal;color:var(--accent)}.marque svg{width:30px;height:30px;flex:none;fill:none;stroke:var(--accent);stroke-width:2.4;stroke-linecap:round}' +
  '.marque small{display:block;font:400 13px/1.3 "Inter Tight",system-ui,sans-serif;color:var(--muted);margin-top:2px}.ouvrir{min-height:40px!important;padding:0 14px;border-radius:20px;border:1.5px solid var(--accent);font-size:15px;white-space:nowrap}' +
  '.r-act{--rub:#4a4f9a}.r-cine{--rub:#8a3d6b}.r-mer{--rub:#1d5b86}.r-food{--rub:#a0522d}@media (prefers-color-scheme:dark){.r-act{--rub:#a6aad8}.r-cine{--rub:#cda5bb}.r-mer{--rub:#5c9bd0}.r-food{--rub:#d6ab8c}}' +
  '.sur{font:600 12px/1.2 "Inter Tight",system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--accent);margin:0}' +
  '.liste,.fiche{border-left:4px solid var(--rub)!important}h2::before{content:"";display:inline-block;width:18px;height:3px;border-radius:2px;background:var(--rub);vertical-align:middle;margin:0 8px 4px 0}.encart h2::before{display:none}' +
  '.top{position:sticky;top:0;z-index:8;height:56px;box-sizing:border-box;padding:0 12px 0 16px;border:0;background:var(--bg)}.marque{font-size:21px}.marque svg{width:30px;height:30px}' +
  '.tabs{position:sticky;top:56px;z-index:7;display:flex;gap:18px;overflow-x:auto;scrollbar-width:none;padding:0 16px;background:var(--bg);border-bottom:1px solid var(--line)}.tabs::-webkit-scrollbar{display:none}' +
  '.tabs a{flex:none;display:flex;align-items:center;min-height:46px;color:var(--muted);text-decoration:none;font-size:16px;border-bottom:2px solid transparent}.tabs a.on{color:var(--ink);font-weight:500;border-bottom-color:var(--accent)}' +
  '.rtitre{font:500 40px/1.1 "Newsreader",Georgia,serif;margin:14px 0 12px}.seg{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding:4px;background:#e6e6e2;border-radius:14px;margin:0 0 18px}.seg::-webkit-scrollbar{display:none}' +
  '.seg a{flex:1 0 auto;display:flex;align-items:center;justify-content:center;min-height:44px;padding:0 12px;border-radius:11px;color:var(--ink);font-weight:600;text-decoration:none;font-size:15px}.seg a.on{background:var(--accent);color:#fff}@media (prefers-color-scheme:dark){.seg{background:#24262c}}' +
  'h1{font-size:28px;margin:6px 0 6px}.fil{margin-top:2px}.liste,.fiche{border-radius:16px!important}' +
  '.fiche.ev{display:flex;gap:14px;padding:14px 16px}.fiche.ev .fc{flex:1;min-width:0}.fiche.ev .fc p:first-child{margin-top:0}.dl{flex:none;width:44px;text-align:center;color:var(--accent);line-height:1.1;padding-top:2px}.dl b{display:block;font-size:26px;font-weight:600}.dl small{display:block;font-size:14px}' +
  '.d-tr{background:#2f7d6d}.d-pra{background:#b03a48}' +
  '.blk{background:var(--card);border:1px solid var(--line);border-left:4px solid var(--rub);border-radius:16px;overflow:hidden;margin:18px 0}.blk>h2{margin:0;padding:11px 14px;font-size:20px;background:color-mix(in srgb,var(--rub) 12%,var(--card))}.blk>h2::before{display:none}.blk .liste,.blk table{border:0!important;border-radius:0!important;margin:0}' +
  '.liste b a{text-decoration:none}.liste li{position:relative}.liste li:has(b a){padding-right:34px}.liste li:has(b a)::after{content:"›";position:absolute;right:14px;top:12px;font-size:22px;color:var(--muted)}.liste small+small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.liste b{font-size:17px;line-height:1.3}' +
  'h2::before{display:none}' +
  '.phone{width:124px;flex:none;border:5px solid #1c1d22;border-radius:22px;background:#f6f6f3;color:#1c1d22;padding:8px 7px 10px;box-shadow:0 8px 24px rgba(0,0,0,.18);transform:rotate(3deg);font-size:9px;line-height:1.3;margin:4px 2px 0 0}' +
  '.ph-top{display:flex;align-items:center;gap:3px;font:500 10px "Newsreader",Georgia,serif}.ph-top em{font-style:normal;color:#1d5b86}.ph-top svg{width:13px;height:13px;fill:none;stroke:#1d5b86;stroke-width:2.6;stroke-linecap:round}' +
  '.ph-t{font:500 15px/1.1 "Newsreader",Georgia,serif;margin:7px 0 0!important}.ph-d{color:#5d6068;margin:0 0 5px!important;font-size:8.5px}.ph-c{background:#fff;border:1px solid #e4e3de;border-left:3px solid #4a4f9a;border-radius:7px;padding:4px 5px;margin-top:4px}.ph-c p{margin:2px 0!important;display:flex;gap:4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.ph-c p span{color:#5d6068;flex:none}' +
  '.ph-c.sky{background:#e6f1f6;border-left-color:#1d5b86;display:flex;justify-content:space-between}.ph-c.cine{border-left-color:#8a3d6b}' +
  '.liste li.ev{display:grid;grid-template-columns:3.4em 1fr;column-gap:10px}.liste .h{color:var(--muted);font-variant-numeric:tabular-nums;font-size:15px;padding-top:2px}' +
  '.liste details summary{color:var(--accent);font-size:14px;min-height:44px;display:flex;align-items:center;cursor:pointer}.liste details small{display:block}' +
  'td small{color:var(--muted);font-size:13px;margin-left:4px;white-space:nowrap}td:first-child{white-space:nowrap;line-height:1.35}td{padding:10px 8px!important;vertical-align:top}thead th{background:#e4eef5!important}.co{display:inline-block;min-width:34px;text-align:center;padding:3px 6px;border-radius:8px;background:#e4eef5;color:var(--accent);font-weight:600}@media (prefers-color-scheme:dark){thead th{background:#1a2a36!important}.co{background:#1a2a36;color:#8fc0e6}}' +
  '.suite{margin:0;padding:10px 14px;border-top:1px solid var(--line)}.btn2{display:inline-flex;align-items:center;min-height:44px;font-weight:600;color:var(--accent);text-decoration:none}details.plus{padding:0 0 6px}details.plus>summary{padding:0 14px;min-height:44px;display:flex;align-items:center;color:var(--muted);font-size:14px;cursor:pointer}details.plus .liste{border:0!important;margin:0}' +
  '.alerte{background:#fff4e0;border:1px solid #f0d49a;border-radius:12px;padding:10px 14px;font-size:15px}@media (prefers-color-scheme:dark){.alerte{background:#3a2e17;border-color:#6b5426}}' +
  '.cta{margin:14px 0}.cta small.promesse{display:flex;flex-wrap:wrap;gap:4px 12px;color:var(--muted);font-size:13px;margin-top:8px}' +
  '.barre{position:fixed;left:0;right:0;bottom:0;display:flex;align-items:center;gap:10px;padding:8px 14px calc(8px + env(safe-area-inset-bottom));background:var(--card);border-top:1px solid var(--line);box-shadow:0 -4px 16px rgba(0,0,0,.06);z-index:9}.barre[hidden]{display:none}.barre img{border-radius:8px}.barre span{flex:1;line-height:1.2}.barre small{display:block;color:var(--muted);font-size:13px}.barre .btn{min-height:44px;padding:0 14px}body.a-barre{padding-bottom:72px}' +
  '.encart{background:linear-gradient(135deg,#e8f1f7,var(--card) 70%);border:1px solid var(--line);border-radius:16px;padding:16px;margin:24px 0;overflow:hidden}@media (prefers-color-scheme:dark){.encart{background:linear-gradient(135deg,#1a2a36,var(--card) 70%)}}' +
  '.enc-t{display:flex;gap:12px;align-items:flex-start}.enc-t>div{flex:1}.encart h2{margin:4px 0 10px;font-size:23px}.encart .sur{color:var(--accent)}.enc-img{width:112px;height:auto;flex:none;border:5px solid #1c1d22;border-radius:20px;box-shadow:0 8px 24px rgba(0,0,0,.18);transform:rotate(3deg);margin:4px 2px 0 0}' +
  '.enc-l{list-style:none;padding:0;margin:0}.enc-l li{display:flex;gap:9px;align-items:baseline;margin:6px 0;font-size:15px;line-height:1.35}.enc-l i{width:9px;height:9px;border-radius:50%;flex:none;transform:translateY(-1px)}.d-mer{background:#1d5b86}.d-act{background:#4a4f9a}.d-food{background:#a0522d}' +
  '.enc-b{display:flex;flex-direction:column;align-items:flex-start;gap:4px;margin:14px 0 4px}.enc-b .btn{width:100%;justify-content:center;box-sizing:border-box}.enc-o{min-height:44px;display:flex;align-items:center;font-weight:600;text-decoration:none}.enc-n{font-size:13px;color:var(--muted);margin:0}' +
  '.ics{display:inline-flex;align-items:center;min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-weight:600;text-decoration:none;margin:4px 0 8px}';
// Encadré « dans votre poche » : capture de l'app, trois promesses, bouton d'installation
var POCHE = { 'Préfailles': 'Préfailles', 'La Plaine-sur-Mer': 'La Plaine', 'Pornic': 'Pornic', 'Saint-Brevin-les-Pins': 'Saint-Brevin', 'Saint-Michel-Chef-Chef': 'Saint-Michel', 'La Bernerie-en-Retz': 'La Bernerie', 'Les Moutiers-en-Retz': 'Les Moutiers' };
var MINI = null, mini = function () {
  if (MINI) return MINI;
  var T = A.tidesOfDay(auj), bm = T.filter(function (e) { return e.k === 'BM'; })[0], c = A.maxCoef(auj), ci = J('donnees/cinema.json').filter(function (x) { return x.date === auj; });
  var ev = EV.filter(function (e) { return e.date <= auj && (e.end || e.date) >= auj && PROCHE.indexOf(e.town) >= 0; }).sort(function (a, b) { return (a.time || '99').localeCompare(b.time || '99'); }).slice(0, 3);
  var d = new Date(auj + 'T12:00:00Z');
  MINI = '<div class="phone" aria-hidden="true"><div class="ph-top"><svg viewBox="0 0 24 24"><path d="M2.5 14.5c2.2-4.6 6.3-6.6 10.4-5.6-2.6.3-4.4 2-4.4 4.2 0 2.6 2.5 3.9 5.5 3.9 3.2 0 5.6-1.3 7.5-3.4"/></svg>Le <em>Petit Préf</em></div>' +
    '<p class="ph-t">Aujourd\'hui</p><p class="ph-d">' + esc(cap(jourL(auj))) + '</p>' +
    (bm ? '<div class="ph-c sky"><b>Basse mer ' + heure(bm.ms) + '</b>' + (c ? '<span>coef. ' + c + '</span>' : '') + '</div>' : '') +
    '<div class="ph-c">' + (ev.length ? ev.map(function (e) { return '<p><span>' + esc(e.time ? e.time.replace(/[–-].*/, '') : '·') + '</span>' + esc(e.title) + '</p>'; }).join('') : '<p>Les sorties du jour</p>') + '</div>' +
    (ci.length ? '<div class="ph-c cine"><b>' + Object.keys(ci.reduce(function (o, x) { o[x.film] = 1; return o; }, {})).length + ' films au cinéma</b></div>' : '') + '</div>';
  return MINI;
};
var ENCART = function (app, ville) { return '<aside class="encart"><div class="enc-t"><div><p class="sur">L\'app gratuite</p><h2>' + (POCHE[ville] ? 'Tout ' + esc(POCHE[ville]) + ' dans votre poche' : 'Le Petit Préf dans votre poche') + '</h2>' +
  '<ul class="enc-l"><li><i class="d-act"></i>Agenda, activités, cinéma</li><li><i class="d-mer"></i>Marées, météo, spots de glisse</li><li><i class="d-food"></i>Restos, bars, marchés</li><li><i class="d-tr"></i>Cars et trains</li><li><i class="d-pra"></i>Pharmacie de garde, poubelles</li></ul></div>' + mini() + '</div>' +
  '<p class="enc-b"><a class="btn" data-o="encart" href="' + LIEN(app) + '">Ouvrir l\'app →</a><a class="enc-o" data-o="installer" href="/?ouvrir=installer" data-inst>L\'ajouter à mon écran d\'accueil (gratuit, 10 s)</a></p>' +
  '<p class="enc-n">Mise à jour chaque matin. Gratuite, sans pub, sans compte. Pas d\'App Store : elle s\'ouvre dans votre navigateur.</p></aside>\n'; };
// Même allure que l'app : onglets du haut, titre de la rubrique, barre de sous-rubriques, puis le sujet de la page
var ONG = [['Accueil', '#sejour', 'home'], ['À faire', '#agenda', 'act'], ['Mer', '#mer', 'mer'], ['Restos', '#manger', 'food'], ['Transports', '#venir', 'tr'], ['Pratique', '#pratique', 'pra']];
var onglet = function (rub, o) { return o.cle === undefined && /^(pornic|saint-brevin|la-bernerie|la-plaine-sur-mer|saint-michel-chef-chef|les-moutiers)$/.test(o.chemin) ? 'home' : rub === 'cine' ? 'act' : rub; };
var onglets = function (rub, o) { var k = onglet(rub, o); return '<nav class="tabs" aria-label="Rubriques de l\'app">' + ONG.map(function (t) { return '<a data-o="onglet" href="' + LIEN(t[1]) + '"' + (t[2] === k ? ' class="on" aria-current="page"' : '') + '>' + t[0] + '</a>'; }).join('') + '</nav>\n'; };
var SEG = { act: [['Agenda', '#agenda'], ['Activités', '#activites'], ['Ciné', '#cine'], ['Soirées', '#soirees']], mer: [['Marées et météo', '#mer'], ['Spots', '#spots'], ['Naviguer', '#naviguer'], ['Pêche à pied', '#peche']], food: [['Tout', '#manger'], ['Marchés', '#manger'], ['Bars', '#manger'], ['Produits', '#manger']] };
var TITRE = { act: 'À faire', mer: 'La mer', food: 'Restos', home: 'Accueil' };
var tete = function (o, ville, rub) {
  var k = onglet(rub, o), seg = SEG[k], actif = rub === 'cine' ? 'Ciné' : o.chemin === 'que-faire' ? 'Activités' : o.chemin === 'marches' ? 'Marchés' : o.chemin === 'restaurants' ? 'Tout' : k === 'act' ? 'Agenda' : k === 'mer' ? 'Marées et météo' : '';
  return '<p class="rtitre">' + esc(k === 'home' ? (POCHE[ville] || ville) : TITRE[k]) + '</p>\n' +
    (seg ? '<nav class="seg">' + seg.map(function (x) { return '<a data-o="seg" href="' + LIEN(x[1]) + '"' + (x[0] === actif ? ' class="on"' : '') + '>' + x[0] + '</a>'; }).join('') + '</nav>\n' : '') +
    '<h1>' + esc(o.h1) + '</h1>\n<p class="intro">' + o.intro + '</p>\n';
};
var couper = function (c, app) { return c.replace(/<ul class="liste">([\s\S]*?)<\/ul>/g, function (m, inn) { var L = inn.split(/(?=<li[ >])/).filter(function (x) { return x.trim(); }); if (L.length <= 10) return m; var r = L.length - 8;
  return '<ul class="liste">' + L.slice(0, 8).join('') + '</ul><p class="suite"><a class="btn2" data-o="suite" href="' + LIEN(app) + '">Voir les ' + r + ' autres dans l\'app →</a></p><details class="plus"><summary>ou les afficher ici</summary><ul class="liste">' + L.slice(8).join('') + '</ul></details><!--/plus-->'; }); };
var blocs = function (c) { return c.replace(/<h2>([^<]*(?:<[^h\/][^>]*>[^<]*<\/[^>]+>[^<]*)*)<\/h2>\s*(<ul class="liste">[\s\S]*?<\/ul>(?:<p class="suite">[\s\S]*?<!--\/plus-->)?|<table[\s\S]*?<\/table>)/g, '<section class="blk"><h2>$1</h2>$2</section>'); };
var LIEN = function (h) { return '/' + h; };
var avecEncart = function (corps, app, ville, fin) { if (fin) return corps + '\n' + ENCART(app, ville); var i1 = corps.indexOf('<h2'), i = corps.indexOf('<h2', i1 + 3); if (i < 0) i = i1; return i > 0 ? corps.slice(0, i) + ENCART(app, ville) + corps.slice(i) : corps + '\n' + ENCART(app, ville); };
// Installation : vraie fenêtre sur Android (même manifeste que l'app) ; ailleurs (iPhone…) la page Installer de l'app, qui montre les gestes en images
var INSTALL_JS = "<script>(function(){var P=null,ua=navigator.userAgent||'',inst=matchMedia('(display-mode: standalone)').matches||navigator.standalone;\n" +
  "if('serviceWorker' in navigator&&/(^|\\.)lepetitpref\\.fr$/.test(location.hostname))navigator.serviceWorker.register('/sw.js').catch(function(){});\n" +
  "addEventListener('beforeinstallprompt',function(e){e.preventDefault();P=e;});\n" +
  "document.querySelectorAll('[data-inst]').forEach(function(b){if(inst){b.remove();return;}b.addEventListener('click',function(e){var w=window.ppH||function(){};if(P){e.preventDefault();e.stopPropagation();w('seo-install-fenetre');P.prompt();P.userChoice.then(function(c){w('seo-install-'+(c.outcome==='accepted'?'accepte':'annule'));P=null;});}},true);});\n" +
  "var bar=document.querySelector('.barre'),cta=document.querySelector('.cta'),enc=document.querySelector('.encart'),vu={};if(bar&&cta&&'IntersectionObserver' in window){var io=new IntersectionObserver(function(L){L.forEach(function(x){vu[x.target===cta?'c':'e']=x.isIntersecting;});var montre=vu.c===false&&!vu.e;bar.hidden=!montre;document.body.classList.toggle('a-barre',montre);});io.observe(cta);if(enc)io.observe(enc);}})();</script>";
var PAGES_LIENS = [['ce-week-end', 'Ce week-end à Préfailles'], ['pornic', 'Que faire à Pornic'], ['saint-brevin', 'Que faire à Saint-Brevin'], ['la-bernerie', 'Que faire à La Bernerie'], ['agenda', 'Agenda de Préfailles et Pornic'], ['cinema', 'Cinéma à Préfailles et Pornic'], ['marees', 'Marées à Préfailles'], ['marees/la-plaine-sur-mer', 'Marées à La Plaine-sur-Mer'], ['marees/pornic', 'Marées à Pornic'], ['restaurants', 'Restaurants à Préfailles'], ['marches', 'Marchés de Pornic et alentours'], ['plages', 'Plages de Préfailles'], ['que-faire', 'Que faire à Préfailles']];

// ---------- Agenda ----------
var EV = J('donnees/events.json').filter(function (e) { return (e.end || e.date) >= auj && e.date <= plus(auj, 30); });
var jours14 = []; for (var i = 0; i < 14; i++) jours14.push(plus(auj, i));
var PROCHE = ['Préfailles', 'La Plaine-sur-Mer', 'Pornic', 'Saint-Michel-Chef-Chef'];
var evDuJour = function (j) { return EV.filter(function (e) { return e.date <= j && (e.end || e.date) >= j && (!e.days || e.days.indexOf(new Date(j + 'T12:00:00Z').getUTCDay()) >= 0); }); };
var evUrl = function (e) { return /^[a-z0-9-]+$/.test(e.id) ? '/evenement/' + e.id + '/' : ''; };
var hDeb = function (t) { return String(t || '').split(/[–-]/)[0].trim(); };
var evLi = function (e) { return '<li class="ev" id="ev-' + esc(e.id) + '"><span class="h">' + esc(hDeb(e.time)) + '</span><div><b>' + (evUrl(e) ? '<a href="' + evUrl(e) + '">' + esc(e.title) + '</a>' : esc(e.title)) + '</b><small>' + esc([/[–-]/.test(e.time || '') ? 'jusqu\'à ' + String(e.time).split(/[–-]/)[1].trim() : '', e.place, e.town].filter(Boolean).join(' · ')) + '</small>' + (e.desc ? '<small>' + esc(e.desc) + '</small>' : '') + '</div></li>'; };
var corpsAg = '';
jours14.forEach(function (j) {
  var L = evDuJour(j).filter(function (e) { return !e.end || e.date === j; }); // les expos sur plusieurs jours seulement le 1er jour
  if (!L.length) return;
  L.sort(function (a, b) { return (a.town === 'Préfailles' ? 0 : 1) - (b.town === 'Préfailles' ? 0 : 1) || String(a.time).localeCompare(String(b.time)); });
  corpsAg += '<h2>' + esc(cap(jourL(j))) + '</h2>\n<ul class="liste">' + L.map(evLi).join('') + '</ul>\n';
});
var enCours = EV.filter(function (e) { return e.end && e.date < auj && PROCHE.indexOf(e.town) >= 0; });
if (enCours.length) corpsAg = '<h2>En ce moment</h2>\n<ul class="liste">' + enCours.slice(0, 10).map(evLi).join('') + '</ul>\n' + corpsAg;
var aPref = EV.filter(function (e) { return e.town === 'Préfailles' && e.date <= plus(auj, 7); });
corpsAg = '<h2>À Préfailles cette semaine</h2>\n' + (aPref.length ? '<ul class="liste">' + aPref.map(function (e) { return '<li><b>' + esc(e.title) + '</b><small>' + esc([cap(jourL(e.date > auj ? e.date : auj)), e.time, e.place].filter(Boolean).join(' · ')) + '</small></li>'; }).join('') + '</ul>' : '<p>Rien d\'annoncé à Préfailles même cette semaine : voici ce qui se passe autour.</p>') + '\n' + corpsAg;
var nAg = EV.filter(function (e) { return e.date <= plus(auj, 13); }).length;
var ldEv = EV.filter(function (e) { return e.date >= auj && e.date <= plus(auj, 13) && e.place && e.place !== e.town && CP[e.town]; }).slice(0, 60).map(function (e) {
  var o = { '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.date + (/^\d{1,2}h/.test(e.time || '') ? 'T' + e.time.replace(/^(\d{1,2})h(\d{2})?.*$/, function (m, h, mi) { return ('0' + h).slice(-2) + ':' + (mi || '00'); }) + ':00' + decal(e.date) : ''),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', eventStatus: 'https://schema.org/EventScheduled',
    location: { '@type': 'Place', name: e.place, address: { '@type': 'PostalAddress', streetAddress: e.place, postalCode: CP[e.town], addressLocality: e.town, addressRegion: 'Loire-Atlantique', addressCountry: 'FR' } }, image: SITE + '/images/partage.jpg', url: SITE + '/evenement/' + e.id + '/' };
  if (e.end) o.endDate = e.end; if (e.desc) o.description = e.desc; if (e.url) o.sameAs = e.url;
  if (e.org) o.organizer = { '@type': 'Organization', name: e.org };
  if (e.free) { o.isAccessibleForFree = true; o.offers = { '@type': 'Offer', price: 0, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: SITE + '/agenda/' }; }
  return o;
});
var dCourt = function (j) { return new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }); };
var dSans = function (j) { return String(new Date(j + 'T12:00:00Z').getUTCDate()); };
var plage14 = (auj.slice(0, 7) === plus(auj, 13).slice(0, 7) ? dSans(auj) : dCourt(auj)) + ' au ' + dCourt(plus(auj, 13));
var nAuj = evDuJour(auj).length, nPrefS = aPref.length;
corpsAg += '<h2>Questions fréquentes</h2>\n<h3>Que faire aujourd\'hui à Préfailles et autour ?</h3>\n<p>' + (nAuj ? nAuj + ' rendez-vous sont annoncés aujourd\'hui (' + esc(jourL(auj)) + ') à Préfailles et autour : ils sont en tête de cette page, jour par jour.' : 'Aucun rendez-vous n\'est annoncé aujourd\'hui : voici les jours suivants.') + '</p>\n<h3>Y a-t-il quelque chose à Préfailles même cette semaine ?</h3>\n<p>' + (nPrefS ? nPrefS + ' rendez-vous à Préfailles d\'ici 7 jours, listés en haut de la page.' : 'Rien d\'annoncé à Préfailles même cette semaine ; les communes voisines (La Plaine-sur-Mer, Pornic) sont à quelques minutes.') + '</p>\n';
page({ chemin: 'agenda', titre: 'Agenda Préfailles, Pornic : que faire du ' + plage14 + ' ?', h1: 'Agenda de Préfailles et des alentours',
  desc: 'Concerts, spectacles, marchés de Noël, lotos, vide-greniers, sorties en famille : l\'agenda des 14 prochains jours à Préfailles, Pornic, La Plaine-sur-Mer, Saint-Brevin et autour, mis à jour chaque matin.',
  intro: 'Les sorties des 14 prochains jours à Préfailles et autour (Pornic, La Plaine-sur-Mer, Saint-Michel-Chef-Chef, Saint-Brevin, La Bernerie…), reprises chaque matin des sites des communes, de l\'office de tourisme et des associations : ' + nAg + ' rendez-vous. La suite, les filtres par jour et par distance sont dans l\'app.',
  corps: corpsAg, app: '#agenda', bouton: 'Voir l\'agenda avec les filtres', ld: ldEv });

// ---------- Une page par événement (/evenement/<id>/) : 60 prochains jours ----------
var EVP = J('donnees/events.json').filter(function (e) { return (e.end || e.date) >= auj && e.date <= plus(auj, 60) && /^[a-z0-9-]+$/.test(e.id); });
var heureLD = function (e) { var m = /^(\d{1,2})h(\d{2})?/.exec(e.time || ''); return e.date + (m ? 'T' + ('0' + m[1]).slice(-2) + ':' + (m[2] || '00') + ':00' + decal(e.date) : ''); };
var ldEvent = function (e, url) {
  var o = { '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: heureLD(e), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: { '@type': 'Place', name: e.place || e.town, address: { '@type': 'PostalAddress', streetAddress: e.place || e.town, postalCode: CP[e.town] || '', addressLocality: e.town, addressRegion: 'Loire-Atlantique', addressCountry: 'FR' } }, image: SITE + '/images/partage.jpg', url: url };
  if (e.end) o.endDate = e.end; if (e.desc) o.description = e.desc; if (e.url) o.sameAs = e.url; if (e.org) o.organizer = { '@type': 'Organization', name: e.org };
  if (e.free) { o.isAccessibleForFree = true; o.offers = { '@type': 'Offer', price: 0, priceCurrency: 'EUR', availability: 'https://schema.org/InStock', url: url }; }
  return o;
};
var EV_PAGES = [];
var autresN = function (e) { var j = e.date > auj ? e.date : auj, n = evDuJour(j).filter(function (x) { return x.id !== e.id; }).length; return n ? 'Voir les ' + n + ' autre' + (n > 1 ? 's' : '') + ' sortie' + (n > 1 ? 's' : '') + (j === auj ? ' aujourd\'hui' : ' du ' + jourL(j).replace(/^\S+ /, '')) : 'Voir l\'agenda dans l\'app'; };
// « Ajouter à mon calendrier » : petit fichier .ics fabriqué à partir de l'événement (heure seulement si elle est connue)
var icsLien = function (e) {
  var m = /^(\d{1,2})h(\d{2})?/.exec(e.time || ''), d = e.date.replace(/-/g, ''), f = function (t) { return String(t || '').replace(/[\\;,]/g, function (c) { return '\\' + c; }).replace(/\n/g, ' '); };
  var deb = m ? 'DTSTART;TZID=Europe/Paris:' + d + 'T' + ('0' + m[1]).slice(-2) + (m[2] || '00') + '00' : 'DTSTART;VALUE=DATE:' + d;
  var fin = m ? '' : 'DTEND;VALUE=DATE:' + plus(e.end || e.date, 1).replace(/-/g, '');
  var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Le Petit Pref//FR', 'BEGIN:VEVENT', 'UID:' + e.id + '@lepetitpref.fr', 'DTSTAMP:' + d + 'T000000Z', deb, fin, 'SUMMARY:' + f(e.title), 'LOCATION:' + f([e.place, e.town].filter(Boolean).join(', ')), 'URL:' + SITE + '/evenement/' + e.id + '/', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  return '<p><a class="ics" href="data:text/calendar;charset=utf-8,' + encodeURIComponent(ics) + '" download="' + esc(e.id) + '.ics" onclick="window.ppH&&ppH(\'seo-calendrier\')">+ Ajouter à mon calendrier</a></p>';
};
EVP.forEach(function (e) {
  var url = SITE + '/evenement/' + e.id + '/';
  var quand = cap(jourL(e.date)) + (e.end && e.end > e.date ? ' au ' + jourL(e.end) : '') + (e.time ? ', ' + e.time : '');
  var ou = [e.place, e.place === e.town ? '' : e.town].filter(Boolean).join(', ');
  var memeJour = EV.filter(function (x) { return x.id !== e.id && x.date === e.date && PROCHE.indexOf(x.town) >= 0; }).sort(function (a, b) { var h = function (x) { var m = /^(\d{1,2})h(\d{2})?/.exec(x.time || ''); return m ? +m[1] * 60 + +(m[2] || 0) : 9999; }; return h(a) - h(b); }).slice(0, 6);
  var dd = new Date((e.date > auj ? e.date : auj) + 'T12:00:00Z'), dcol = '<div class="dl"><small>' + dd.toLocaleDateString('fr-FR', { weekday: 'short', timeZone: 'UTC' }) + '</small><b>' + dd.getUTCDate() + '</b><small>' + dd.toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' }) + '</small></div>';
  var corps = '<div class="fiche ev">' + dcol + '<div class="fc">' +
    '<p><b>Quand</b> : ' + esc(quand) + '</p>' +
    (ou ? '<p><b>Où</b> : ' + esc(ou) + '</p>' : '') +
    (e.org ? '<p><b>Organisé par</b> : ' + esc(e.org) + '</p>' : '') +
    (e.free ? '<p><b>Entrée</b> : gratuite</p>' : '') +
    (e.ageMin != null || e.ageMax != null ? '<p><b>Âge</b> : ' + esc(e.ageMin != null && e.ageMax != null ? e.ageMin + ' à ' + e.ageMax + ' ans' : e.ageMin != null ? 'dès ' + e.ageMin + ' ans' : 'jusqu\'à ' + e.ageMax + ' ans') + '</p>' : '') +
    (e.desc ? '<p>' + esc(e.desc) + '</p>' : '') +
    (e.url ? '<p><a href="' + esc(e.url) + '" rel="nofollow noopener">Source officielle et renseignements ↗</a></p>' : '') + icsLien(e) + '</div></div>\n' +
    '<p class="intro">Les dates et horaires viennent de la source ci-dessus ; en cas de doute, vérifiez auprès de l\'organisateur avant de vous déplacer.</p>\n' +
    (memeJour.length ? '<h2>Le même jour autour de Préfailles</h2>\n<ul class="liste">' + memeJour.map(evLi).join('') + '</ul>\n' : '') +
    '<p><a href="/agenda/">Tout l\'agenda des 14 prochains jours</a> · <a href="/ce-week-end/">Ce week-end</a></p>';
  var desc = (e.title + ' · ' + quand + (ou ? ' · ' + ou : '') + '. ' + (e.desc || '')).slice(0, 300);
  page({ chemin: 'evenement/' + e.id, cle: 'evenement', ville: e.town, ici: '', parent: ['agenda', 'Agenda'], titre: e.title + ' · ' + e.town + ', ' + jourL(e.date), h1: e.title,
    desc: desc, intro: esc(quand) + (ou ? ' · ' + esc(ou) : ''), corps: corps, encartFin: true, app: '#ev-' + e.id, bouton: autresN(e), ld: [ldEvent(e, url)] });
  EV_PAGES.push(e.id);
});
// pages d'événements passés : on les retire (dossier et état)
(function () { var d = path.join(R, 'evenement'); if (!fs.existsSync(d)) return; fs.readdirSync(d).forEach(function (id) { if (EV_PAGES.indexOf(id) < 0) { fs.rmSync(path.join(d, id), { recursive: true, force: true }); delete ETAT['evenement/' + id]; } }); })();

// ---------- Cinéma ----------
var CI = J('donnees/cinema.json').filter(function (c) { return c.date >= auj; });
var nomCine = function (c) { return c.replace(/^L'Atlantique \(Préfailles\)$/, 'L\'Atlantique (Préfailles)'); };
var corpsCi = '';
Array.from(new Set(CI.map(function (c) { return c.date; }))).sort().slice(0, 10).forEach(function (j) {
  var L = CI.filter(function (c) { return c.date === j; }), salles = Array.from(new Set(L.map(function (c) { return c.cinema; })));
  salles.sort(function (a, b) { return (/Préfailles/.test(a) ? 0 : 1) - (/Préfailles/.test(b) ? 0 : 1) || a.localeCompare(b); });
  corpsCi += '<h2>' + esc(cap(jourL(j))) + '</h2>\n' + salles.map(function (s) { return '<p><b>' + esc(nomCine(s)) + '</b></p><ul class="liste">' + L.filter(function (c) { return c.cinema === s; }).map(function (c) { return '<li><b>' + esc(c.film) + '</b><small>' + esc([(c.times || []).join(', '), c.version, c.genre].filter(Boolean).join(' · ')) + '</small></li>'; }).join('') + '</ul>'; }).join('\n');
});
var ciAuj = CI.filter(function (c) { return c.date === auj; }), ciPref = ciAuj.filter(function (c) { return /Préfailles/.test(c.cinema); });
corpsCi += '<h2>Questions fréquentes</h2>\n<h3>Quels films aujourd\'hui au cinéma de Préfailles ?</h3>\n<p>' + (ciPref.length ? 'Aujourd\'hui, ' + esc(jourL(auj)) + ', à L\'Atlantique : ' + ciPref.map(function (c) { return esc(c.film) + ' (' + esc((c.times || []).join(', ')) + (c.version ? ', ' + esc(c.version) : '') + ')'; }).join(' ; ') + '.' : 'Pas de séance aujourd\'hui à L\'Atlantique de Préfailles' + (ciAuj.length ? ' ; ' + new Set(ciAuj.map(function (c) { return c.film; })).size + ' films passent aujourd\'hui dans les salles voisines, listés plus haut.' : '.')) + '</p>\n' +
  '<h3>Quels cinémas autour de Préfailles ?</h3>\n<p>L\'Atlantique à Préfailles, Ciné Toiles de Retz et Saint-Joseph à Pornic, Cinéjade à Saint-Brevin-les-Pins, le Jeanne d\'Arc à La Bernerie-en-Retz et le cinéma de Saint-Michel-Chef-Chef.</p>\n';
page({ chemin: 'cinema', titre: 'Cinéma Préfailles, Pornic, Saint-Brevin : séances aujourd\'hui (' + jourL(auj) + ') et cette semaine', h1: 'Cinéma à Préfailles, Pornic et Saint-Brevin',
  desc: 'Les séances des cinémas L\'Atlantique de Préfailles, Ciné Toiles de Retz et Saint-Joseph à Pornic, et Cinéjade à Saint-Brevin : films, horaires, VF et VOST.',
  intro: 'Les horaires des six cinémas autour de Préfailles : L\'Atlantique (Préfailles), Ciné Toiles de Retz et Saint-Joseph (Pornic), Cinéjade (Saint-Brevin-les-Pins), Jeanne d\'Arc (La Bernerie-en-Retz), Saint-Michel (Saint-Michel-Chef-Chef), repris chaque matin des programmes des salles.',
  corps: corpsCi || '<p>Pas de séance publiée pour les prochains jours.</p>', app: '#cine', bouton: 'Toutes les séances, avec les affiches' });

// ---------- Une page par film à l'affiche (/cinema/<film>/) : c'est le lien du bouton « Partager » du ciné ----------
// L'aperçu (WhatsApp, SMS…) montre l'affiche du film ; ?j=AAAA-MM-JJ renvoie la personne qui touche le lien vers le ciné de l'app ce jour-là.
// Même calcul du nom de dossier que slugFilm() dans app.js.
var slugFilm = function (t) { return String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80); };
var AFF = {}, BA = {}; try { AFF = J('donnees/affiches.json'); } catch (x) {} try { BA = J('donnees/bandes-annonces.json'); } catch (x) {}
var FILM_PAGES = [];
Array.from(new Set(CI.map(function (c) { return c.film; }))).forEach(function (f) {
  var sl = slugFilm(f); if (!sl || FILM_PAGES.indexOf(sl) >= 0) return;
  var S = CI.filter(function (c) { return c.film === f; }).sort(function (a, b) { return a.date.localeCompare(b.date) || a.cinema.localeCompare(b.cinema); });
  var a = AFF[f], img = a && /^https:\/\/fr\.web\.img\d\.acsta\.net\/c_310_420\/[\w\/.-]+\.jpg$/.test(a) ? a.replace('/c_310_420/', '/') : '';
  var ba = BA[f] && /^https:\/\/www\.allocine\.fr\/video\/player_gen_cmedia=\d+&cfilm=\d+\.html$/.test(BA[f]) ? BA[f] : '';
  var x = S[0], salles = Array.from(new Set(S.map(function (c) { return nomCine(c.cinema); })));
  var corps = (img ? '<p><img src="' + esc(img) + '" alt="Affiche du film ' + esc(f) + '" width="200" style="max-width:50%;height:auto;border-radius:8px;border:1px solid var(--line)" loading="lazy"></p>\n' : '') +
    '<p class="intro">' + esc([x.genre, x.version].filter(Boolean).join(' · ')) + (ba ? ' · <a href="' + esc(ba) + '" rel="nofollow noopener">Bande-annonce (Allociné) ↗</a>' : '') + '</p>\n' +
    Array.from(new Set(S.map(function (c) { return c.date; }))).map(function (j) {
      return '<h2>' + esc(cap(jourL(j))) + '</h2>\n<ul class="liste">' + S.filter(function (c) { return c.date === j; }).map(function (c) { return '<li><b>' + esc((c.times || []).join(', ')) + '</b><small>' + esc([nomCine(c.cinema), c.version].filter(Boolean).join(' · ')) + '</small></li>'; }).join('') + '</ul>'; }).join('\n') +
    '\n<p class="intro">Horaires repris des programmes des salles ; en cas de doute, vérifiez auprès du cinéma.</p>\n<p><a href="/cinema/">Tous les films de la semaine</a></p>';
  var desc = (f + ' au cinéma près de Préfailles : ' + salles.join(', ') + '. Prochaine séance ' + jourL(x.date) + ' à ' + (x.times || [])[0] + '.').slice(0, 300);
  var vF = /Bernerie|Jeanne/.test(x.cinema) ? 'La Bernerie-en-Retz' : /Pornic|Toiles/.test(x.cinema) ? 'Pornic' : /Brevin|Cinéjade/.test(x.cinema) ? 'Saint-Brevin-les-Pins' : /Bernerie|Jeanne/.test(x.cinema) ? 'La Bernerie-en-Retz' : /Michel/.test(x.cinema) ? 'Saint-Michel-Chef-Chef' : 'Préfailles';
  page({ chemin: 'cinema/' + sl, cle: 'film', ville: vF, ici: '', haut: x.date > plus(auj, 6) ? '<p class="alerte">Pas de séance ces 7 prochains jours : la prochaine est ' + esc(jourL(x.date)) + '. <a href="/cinema/">Les films à l\'affiche cette semaine →</a></p>\n' : '', parent: ['cinema', 'Cinéma'], titre: f + ' · au cinéma près de Préfailles', h1: f, image: img,
    tete: '<script>(function(){var m=/[?&]j=(\\d{4}-\\d\\d-\\d\\d)/.exec(location.search);if(m)location.replace("/"+(/[?&]via=partage/.test(location.search)?"?via=partage":"")+"#cine-"+m[1]);})();</script>\n',
    desc: desc, intro: 'Les séances de ' + esc(f) + ' dans les cinémas autour de Préfailles.', corps: corps, app: '#cine-' + x.date, bouton: 'Toutes les séances, avec les affiches' });
  FILM_PAGES.push(sl);
});
// films qui ne passent plus : on retire leur page
(function () { var d = path.join(R, 'cinema'); fs.readdirSync(d, { withFileTypes: true }).forEach(function (e) { if (e.isDirectory() && FILM_PAGES.indexOf(e.name) < 0) { fs.rmSync(path.join(d, e.name), { recursive: true, force: true }); delete ETAT['cinema/' + e.name]; } }); })();

// ---------- Marées : Préfailles (/marees/) et une page par commune proche (/marees/<commune>/) ----------
// Calcul harmonique pour le port de Pornic (SHOM) : valable à quelques minutes près sur cette côte. Pas de page pour Saint-Brevin (estuaire de la Loire : heures différentes).
var moisT = new Date(auj + 'T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
var GM = []; for (var g = 0; g < 45; g++) { var jg = plus(auj, g), cg = A.maxCoef(jg); if (cg >= 90) GM.push([jg, cg]); }
var hm = function (L) { return L.map(function (e) { return heure(e.ms); }).join(' et '); };
var Tauj = A.tidesOfDay(auj), BMauj = Tauj.filter(function (e) { return e.k === 'BM'; }), PMauj = Tauj.filter(function (e) { return e.k === 'PM'; });
function corpsMarees(nom, port) {
  var c = '<h2>Aujourd\'hui, ' + esc(jourL(auj)) + '</h2>\n<p>Basse mer à ' + hm(BMauj) + ', pleine mer à ' + hm(PMauj) + (A.maxCoef(auj) ? ', coefficient ' + A.maxCoef(auj) : '') + '.</p>\n' +
    '<h2>Les 14 prochains jours</h2>\n<table><thead><tr><th>Jour</th><th>Basse mer</th><th>Pleine mer</th><th>Coef.</th></tr></thead><tbody>';
  for (var k = 0; k < 14; k++) {
    var j = plus(auj, k), T = A.tidesOfDay(j), bm = T.filter(function (e) { return e.k === 'BM'; }), pm = T.filter(function (e) { return e.k === 'PM'; });
    var f = function (L) { return L.map(function (e) { return heure(e.ms) + ' <small>' + e.h.toFixed(1).replace('.', ',') + ' m</small>'; }).join('<br>'); }, dd = new Date(j + 'T12:00:00Z');
    c += '<tr><td><b>' + DJ[dd.getUTCDay()] + '</b><br>' + dd.getUTCDate() + ' ' + dd.toLocaleDateString('fr-FR', { month: 'short', timeZone: 'UTC' }) + '</td><td>' + f(bm) + '</td><td>' + f(pm) + '</td><td>' + (A.maxCoef(j) ? '<span class="co">' + A.maxCoef(j) + '</span>' : '') + '</td></tr>';
  }
  c += '</tbody></table>\n<p class="intro">Heures de Paris, calculées pour le port de Pornic (données SHOM)' + (port ? '' : ' : à ' + esc(nom) + ', la mer monte et descend à quelques minutes près') + '. À titre indicatif, ne pas utiliser pour la navigation.</p>\n' +
    '<h2>Grandes marées à venir</h2>\n' + (GM.length ? '<ul class="liste">' + GM.map(function (x) { var bm = A.tidesOfDay(x[0]).filter(function (e) { return e.k === 'BM'; }); return '<li><b>' + esc(cap(jourL(x[0]))) + ' · coefficient ' + x[1] + '</b><small>Basse mer ' + hm(bm) + ' : le bon moment pour la pêche à pied commence environ 2 h avant.</small></li>'; }).join('') + '</ul>' : '<p>Pas de coefficient de 90 ou plus dans les 45 prochains jours.</p>') +
    '\n<h2>Questions fréquentes</h2>\n<h3>À quelle heure est la marée basse aujourd\'hui à ' + esc(nom) + ' ?</h3>\n<p>Aujourd\'hui, ' + esc(jourL(auj)) + ', la basse mer est à ' + hm(BMauj) + ' et la pleine mer à ' + hm(PMauj) + '.</p>\n' +
    '<h3>Quand sont les prochaines grandes marées ?</h3>\n<p>' + (GM.length ? 'Le prochain coefficient de 90 ou plus : ' + esc(jourL(GM[0][0])) + ' (coefficient ' + GM[0][1] + ').' : 'Pas de coefficient de 90 ou plus dans les 45 prochains jours.') + '</p>\n' +
    '<h3>Quand aller à la pêche à pied ?</h3>\n<p>Par grand coefficient, à partir de 2 h avant la basse mer, en remontant dès que la mer revient. Tailles minimales, quantités et zones fermées : dans l\'app, rubrique Mer, Pêche à pied.</p>\n' +
    '<p>Marées dans les communes voisines : ' + MAREES.filter(function (m) { return m[1] !== nom; }).map(function (m) { return '<a href="/' + m[0] + '/">' + esc(m[1]) + '</a>'; }).join(' · ') + '</p>';
  return c;
}
var MAREES = [['marees', 'Préfailles'], ['marees/la-plaine-sur-mer', 'La Plaine-sur-Mer'], ['marees/pornic', 'Pornic'], ['marees/la-bernerie', 'La Bernerie-en-Retz'], ['marees/les-moutiers', 'Les Moutiers-en-Retz']];
MAREES.forEach(function (m) {
  var nom = m[1], port = nom === 'Pornic', jc = new Date(auj + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  page({ chemin: m[0], ville: nom, cle: m[0] === 'marees' ? 'marees' : 'marees-commune', parent: m[0] === 'marees' ? null : ['marees', 'Marées'],
    titre: 'Horaires des marées à ' + nom + ' aujourd\'hui (' + jc + ') et cette semaine', h1: 'Marées à ' + nom,
    desc: 'Marée à ' + nom + ' aujourd\'hui : basse mer ' + hm(BMauj) + ', pleine mer ' + hm(PMauj) + (A.maxCoef(auj) ? ', coefficient ' + A.maxCoef(auj) : '') + '. Horaires, hauteurs et coefficients des 14 prochains jours, grandes marées et pêche à pied.',
    intro: 'Les horaires des marées à ' + esc(nom) + ' pour aujourd\'hui et les 14 prochains jours, avec hauteurs et coefficients, et les prochaines grandes marées. Dans l\'app : la courbe heure par heure, la météo de la mer, le vent et la houle.',
    corps: corpsMarees(nom, port), app: '#mer', bouton: 'Voir la courbe et le vent' });
});

// ---------- Lieux : restaurants, marchés, plages ----------
var horaires = function (a) {
  if (!a.open || !a.open.length) return '';
  var g = {}; a.open.forEach(function (o) { var k = o.hours + '|' + o.from + '|' + o.to; (g[k] = g[k] || []).push(o.days); });
  return Object.keys(g).slice(0, 4).map(function (k) { var p = k.split('|'), d = Array.from(new Set(g[k].join('').split(''))).sort(function (x, y) { return ((+x + 6) % 7) - ((+y + 6) % 7); });
    var per = p[1] === '01-01' && p[2] === '12-31' ? '' : ' (du ' + p[1].split('-').reverse().join('/') + ' au ' + p[2].split('-').reverse().join('/') + ')';
    return (d.length === 7 ? 'tous les jours' : d.map(function (x) { return DJ[+x]; }).join(' ')) + ' ' + p[0] + per; }).join(' ; ');
};
var parVille = function (L) { var t = {}; L.forEach(function (a) { (t[a.town] = t[a.town] || []).push(a); }); return Object.keys(t).sort(function (a, b) { return (a === 'Préfailles' ? 0 : a === 'La Plaine-sur-Mer' ? 1 : a === 'Pornic' ? 2 : 3) - (b === 'Préfailles' ? 0 : b === 'La Plaine-sur-Mer' ? 1 : b === 'Pornic' ? 2 : 3) || a.localeCompare(b); }).map(function (v) { return [v, t[v]]; }); };
var KL = { restaurant: 'Restaurant', creperie: 'Crêperie', bar: 'Bar', marche: 'Marché', glacier: 'Glacier', boulangerie: 'Boulangerie' };
var lieuLi = function (a, avecH) { var h = avecH ? horaires(a) : '';
  if (avecH) { var mar = a.cat === 'marche', ligne = mar ? h : [KL[a.kind] || '', a.town].filter(Boolean).join(' · '), det = [a.addr || a.town, a.tel, mar ? '' : h && 'Horaires : ' + h, a.season, a.d].filter(Boolean);
    return '<li><b>' + esc(a.n) + '</b><small>' + esc(ligne || a.town) + '</small>' + (det.length ? '<details><summary>' + (mar ? 'Adresse' : 'Horaires et adresse') + '</summary>' + det.map(function (x) { return '<small>' + esc(x) + '</small>'; }).join('') + '</details>' : '') + '</li>'; }
  return '<li><b>' + esc(a.n) + '</b><small>' + esc([a.addr || a.town, a.tel].filter(Boolean).join(' · ')) + '</small>' + (h ? '<small>' + esc(h) + '</small>' : '') + (a.season ? '<small>' + esc(a.season) + '</small>' : '') + (a.d ? '<small>' + esc(a.d) + '</small>' : '') + '</li>'; };
var blocsVille = function (L, avecH) { return parVille(L).map(function (v) { return '<h2>' + esc(v[0]) + '</h2>\n<ul class="liste">' + v[1].sort(function (a, b) { return a.n.localeCompare(b.n); }).map(function (a) { return lieuLi(a, avecH); }).join('') + '</ul>'; }).join('\n'); };
var RESTOS = A.ACTS.filter(function (a) { return a.cat === 'saveurs' && (a.kind === 'restaurant' || a.kind === 'creperie'); });
page({ chemin: 'restaurants', titre: 'Restaurants à Préfailles, La Plaine-sur-Mer et Pornic : adresses et horaires', h1: 'Restaurants et crêperies autour de Préfailles',
  desc: 'Où manger à Préfailles et autour : ' + RESTOS.length + ' restaurants et crêperies à Préfailles, La Plaine-sur-Mer, Pornic et alentours, avec adresse, téléphone et horaires.',
  intro: RESTOS.length + ' restaurants et crêperies à Préfailles et autour, avec leurs horaires quand ils sont publiés (indicatifs : appelez avant). Dans l\'app : ce qui est ouvert ce midi ou ce soir, la vue sur la mer, la carte et l\'itinéraire.',
  corps: blocsVille(RESTOS, true), app: '#manger', bouton: 'Voir ce qui est ouvert aujourd\'hui' });
var MARCHES = A.ACTS.filter(function (a) { return a.cat === 'marche'; });
var marQ = ['Préfailles', 'La Plaine-sur-Mer', 'Pornic'].map(function (v) { var L = MARCHES.filter(function (a) { return a.town === v; }); return L.length ? '<h3>Quel jour est le marché ' + (v === 'Pornic' ? 'à Pornic' : 'de ' + esc(v)) + ' ?</h3>\n<p>' + L.map(function (a) { var h = horaires(a); return esc(a.n) + (h ? ' : ' + esc(h) : '') + (a.season ? ' (' + esc(a.season) + ')' : ''); }).join(' ; ') + '.</p>' : ''; }).join('\n');
var moisM = new Date(auj + 'T12:00:00Z').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
page({ chemin: 'marches', titre: 'Marchés à Préfailles, La Plaine-sur-Mer et Pornic : jours et horaires (' + moisM + ')', h1: 'Marchés autour de Préfailles et Pornic',
  desc: 'Jours et horaires des marchés de Préfailles, La Plaine-sur-Mer, Pornic, Saint-Michel-Chef-Chef, Saint-Brevin, La Bernerie et alentours, marchés d\'été et à l\'année.',
  intro: 'Les ' + MARCHES.length + ' marchés autour de Préfailles et de Pornic, avec leurs jours, leurs heures et leur saison (programme des marchés de l\'office de tourisme et des communes).',
  corps: blocsVille(MARCHES, true) + (marQ ? '\n<h2>Questions fréquentes</h2>\n' + marQ : ''), app: '#manger', bouton: 'Voir le prochain marché' });
var PLAGES = A.ACTS.filter(function (a) { return a.cat === 'plage'; });
page({ chemin: 'plages', titre: 'Plages de Préfailles et des alentours : surveillance, accès, chiens', h1: 'Plages de Préfailles et des alentours',
  desc: 'Les plages de Préfailles (Anse du Sud, Grande Plage, Port-Meleu, Margaret…), La Plaine-sur-Mer, Pornic et autour : sable ou rochers, surveillance l\'été, accès et chiens.',
  intro: PLAGES.length + ' plages autour de Préfailles, de la crique rocheuse à la grande plage surveillée. Dans l\'app : la marée du jour, la météo de la mer et l\'eau.',
  corps: blocsVille(PLAGES, false), app: '#plages', bouton: 'Voir la marée et la météo de la mer' });

// ---------- Que faire ----------
var semaine = EV.filter(function (e) { return e.date <= plus(auj, 7); }).sort(function (a, b) { return (a.town === 'Préfailles' ? 0 : 1) - (b.town === 'Préfailles' ? 0 : 1) || a.date.localeCompare(b.date); }).slice(0, 12);
var cats = {}; A.ACTS.forEach(function (a) { if (['saveurs', 'marche', 'plage'].indexOf(a.cat) < 0) (cats[a.cat] = cats[a.cat] || []).push(a); });
var corpsQF = '<h2>Cette semaine</h2>\n<ul class="liste">' + semaine.map(function (e) { return '<li><b>' + esc(e.title) + '</b><small>' + esc([cap(jourL(e.date)), e.time, e.town].filter(Boolean).join(' · ')) + '</small></li>'; }).join('') + '</ul>\n<p><a href="/agenda/">Tout l\'agenda des 30 prochains jours</a></p>\n' +
  Object.keys(cats).map(function (c) { var L = cats[c].sort(function (a, b) { return (a.town === 'Préfailles' ? 0 : 1) - (b.town === 'Préfailles' ? 0 : 1) || a.n.localeCompare(b.n); }).slice(0, 12);
    return '<h2>' + esc(A.CATS[c] || c) + '</h2>\n<ul class="liste">' + L.map(function (a) { return '<li><b>' + esc(a.n) + '</b><small>' + esc(a.town) + '</small>' + (a.d ? '<small>' + esc(a.d) + '</small>' : '') + '</li>'; }).join('') + '</ul>'; }).join('\n') +
  '\n<h2>Et aussi</h2>\n<ul class="liste"><li><a href="/marees/">Les marées et les grandes marées pour la pêche à pied</a></li><li><a href="/plages/">Les plages</a></li><li><a href="/cinema/">Le cinéma</a></li><li><a href="/restaurants/">Les restaurants</a></li><li><a href="/marches/">Les marchés</a></li></ul>';
page({ chemin: 'que-faire', titre: 'Que faire à Préfailles cette semaine ? Sorties, activités, balades (' + moisM + ')', h1: 'Que faire à Préfailles et autour ?',
  desc: 'Idées de sorties à Préfailles et autour : les événements de la semaine, activités, balades, sports nautiques, visites, sorties en famille et adresses pour les jours de pluie.',
  intro: 'Ce qui se passe cette semaine à Préfailles et autour, et les activités pour toute l\'année : nature et balades, mer et glisse, culture et visites, sorties pour les enfants.',
  corps: corpsQF, app: '#activites', bouton: 'Voir les activités dans l\'app' });

// ---------- Ce week-end (vendredi → dimanche ; le samedi et le dimanche : à partir d'aujourd'hui) ----------
(function () {
  var dw = new Date(auj + 'T12:00:00Z').getUTCDay(), we = [];
  if (dw === 6) we = [auj, plus(auj, 1)]; else if (dw === 0) we = [auj]; else { var v = plus(auj, (5 - dw + 7) % 7); we = [v, plus(v, 1), plus(v, 2)]; }
  var d0 = we[0], d1 = we[we.length - 1], jc = function (j) { return new Date(j + 'T12:00:00Z').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }); };
  var periode = we.length > 1 ? 'du ' + jc(d0) + ' au ' + jourL(d1) : jourL(d0);
  var prio = function (e) { var i = PROCHE.indexOf(e.town); return i < 0 ? 9 : i; };
  var corps = '', nEv = 0, ldW = [];
  we.forEach(function (j) {
    var L = evDuJour(j).filter(function (e) { return !e.end || e.date === j; }).sort(function (a, b) { return prio(a) - prio(b) || String(a.time).localeCompare(String(b.time)); });
    nEv += L.length;
    var dwj = new Date(j + 'T12:00:00Z').getUTCDay(), md = j.slice(5);
    var mar = MARCHES.filter(function (a) { return (a.open || []).some(function (o) { return String(o.days).indexOf(String(dwj)) >= 0 && (o.from <= o.to ? md >= o.from && md <= o.to : md >= o.from || md <= o.to); }); });
    var films = {}; CI.filter(function (c) { return c.date === j; }).forEach(function (c) { (films[c.film] = films[c.film] || []).push(nomCine(c.cinema).replace(/ \(.*\)$/, '') + ' ' + (c.times || []).join(', ')); });
    var T = A.tidesOfDay(j), mx = A.maxCoef(j);
    corps += '<h2>' + esc(cap(jourL(j))) + '</h2>\n' +
      (L.length ? '<ul class="liste">' + L.map(evLi).join('') + '</ul>\n' : '<p>Pas de sortie annoncée ce jour-là.</p>\n') +
      (mar.length ? '<p><b>Marchés</b> : ' + mar.map(function (a) { var o = (a.open || []).find(function (o) { return String(o.days).indexOf(String(dwj)) >= 0; }); return esc(a.n) + (o ? ' (' + esc(o.hours) + ')' : ''); }).join(' · ') + '</p>\n' : '') +
      (Object.keys(films).length ? '<p><b>Cinéma</b> : ' + Object.keys(films).sort().map(function (f) { return esc(f) + ' (' + esc(films[f].join(' ; ')) + ')'; }).join(' · ') + '</p>\n' : '') +
      '<p><b>Marée</b> : basse mer ' + T.filter(function (e) { return e.k === 'BM'; }).map(function (e) { return heure(e.ms); }).join(' et ') + ', pleine mer ' + T.filter(function (e) { return e.k === 'PM'; }).map(function (e) { return heure(e.ms); }).join(' et ') + (mx ? ', coefficient ' + mx : '') + '.</p>\n';
    L.filter(function (e) { return e.place && e.place !== e.town && CP[e.town]; }).slice(0, 25).forEach(function (e) {
      var m = /^(\d{1,2})h(\d{2})?/.exec(e.time || ''), o = { '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: e.date + (m ? 'T' + ('0' + m[1]).slice(-2) + ':' + (m[2] || '00') + ':00' + decal(e.date) : ''), eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: e.place, address: { '@type': 'PostalAddress', streetAddress: e.place, postalCode: CP[e.town], addressLocality: e.town, addressRegion: 'Loire-Atlantique', addressCountry: 'FR' } }, image: SITE + '/images/partage.jpg', url: SITE + '/evenement/' + e.id + '/' };
      if (e.end) o.endDate = e.end; if (e.desc) o.description = e.desc; if (e.url) o.sameAs = e.url; if (e.org) o.organizer = { '@type': 'Organization', name: e.org }; ldW.push(o); });
  });
  var expos = EV.filter(function (e) { return e.end && e.date < d1 && e.end >= d0 && PROCHE.indexOf(e.town) >= 0; });
  if (expos.length) corps += '<h2>Expositions et rendez-vous sur plusieurs jours</h2>\n<ul class="liste">' + expos.slice(0, 10).map(evLi).join('') + '</ul>\n';
  corps += '<p><a href="/agenda/">L\'agenda des 14 prochains jours</a> · <a href="/marees/">Les marées</a> · <a href="/restaurants/">Les restaurants</a></p>';
  var court = we.length > 1 ? new Date(d0 + 'T12:00:00Z').getUTCDate() + '-' + new Date(d1 + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : new Date(d0 + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  page({ chemin: 'ce-week-end', titre: 'Que faire ce week-end à Préfailles et Pornic ? (' + court + ')', h1: 'Ce week-end à Préfailles et autour',
    desc: 'Le week-end ' + periode + ' à Préfailles, Pornic, La Plaine-sur-Mer et autour : ' + nEv + ' sorties (concerts, marchés de Noël, spectacles, sorties en famille), les marchés, le cinéma et les marées. Mis à jour chaque matin.',
    intro: 'Le week-end ' + esc(periode) + ' : ' + nEv + ' sorties annoncées à Préfailles et autour, jour par jour, avec les marchés, les séances de cinéma et les marées. Repris chaque matin des sites des communes, de l\'office de tourisme, des cinémas et des associations.',
    corps: corps, app: '#ce-week-end', bouton: 'Voir le week-end dans l\'app', ld: ldW });
})();

// ---------- Une page par commune : « Que faire à Pornic », etc. ----------
// Même contenu que l'app (agenda, cinéma, marchés, restos, plages, activités), filtré sur la commune. Pas de page si trop peu de contenu.
var COMMUNES = [['pornic', 'Pornic', 'Pornic', '?ici=pornic'], ['saint-brevin', 'Saint-Brevin-les-Pins', 'Saint-Brevin', '?ici=brevin'], ['la-bernerie', 'La Bernerie-en-Retz', 'La Bernerie', '?ici=bernerie'],
  ['la-plaine-sur-mer', 'La Plaine-sur-Mer', 'La Plaine-sur-Mer', ''], ['saint-michel-chef-chef', 'Saint-Michel-Chef-Chef', 'Saint-Michel-Chef-Chef et Tharon', '?ici=tharon'], ['les-moutiers', 'Les Moutiers-en-Retz', 'Les Moutiers-en-Retz', '']];
var a14 = plus(auj, 13), COMM_LIENS = [];
COMMUNES.forEach(function (c) {
  var ville = c[1], nom = c[2], app = '/' + c[3];
  var ev = EV.filter(function (e) { return e.town === ville && e.date <= a14; });
  var ci = CI.filter(function (x) { return x.cinema.indexOf(ville === 'Saint-Brevin-les-Pins' ? 'Saint-Brevin' : ville) >= 0 && x.date <= plus(auj, 6); });
  var lieux = A.ACTS.filter(function (a) { return a.town === ville; });
  var mar = lieux.filter(function (a) { return a.cat === 'marche'; }), res = lieux.filter(function (a) { return a.cat === 'saveurs' && (a.kind === 'restaurant' || a.kind === 'creperie'); }),
    bars = lieux.filter(function (a) { return a.kind === 'bar' || a.bar; }), pla = lieux.filter(function (a) { return a.cat === 'plage'; });
  var act = {}; lieux.forEach(function (a) { if (['saveurs', 'marche', 'plage'].indexOf(a.cat) < 0) (act[a.cat] = act[a.cat] || []).push(a); });
  if (ev.length + lieux.length < 15) return;
  var liste = function (L, h) { return '<ul class="liste">' + L.sort(function (a, b) { return a.n.localeCompare(b.n); }).map(function (a) { return lieuLi(a, h); }).join('') + '</ul>'; };
  var dw = new Date(auj + 'T12:00:00Z').getUTCDay(), wd = dw === 6 ? [auj, plus(auj, 1)] : dw === 0 ? [auj] : (function () { var v = plus(auj, (5 - dw + 7) % 7); return [v, plus(v, 1), plus(v, 2)]; })();
  var weL = ev.filter(function (e) { return wd.some(function (j) { return e.date <= j && (e.end || e.date) >= j; }); }).sort(function (a, b) { return (a.end ? 1 : 0) - (b.end ? 1 : 0) || a.date.localeCompare(b.date) || String(a.time).localeCompare(String(b.time)); }).slice(0, 5);
  var corps = (weL.length ? '<h2>Ce week-end à ' + esc(nom) + '</h2>\n<ul class="liste">' + weL.map(function (e) { return '<li class="ev"><span class="h">' + esc(DJ[new Date((e.date > wd[0] ? e.date : wd[0]) + 'T12:00:00Z').getUTCDay()]) + '</span><div><b>' + (evUrl(e) ? '<a href="' + evUrl(e) + '">' + esc(e.title) + '</a>' : esc(e.title)) + '</b><small>' + esc([e.time, e.place].filter(Boolean).join(' · ')) + '</small></div></li>'; }).join('') + '</ul>\n' : '') + '<h2>Agenda : les 14 prochains jours à ' + esc(nom) + '</h2>\n' + (ev.length ? '<ul class="liste">' + ev.map(function (e) { return '<li><b>' + esc(e.title) + '</b><small>' + esc([cap(jourL(e.date > auj ? e.date : auj)) + (e.end && e.end > e.date ? ' (jusqu\'au ' + jourL(e.end) + ')' : ''), e.time, e.place].filter(Boolean).join(' · ')) + '</small>' + (e.desc ? '<small>' + esc(e.desc) + '</small>' : '') + '</li>'; }).join('') + '</ul>' : '<p>Rien d\'annoncé dans la commune même ces 14 prochains jours : <a href="/agenda/">voir l\'agenda des alentours</a>.</p>') + '\n';
  if (ci.length) { var films = {}; ci.forEach(function (x) { (films[x.film] = films[x.film] || []).push(x); });
    corps += '<h2>Cinéma cette semaine</h2>\n<ul class="liste">' + Object.keys(films).sort().map(function (f) { return '<li><b>' + esc(f) + '</b><small>' + esc(films[f].map(function (x) { return cap(jourL(x.date)).replace(/ \d{4}$/, '') + ' ' + x.times.join(', '); }).slice(0, 4).join(' · ')) + '</small></li>'; }).join('') + '</ul>\n<p><a href="/cinema/">Toutes les séances</a></p>\n'; }
  if (mar.length) corps += '<h2>Marchés</h2>\n' + liste(mar, true) + '\n';
  if (res.length) corps += '<h2>Restaurants et crêperies (' + res.length + ')</h2>\n' + liste(res, true) + '\n';
  if (bars.length) corps += '<h2>Bars</h2>\n' + liste(bars, true) + '\n';
  if (pla.length) corps += '<h2>Plages</h2>\n' + liste(pla, false) + '\n';
  Object.keys(act).forEach(function (k) { corps += '<h2>' + esc(A.CATS[k] || k) + '</h2>\n<ul class="liste">' + act[k].sort(function (a, b) { return a.n.localeCompare(b.n); }).map(function (a) { return '<li><b>' + esc(a.n) + '</b>' + (a.d ? '<small>' + esc(a.d) + '</small>' : '') + '</li>'; }).join('') + '</ul>\n'; });
  var ldE = ev.filter(function (e) { return e.date >= auj && e.place && e.place !== e.town; }).slice(0, 40).map(function (e) { var m = /^(\d{1,2})h(\d{2})?/.exec(e.time || ''), sd = e.date + (m ? 'T' + ('0' + m[1]).slice(-2) + ':' + (m[2] || '00') + ':00' + decal(e.date) : '');
    var o = { '@context': 'https://schema.org', '@type': 'Event', name: e.title, startDate: sd, eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode', location: { '@type': 'Place', name: e.place, address: { '@type': 'PostalAddress', streetAddress: e.place, postalCode: CP[e.town], addressLocality: e.town, addressRegion: 'Loire-Atlantique', addressCountry: 'FR' } }, image: SITE + '/images/partage.jpg', url: SITE + '/evenement/' + e.id + '/' };
    if (e.end) o.endDate = e.end; if (e.desc) o.description = e.desc; if (e.url) o.sameAs = e.url; if (e.org) o.organizer = { '@type': 'Organization', name: e.org }; return o; });
  page({ chemin: c[0], ville: ville, titre: 'Que faire à ' + nom + ' : agenda, restaurants, marchés, plages', h1: 'Que faire à ' + nom + ' ?',
    desc: 'À ' + nom + ' : les sorties des 14 prochains jours' + (ci.length ? ', le cinéma' : '') + ', les marchés, ' + res.length + ' restaurants et crêperies avec leurs horaires, les plages et les activités. Mis à jour chaque matin.',
    intro: 'Tout ce qui se passe à ' + esc(nom) + ', repris chaque matin des sites de la commune, de l\'office de tourisme, des cinémas et des associations : ' + ev.length + ' rendez-vous ces 14 prochains jours, ' + res.length + ' restaurants et crêperies, ' + mar.length + ' marché' + (mar.length > 1 ? 's' : '') + '.',
    corps: corps, app: c[3] ? c[3] + '#sejour' : '#agenda', bouton: c[3] ? 'Ouvrir Le Petit Préf à ' + nom : 'Voir l\'agenda dans Le Petit Préf', ld: ldE });
  COMM_LIENS.push([c[0], 'Que faire à ' + nom]);
});

// ---------- sitemap ----------
var sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>' + SITE + '/</loc><lastmod>' + auj + '</lastmod></url>\n' +
  PAGES.map(function (p) { return '<url><loc>' + SITE + '/' + p + '/</loc><lastmod>' + ETAT[p].j + '</lastmod></url>'; }).join('\n') + '\n</urlset>\n';
fs.writeFileSync(path.join(R, 'sitemap.xml'), sm);
fs.writeFileSync(ETATF, JSON.stringify(ETAT, null, 1));
console.log('OK · pages :', PAGES.filter(function (p) { return p.indexOf('evenement/') < 0 && p.indexOf('cinema/') < 0; }).join(', '), '· pages événement', EV_PAGES.length, '· pages film', FILM_PAGES.length, '· événements', EV.length, '· séances', CI.length, '· restos', RESTOS.length, '· marchés', MARCHES.length, '· plages', PLAGES.length);
