import re,html,sys,json,subprocess,time
from concurrent.futures import ThreadPoolExecutor
out=sys.argv[1]
s=open(sys.argv[2],encoding='utf8',errors='replace').read()
sel=re.search(r'(?s)<select name="maakunta_id" id.*?</select>',s).group(0)
regs=[(i,html.unescape(n).strip()) for i,n in re.findall(r'<option\s+value="(\d+)"[^>]*>([^<]+)',sel)]
def get(r):
    f=f'{out}/{r[0]}.html'
    subprocess.run(['curl','-sL','-m','40','-A','museokartta-personal/0.1','-o',f,f'https://museot.fi/museohaku/index.php?maakunta_id={r[0]}&kaikki=1'])
    t=open(f,encoding='utf8',errors='replace').read(); res=[]
    for m in re.findall(r'(?s)<li id="li\d+">(.*?)</li>',t):
        g=lambda p:(lambda x:html.unescape(re.sub(r'<[^>]+>','',x.group(1))).strip() if x else '')(re.search(p,m,re.S))
        res.append(dict(slug=g(r'href="([^"]+)"'),kat=g(r'class="kat[^"]*">(.*?)</div>'),name=g(r'<h2>(.*?)</h2>'),ing=g(r'<h2>.*?</h2>\s*<p>(.*?)</p>'),town=g(r'class="paikka">(.*?)</p>'),closed='cover suljettu' in m,region=r[1]))
    return r[1],res
with ThreadPoolExecutor(3) as ex: R=list(ex.map(get,regs))
allm={}
for n,l in R:
    print(n,len(l))
    for x in l: allm.setdefault(x['slug'],x)
json.dump(list(allm.values()),open(out+'/all.json','w'),ensure_ascii=False,indent=1)
from collections import Counter
print(len(allm),Counter(x['kat'] for x in allm.values()),sum(x['closed'] for x in allm.values()))
