import json,re,sys
S,P=sys.argv[1:3]; R=json.load(open(S+'/m2.json')); W=json.load(open(S+'/wdsel.json'))
D={}
for f in('desc1','desc2'):
    for l in open(f'{S}/{f}.txt'): i,c,t=l.rstrip('\n').split('|'); D[int(i)]=(c,t)
FIX={191:'Pohjoissavolaista ja muuta kuvataidetta Kuopion keskustassa.',334:'Loimaalaista kuvataidetta, muun muassa Haapasten kokoelmaa, ja vaihtuvia näyttelyitä.',331:'1950-luvun maalaiskylä Turussa: neljä tilaa ja perinteistä elämänmenoa tapahtumapäivinä.',305:'Teatterin, tanssin, sirkuksen ja oopperan maailmaa Kaapelitehtaalla.',294:'Kellojen ja korujen historiaa ja nykypäivää Espoon Tapiolassa.'}
MAN={'Särestöniemi-museo':(67.52462,24.97929),'Chappe':(59.97337,23.43828),'Galleri Elverket':(59.97337,23.43828),'TEMPUS, Pietarsaaren museo':(63.67246,22.70246),'Saarijärven museo,  Tapperien Juhola':(62.67293,25.27057),'Loviisan Merenkulkumuseo':(60.45204,26.23498)}
EX=json.load(open(S+'/man.json')) if len(sys.argv)>3 else {}
MAN.update({k:tuple(v) for k,v in EX.items()})
SHIPS={'Forum Marinum: Bore','Forum Marinum: Fregatti Suomen Joutsen','Forum Marinum: Museoalus Sigyn'}
raw=json.load(open(S+'/raw.json')); out=[]; miss=[]
sp=lambda s:re.sub(r'\s+',' ',s.replace('\xad','').replace('\u200b','')).strip()
for i,(x,r) in enumerate(zip(R,raw)):
    assert x['slug']==r['slug']
    q=W['match'].get(x['slug']); d=W['data'].get(q) or {}
    c=MAN.get(x['name']) or (x['name'] in SHIPS and d.get('c')) or (x['geo'] or {}).get('c') or d.get('c')
    if not c: miss.append(x['name'])
    a=sp(r['addr']); a=re.sub(r'\s*,\s*',', ',a).strip(' ,')
    links=[u for u in r['links'] if 'wa.me' not in u and 'finna' not in u]
    h=[None if v[1].lower().startswith('sulj') else v[1].replace(':00','').replace('-','–') for v in r['hours']]
    n=sp(r['note'].split('\n')[0] if r['closed'] else r['note'])
    n=re.sub(r'^Suljettu väliaikaisesti','',n).strip()
    m=dict(id=x['slug'].rsplit('/',1)[1],nimi=sp(x['name']),kaupunki={'Paraisten kaupunki':'Parainen'}.get(x['town'],x['town']),maakunta=x['region'],osoite=a,sij=[round(c[0],5),round(c[1],5)] if c else None,luokka=D[i][0],kuvaus=FIX.get(i,D[i][1]),ajat=h or None,huom=n[:420])
    if r['closed']: m['suljettu']=1
    if links: m['www']=links[0].rstrip('.')
    if d.get('img'): m['kuvat']=d['img'][:3]
    if d.get('cat'): m['commons']=d['cat']
    out.append(m)
json.dump(dict(haettu='2026-12-28',museot=out),open(P+'/museot.json','w'),ensure_ascii=False,separators=(',',':'))
print(len(out),'ilman sijaintia',miss,'muodot',sorted({t for m in out for t in(m['ajat'] or []) if t and not re.fullmatch(r'\d\d(:\d\d)?–\d\d(:\d\d)?',t)}))
print([ (m['nimi'],m['huom']) for m in out if m.get('suljettu')][:62:6]); print(max(len(m['huom']) for m in out))
bad=[(m['nimi'],m['sij']) for m in out if m['sij'] and not(59.7<m['sij'][0]<70.1 and 19.3<m['sij'][1]<31.6)]; print('rajojen ulkona',bad)
