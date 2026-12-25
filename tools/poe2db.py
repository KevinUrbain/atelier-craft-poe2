import re,json,collections
R='/tmp/db/raw/'
def mv(p):
    s=open(R+p+'.html',errors='ignore').read(); i=s.find('new ModsView(')
    return json.JSONDecoder().raw_decode(s[i+13:])[0] if i>=0 else None
strip=lambda h:re.sub(r'\s+',' ',re.sub('<[^>]+>','',h)).strip()
if __name__=='__main__':
    for p in ['Wands','Body_Armours_str','Rings','Bows','Ruby','Gloves','Quivers']:
        d=mv(p)
        if not d: print(p,None);continue
        print('##',p,d['baseitem'],{k:len(v) for k,v in d.items() if isinstance(v,list) and v})
        print(collections.Counter(m['DropChance'] for m in d['normal']).most_common(20))
    d=mv('Wands'); fam=collections.defaultdict(list)
    for m in d['normal']: fam[(m['ModGenerationTypeID'],m['ModFamilyList'][0])].append((m['Level'],m['DropChance'],strip(m['str'])))
    for k,v in fam.items(): print(k,len(v),v[0],v[-1])
    for sec in ['bloodmark','desecrated','corrupted','corruption_upgrade','perfect_essence','essence']:
        for m in mv('Rings')[sec][:40]: print(sec,m['ModGenerationTypeID'],m['Level'],strip(m['Name']),'|',strip(m['str']),m.get('reqlvl'),m.get('Removes'),m.get('IsAlloy'))
    s=open(R+'Rings.html',errors='ignore').read()
    i=s.find('RingsItem'); i=i if i>0 else s.find('id="RingsItem'); print(i,s[i:i+3000])
