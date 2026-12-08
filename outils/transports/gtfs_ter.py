#!/usr/bin/env python3
"""Trains TER (et TGV INOUI Saint-Nazaire – Nantes) lus dans le GTFS officiel SNCF.

Remplace les fiches PDF quand elles ne sont pas encore publiées (service annuel 2027).
Source : « Réseau SNCF TGV, Intercités et TER » (transport.data.gouv.fr, jeu horaires-sncf)
  https://eu.ftp.opendatasoft.com/sncf/plandata/Export_OpenData_SNCF_GTFS_NewTripId.zip

  python3 outils/transports/gtfs_ter.py <dossier GTFS dézippé> <du AAAA-MM-JJ> [--ecrire]

Pour chaque tronçon TER de donnees/transports.json (ter-*, ter1-*), calcule les départs du jour <du>
jusqu'à la fin du GTFS (feed_end_date), au même format que build.py : jours de la semaine (jour férié
= dimanche, comme dans app.js), plus `sauf` / `aussi` pour les exceptions, `du` / `au` pour la période.
Avec --ecrire : les anciens départs prennent `au` = veille de <du>, les nouveaux sont ajoutés,
et la fin de validité des lignes TER / TER1 passe à la fin du GTFS.
"""
import csv, json, sys, os, datetime as dt
from collections import defaultdict

G, DU = sys.argv[1], sys.argv[2]
ECRIRE = '--ecrire' in sys.argv
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
TJ = os.path.join(R, 'donnees', 'transports.json')
T = json.load(open(TJ, encoding='utf-8'))

GARES = {'Nantes': '87481002', 'Pornic': '87481283', 'La Bernerie': '87481267', 'Saint-Nazaire': '87481705'}
MODES = ('OCETrain TER-', 'OCETGV INOUI-')  # pas de cars de substitution, pas de OUIGO
UIC = {v: k for k, v in GARES.items()}


def lis(f):
    with open(os.path.join(G, f), encoding='utf-8-sig', newline='') as fh:
        yield from csv.DictReader(fh)


fi = next(lis('feed_info.txt'))
fin = dt.datetime.strptime(fi['feed_end_date'], '%Y%m%d').date()
d0 = dt.date.fromisoformat(DU)
jours_periode = [d0 + dt.timedelta(n) for n in range((fin - d0).days + 1)]
feries = set(T.get('feries', []))
wday = lambda d: '0' if d.isoformat() in feries else str((d.weekday() + 1) % 7)

# services -> dates
serv = defaultdict(set)
for c in lis('calendar.txt'):
    a, b = dt.datetime.strptime(c['start_date'], '%Y%m%d').date(), dt.datetime.strptime(c['end_date'], '%Y%m%d').date()
    flags = [c[k] for k in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')]
    for d in jours_periode:
        if a <= d <= b and flags[d.weekday()] == '1':
            serv[c['service_id']].add(d)
for c in lis('calendar_dates.txt'):
    d = dt.datetime.strptime(c['date'], '%Y%m%d').date()
    if d < d0 or d > fin:
        continue
    (serv[c['service_id']].add if c['exception_type'] == '1' else serv[c['service_id']].discard)(d)

# arrêts utiles par trajet
arr = defaultdict(dict)
for s in lis('stop_times.txt'):
    sid = s['stop_id'].replace('StopPoint:', '')
    for m in MODES:
        if sid.startswith(m) and sid[len(m):] in UIC:
            arr[s['trip_id']][UIC[sid[len(m):]]] = (int(s['stop_sequence']), s['departure_time'], s['arrival_time'], s['pickup_type'], s['drop_off_type'], m)
trips = {t['trip_id']: t for t in lis('trips.txt') if t['trip_id'] in arr}

hh = lambda t: '%02dh%s' % (int(t[:2]) % 24, t[3:5])

nouveaux = {}
for L in T['legs']:
    if not L['ligne'].startswith('TER'):
        continue
    pat = defaultdict(set)  # (dep, arr, train, tgv) -> dates
    for tid, st in arr.items():
        a, b = st.get(L['de']), st.get(L['a'])
        if not a or not b or a[0] >= b[0] or a[3] == '1' or b[4] == '1':
            continue
        dates = serv.get(trips[tid]['service_id'], set())
        if dates:
            pat[(hh(a[1]), hh(b[2]), trips[tid]['trip_headsign'], a[5] == 'OCETGV INOUI-')] |= dates
    deps = []
    for (dep, ar, num, tgv), dates in sorted(pat.items()):
        par = defaultdict(list)
        for d in jours_periode:
            par[wday(d)].append(d)
        jours = ''.join(w for w in '1234560' if par[w] and sum(d in dates for d in par[w]) * 2 > len(par[w]))
        sauf = sorted(d.isoformat() for d in jours_periode if wday(d) in jours and d not in dates)
        aussi = sorted(d.isoformat() for d in dates if wday(d) not in jours)
        x = {'dep': dep, 'arr': ar, 'jours': jours, 'periode': 'toujours', 'train': num, 'du': DU, 'au': fin.isoformat()}
        if tgv:
            x['tgv'] = True
        if sauf:
            x['sauf'] = sauf
        if aussi:
            x['aussi'] = aussi
        if not jours:  # seulement certains jours
            x['seulement'] = True
        deps.append(x)
    nouveaux[L['id']] = deps
    print(L['id'], len(deps), 'départs (', sum(1 for x in deps if '12345' in x['jours']), 'en semaine )')

if ECRIRE:
    veille = (d0 - dt.timedelta(1)).isoformat()
    for L in T['legs']:
        if L['id'] in nouveaux:
            garde = []
            for x in L['departs']:
                if x.get('du', '') > veille:
                    continue
                if not x.get('au') or x['au'] > veille:
                    x['au'] = veille
                garde.append(x)
            L['departs'] = garde + nouveaux[L['id']]
    for g in T['lignes']:
        if g['id'] in ('TER', 'TER1'):
            g['fin'] = fin.isoformat()
            g['valid'] = g['valid'].split(' (')[0].replace('12 décembre 2026', '12 décembre 2026, puis 13 décembre 2026 – ' + fin.strftime('%d/%m/%Y'))
            g['source_2027'] = {'n': 'GTFS officiel SNCF (horaires théoriques, version ' + fi['feed_version'] + ')',
                                'url': 'https://transport.data.gouv.fr/datasets/horaires-sncf'}
    json.dump(T, open(TJ, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('écrit', TJ)
