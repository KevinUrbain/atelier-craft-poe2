"""Récupère les prix du jour sur poe.ninja et écrit data/prices.json.

Usage : python3 tools/update_prices.py [data/prices.json]
Suit la ligue softcore en cours. En cas d'erreur réseau ou de réponse douteuse,
le fichier existant n'est pas modifié.
"""
import datetime, json, os, sys, time, urllib.error, urllib.parse, urllib.request

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', 'data', 'prices.json')
API = 'https://poe.ninja/poe2/api'
TYPES = ['Currency', 'Abyss', 'Breach', 'Delirium', 'Essences', 'Expedition', 'Forgemarks', 'Fragments', 'Ritual', 'Runes', 'Verisium']
# Sans ces prix, aucune recette n'a de sens (début de ligue, par exemple).
NEEDED = ['Orb of Transmutation', 'Orb of Augmentation', 'Regal Orb', 'Exalted Orb', 'Chaos Orb', 'Orb of Annulment', 'Orb of Alchemy']
MIN_PRICES = 200


def get(path, **params):
    url = f'{API}/{path}' + ('?' + urllib.parse.urlencode(params) if params else '')
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'poe2-craft-prices/1.0', 'Accept': 'application/json'})
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.load(r)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as e:
            if attempt == 3:
                sys.exit(f'Échec sur {url} : {e}')
            time.sleep(5 * 3 ** attempt)


def current_league():
    for l in get('data/index-state')['economyLeagues']:
        if l['indexed'] and not l['hardcore'] and not l['isPrivate'] and l['name'] != 'Standard':
            return l['name']
    sys.exit('Aucune ligue softcore en cours trouvée sur poe.ninja')


def main():
    league = current_league()
    prices, rates = {}, None
    for t in TYPES:
        d = get('economy/exchange/current/overview', league=league, type=t)
        names = {i['id']: i['name'] for i in d.get('items', []) + d['core']['items']}
        found = {names[l['id']]: l['primaryValue'] for l in d['lines'] if l['id'] in names and l.get('primaryValue', 0) > 0}
        print(f'{t}: {len(found)} prix')
        prices.update(found)
        if t == 'Currency':
            if d['core']['primary'] != 'divine':
                sys.exit(f"Unité inattendue : {d['core']['primary']}")
            rates = {k: d['core']['rates'][k] for k in ('exalted', 'chaos')}
        time.sleep(1)
    missing = [n for n in NEEDED if n not in prices]
    if missing or len(prices) < MIN_PRICES:
        print(f'::warning::Marché trop incomplet sur {league} ({len(prices)} prix, manquants : {missing}). Anciens prix conservés.')
        return
    data = dict(date=datetime.datetime.now(datetime.timezone.utc).date().isoformat(), league=league, rates=rates, prices=dict(sorted(prices.items())))
    tmp = OUT + '.tmp'
    with open(tmp, 'w', encoding='utf8') as f:
        json.dump(data, f, ensure_ascii=False, indent=0)
        f.write('\n')
    os.replace(tmp, OUT)
    print(f'{len(prices)} prix écrits pour {league}')


main()
