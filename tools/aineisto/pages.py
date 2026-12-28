import re,html,sys,json,subprocess,os
from concurrent.futures import ThreadPoolExecutor
S=sys.argv[1]; L=json.load(open(S+'/lists/all.json'))
def clean(x): return re.sub(r'[ \t\xa0]+',' ',html.unescape(re.sub(r'<[^>]+>','',re.sub(r'<br\s*/?>','\n',x)))).strip()
def one(m):
    f=f"{S}/pages/{m['slug'].rsplit('/',1)[1]}.html"
    if not os.path.exists(f) or os.path.getsize(f)<50000:
        subprocess.run(['curl','-sL','-m','40','--retry','2','-A','museokartta-personal/0.1','-o',f,'https://museot.fi'+m['slug']])
    try: t=open(f,encoding='utf8',errors='replace').read()
    except OSError: return dict(m,error=1)
    a=t.find('id="museon_area"'); b=t.find('/museon_tiedot',a); p=t[a:b]
    g=lambda r:(lambda x:clean(x.group(1)) if x else '')(re.search(r,p,re.S))
    m=dict(m,card='sisaanpaasy_museokortilla' in p,title=g(r'<h1>(.*?)</h1>'),addr=g(r'class="paikka">(.*?)</p>'),lead=g(r'class="h_info_text">(.*?)</div>'),desc=g(r'class="p_1">(.*?)</div>'))
    h=re.search(r'(?s)<h2 class="aukioloajat">.*?</div>',p); h=h.group(0) if h else ''
    m['hours']=[[clean(c) for c in re.findall(r'(?s)<td[^>]*>(.*?)</td>',r)] for r in re.findall(r'(?s)<tr>(.*?)</tr>',h)]
    m['note']=clean(re.sub(r'(?s)<table.*?</table>|<h2.*?</h2>','',h))
    m['links']=[u for u in re.findall(r'href="(https?://[^"]+)"',p) if not re.search(r'museot\.fi|museokortti\.fi|google|matkahuolto|facebook|instagram|twitter|youtube|reittiopas',u)][:4]
    m['size']=len(t); return m
with ThreadPoolExecutor(5) as ex: R=list(ex.map(one,L))
json.dump(R,open(S+'/raw.json','w'),ensure_ascii=False,indent=1)
print(len(R),'card',sum(bool(x.get('card')) for x in R),'hours',sum(bool(x.get('hours')) for x in R),'addr',sum(bool(x.get('addr')) for x in R),'desc',sum(len(x.get('desc',''))>50 for x in R),'links',sum(bool(x.get('links')) for x in R),'bad',[x['slug'] for x in R if x.get('error') or x.get('size',0)<50000])
