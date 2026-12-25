"""Construit app/data/*.json à partir des pages poe2db (raw) et des prix poe.ninja."""
import sys,os,re,json,html,glob,collections,statistics,datetime
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
RAW=sys.argv[1]; NINJA=sys.argv[2]; OUT=sys.argv[3]
def page(p): return open(f'{RAW}/{p}.html',encoding='utf8',errors='ignore').read()
def modsview(p):
    s=page(p); i=s.find('new ModsView(')
    return json.JSONDecoder().raw_decode(s[i+13:])[0] if i>=0 else None
def txt(h):
    h=re.sub(r'<br\s*/?>|</div>\s*<div[^>]*>',' / ',h)
    t=html.unescape(re.sub('<[^>]+>','',h)).replace('—','–')
    return re.sub(r'\s+',' ',t).strip(' /')
NUM=r'\(?-?\d+(?:\.\d+)?(?:–-?\d+(?:\.\d+)?)?\)?'
def tpl(t): return re.sub(r'\+?'+NUM,'#',t)
ATTR=['str','dex','int','str_dex','str_int','dex_int','str_dex_int']
CLASSES=[]  # (page, label, group, source des bases)
for c,l in [('Body_Armours','Body Armours'),('Helmets','Helmets'),('Gloves','Gloves'),('Boots','Boots')]:
    for a in ATTR:
        if os.path.exists(f'{RAW}/{c}_{a}.html') and modsview(f'{c}_{a}'): CLASSES.append((f'{c}_{a}',l,'armour',a))
for c in ['Tower_Shields','Crest_Shields','Targes','Bucklers','Foci']: CLASSES.append((c,c.replace('_',' '),'armour',None))
for c in 'Bows Crossbows Quarterstaves Spears Talismans Traps Claws Daggers Flails One_Hand_Axes One_Hand_Maces One_Hand_Swords Two_Hand_Axes Two_Hand_Maces Two_Hand_Swords Wands Staves Sceptres Quivers'.split(): CLASSES.append((c,c.replace('_',' '),'weapon',None))
for c in 'Amulets Rings Belts'.split(): CLASSES.append((c,c,'jewellery',None))
for c in 'Ruby Emerald Sapphire Diamond Time-Lost_Ruby Time-Lost_Emerald Time-Lost_Sapphire Time-Lost_Diamond'.split(): CLASSES.append((c,'Jewels','jewel',None))
views={c[0]:modsview(c[0]) for c in CLASSES}
def key(m): return (m['ModGenerationTypeID'],tpl(txt(m['str'])),int(m['Level']))
known=collections.defaultdict(list); prof=collections.defaultdict(list)
for p,v in views.items():
    for m in v['normal']:
        w=float(m['DropChance'])
        if w>1: known[key(m)].append(w); prof[key(m)[:2]].append((int(m['Level']),w))
# profil générique poids/niveau pour les affixes sans poids publié
gen=collections.defaultdict(list)
for k,ws in known.items(): gen[min(k[2]//10,8)].extend(ws)
gen={k:statistics.median(v) for k,v in gen.items()}
def weight(m):
    w=float(m['DropChance'])
    if w>1: return w,0
    k=key(m)
    if k in known: return statistics.median(known[k]),1
    if k[:2] in prof: return min(prof[k[:2]],key=lambda x:abs(x[0]-k[2]))[1],1
    return min(500,gen.get(min(k[2]//10,8),500)),2
def tags(m): return [t for t in m.get('fossil_no',[]) if not re.search('unveiled|_mod$|conquerors',t)]
def rec(m,k,**x):
    r=dict(s='p' if m['ModGenerationTypeID']=='1' else 's',f=(m['ModFamilyList'] or ['?'])[0],l=int(m['Level']),t=txt(m['str']),k=k)
    r['g']=tpl(r['t']); tg=tags(m)
    if tg: r['tags']=tg
    r.update(x); return r
def bases(p,label,attr):
    s=page(p); 
    m=re.search(r'<div id="(\w+(?:BaseItem|Item))" class="tab-pane',s)
    if not m: return []
    n=re.search(r'<div id="\w+" class="tab-pane',s[m.end():]); seg=s[m.start():m.end()+(n.start() if n else len(s))]
    out=[]
    for b in seg.split('<div class="col">')[1:]:
        nm=re.search(r'<a class="whiteitem[^"]*"[^>]*>([^<]+)</a>',b)
        if not nm: continue
        r={'n':html.unescape(nm[1]).strip()}
        q=re.search(r'Requires:(.*?)</div>',b,re.S)
        if q:
            z=txt(q[1]); r['req']=z; lv=re.search(r'Level (\d+)',z); r['lv']=int(lv[1]) if lv else 1
        else: r['lv']=1
        pr=[txt(x) for x in re.findall(r'<div class="property">(.*?)</div>',b,re.S)]
        im=[txt(x) for x in re.findall(r'<div class="implicitMod">(.*?)</div>',b,re.S)]
        if pr: r['pr']=pr
        if im: r['im']=im
        out.append(r)
    return out
index=[]; stats=collections.Counter()
for p,label,group,attr in CLASSES:
    v=views[p]; mods=[]
    for m in v['normal']:
        w,e=weight(m); r=rec(m,'n',w=w,n=txt(m['Name']))
        if e: r['e']=e
        mods.append(r); stats['e%d'%e]+=1
    for m in v.get('desecrated',[]):
        lord=next((l for l in('amanamu','kurgal','ulaman') if l+'_mod' in m.get('fossil_no',[])),None)
        mods.append(rec(m,'d',n=txt(m['Name']),**({'lord':lord} if lord else {})))
    for m in v.get('bloodmark',[]): mods.append(rec(m,'b',n=txt(m['Name'])))
    for m in v.get('breach_otherworldly',[]): mods.append(rec(m,'o',n=txt(m['Name'])))
    for sec in('essence','perfect_essence'):
        for m in v.get(sec,[]):
            mods.append(rec(m,'e',n=txt(m['Name']),**({'rm':1} if m.get('Removes') else {})))
    for m in v.get('corrupted',[]): mods.append({**rec(m,'c'),'s':'c'})
    bs=bases(p,label,attr)
    if group=='jewel' and not bs: bs=[{'n':p.replace('_',' '),'lv':1}]
    json.dump(mods,open(f'{OUT}/{p}.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
    s=open(f'{OUT}/{p}.json',encoding='utf8').read().replace('},{','},\n{'); open(f'{OUT}/{p}.json','w',encoding='utf8').write(s)
    est=sum(1 for m in mods if m['k']=='n' and m.get('e')); n=sum(1 for m in mods if m['k']=='n')
    index.append(dict(id=p,label=label,group=group,**({'attr':attr} if attr else {}),est=round(est/n,2),bases=bs))
    print(p,len(mods),'bases',len(bs),'est',est,'/',n)
prices={}; 
for f in glob.glob(f'{NINJA}/*.json'):
    d=json.load(open(f))
    if 'core' not in d: continue
    nm={i['id']:i['name'] for i in d.get('items',[])+d['core']['items']}
    for l in d['lines']:
        if l['id'] in nm: prices[nm[l['id']]]=l['primaryValue']
rates=json.load(open(f'{NINJA}/Currency.json'))['core']['rates']
json.dump(dict(date=datetime.date.today().isoformat(),league='Conquerors of Wraeclast',rates=rates,prices=prices,classes=index),open(f'{OUT}/index.json','w',encoding='utf8'),ensure_ascii=False,separators=(',',':'))
print(stats,len(prices),sum(len(i['bases']) for i in index))
