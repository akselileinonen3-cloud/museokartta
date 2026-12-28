import json,re,sys,math,pyarrow.parquet as pq,pyarrow.compute as pc,statistics as st
S=sys.argv[1]; R=json.load(open(S+'/m1.json'))
t=pq.read_table(S+'/addr.parquet'); t=t.append_column('s',pc.utf8_lower(t['street']))
def parse(a):
    a=a.replace('\xad','').replace('–','-'); pc_=re.search(r'\b(\d{5})\b',a); body=a[:pc_.start()] if pc_ else a
    c=[]
    for part in re.split(r'[,\n/(]|(?<=\d)\s+ja\s',body):
        m=re.search(r"([A-Za-zÅÄÖåäöéü][A-Za-zÅÄÖåäöéü.\-' ]+?)\s+(\d+)",part.strip())
        if m: c.append((m[1].strip().lower(),m[2]))
        elif part.strip(): c.append((part.strip().lower(),None))
    return c,pc_ and pc_[1]
want=set(); P=[]
for x in R:
    c,p=parse(x['addr']); P.append((c,p)); want|={s for s,_ in c}
import pyarrow as pa
sub=t.filter(pc.is_in(t['s'],pa.array(sorted(want)))).to_pylist(); idx={}
for r in sub: idx.setdefault(r['s'],[]).append(r)
def dist(a,b): return math.hypot((a[0]-b[0])*111.2,(a[1]-b[1])*111.2*math.cos(math.radians(a[0])))
def mid(L): return [round(st.median(r['bbox']['ymin'] for r in L),6),round(st.median(r['bbox']['xmin'] for r in L),6)]
num=lambda r:int(re.match(r'\d+',r['number'] or '0')[0]) if re.match(r'\d+',r['number'] or '') else 0
muni=lambda r:(r['address_levels'] or [{}])[-1].get('value','').lower()
for x,(c,p) in zip(R,P):
    x['geo']=None
    for s,n in c:
        L=idx.get(s,[]); T=x['town'].lower().replace('paraisten kaupunki','parainen')
        A=[r for r in L if p and r['postcode']==p] or [r for r in L if muni(r)==T]
        if not A: continue
        if n:
            E=[r for r in A if num(r)==int(n)]
            if E: x['geo']=dict(c=mid(E),how='osoite'); break
            k=min(A,key=lambda r:abs(num(r)-int(n))); 
            if abs(num(k)-int(n))<=6: x['geo']=dict(c=mid([k]),how=f'lähinro {num(k)}/{n}'); break
        elif max(dist(mid(A),(r['bbox']['ymin'],r['bbox']['xmin'])) for r in A)<.4: x['geo']=dict(c=mid(A),how='katu'); break
    w=x['wd']; x['d']=round(dist(x['geo']['c'],w['c']),2) if x['geo'] and w['c'] else None
json.dump(R,open(S+'/m2.json','w'),ensure_ascii=False,indent=1)
print('osoitteella',sum(bool(x['geo']) for x in R),'joista tarkka',sum(bool(x['geo']) and x['geo']['how']=='osoite' for x in R))
strong=[x for x in R if x['wd']['s']>=.76 and x['d'] is not None]; print('vertailtu',len(strong),'<0.3km',sum(x['d']<.3 for x in strong))
print('-- ero'); [print(x['name'],'|',x['town'],'|',x['wd']['nm'],x['wd']['s'],x['d'],x['geo']['how'],x['addr'].replace('\n',' '),x['geo']['c'],x['wd']['c'],sep=' | ') for x in strong if x['d']>=.3]
print('-- ei osoitetta'); [print(x['name'],x['town'],x['addr'].replace('\n',' '),x['wd']['nm'],x['wd']['s'],x['wd']['c'],sep=' | ') for x in R if not x['geo']]
