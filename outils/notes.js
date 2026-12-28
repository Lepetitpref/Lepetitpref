#!/usr/bin/env node
// Notes des visiteurs (étoiles) : relit le compteur et écrit donnees/notes.json, chaque matin.
//   node outils/notes.js
// Dans app.js, un vote envoie +1 à « quiz-pp-note-<fiche> » (5 choix : 1 à 5 étoiles) ; un changement de vote ajoute
// l'ancienne note à « quiz-pp-notex-<fiche> ». Total d'une fiche = note − notex, choix par choix.
// donnees/notes.json = { "<fiche>": [n1,n2,n3,n4,n5], ..., "_avis": { "<fiche>": [{ "t": "texte", "m": "AAAA-MM" }] } }
// « _avis » = commentaires reçus par e-mail et relus par l'éditeur (sans nom) : ajoutés à la main, jamais effacés par ce script.
// N'écrit que si quelque chose change. Aucune donnée sur les personnes : seulement des totaux.
var cp = require('child_process'), fs = require('fs'), path = require('path');
var R0 = path.join(__dirname, '..'), F = path.join(R0, 'donnees', 'notes.json');
var BASE = 'https://compteur.square-brook-9d65.workers.dev';
var slug = function (t) { return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48); };
var src = fs.readFileSync(path.join(R0, 'app.js'), 'utf8'), i0 = src.indexOf('ACTS=') + 5, d = 0, q = false, j = i0;
for (; j < src.length; j++) { var ch = src[j]; if (q) { if (ch === '\\') j++; else if (ch === '"') q = false; } else if (ch === '"') q = true; else if (ch === '[') d++; else if (ch === ']') { d--; if (!d) break; } }
var acts = JSON.parse(src.slice(i0, j + 1));
var fiches = [...new Set(acts.filter(function (a) { return a.cat !== 'marche'; }).map(function (a) { return slug(a.n); }))];
var lire = function (k) { return new Promise(function (ok) {
  var essai = function (n) { cp.execFile('curl', ['-sS', '-m', '30', BASE + '/get?n=5&k=' + encodeURIComponent('quiz-pp-' + k)], function (e, o) {
    var v = null; try { v = JSON.parse(o).v; } catch (x) {}
    if (!Array.isArray(v) || v.length !== 5) { if (n < 2) return setTimeout(function () { essai(n + 1); }, 800); return ok(null); } ok(v); }); };
  essai(0); }); };
(async function () {
  var ancien = {}; try { ancien = JSON.parse(fs.readFileSync(F, 'utf8')); } catch (x) {}
  var out = {}, rate = 0;
  for (var i = 0; i < fiches.length; i += 20) {
    var lot = fiches.slice(i, i + 20);
    var r = await Promise.all(lot.map(function (k) { return Promise.all([lire('note-' + k), lire('notex-' + k)]); }));
    r.forEach(function (x, n) {
      var k = lot[n];
      if (!x[0]) { rate++; if (Array.isArray(ancien[k])) out[k] = ancien[k]; return; }
      var v = x[0].map(function (c, m) { return Math.max(0, c - ((x[1] || [])[m] || 0)); });
      if (v.some(Boolean)) out[k] = v;
    });
  }
  if (rate > fiches.length / 2) { console.error('Compteur injoignable (' + rate + ' fiches sans réponse) : rien écrit.'); process.exit(1); }
  if (ancien._avis && typeof ancien._avis === 'object') out._avis = ancien._avis;
  var txt = JSON.stringify(out, null, 0) + '\n';
  var avant = fs.existsSync(F) ? fs.readFileSync(F, 'utf8') : '';
  var nb = Object.keys(out).filter(function (k) { return k !== '_avis'; }).length;
  if (txt === avant) { console.log('Notes : rien de nouveau (' + nb + ' fiches notées).'); return; }
  fs.writeFileSync(F, txt);
  console.log('Notes : ' + nb + ' fiches notées' + (rate ? ', ' + rate + ' sans réponse (ancienne valeur gardée)' : '') + '.');
})();
