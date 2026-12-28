# Valitsee luotettavat Wikidata-parit ja hakee Commons-luokat
import json,sys,subprocess,urllib.parse
S=sys.argv[1]; R=json.load(open(S+'/m1.json'))
good="""Sotamuseo Maneesi|UPM Verlan tehdasmuseo|Keski-Suomen museon käsityöläismuseot|Aboa Vetus|Ars Nova|J. L. Runebergin koti|Taalintehtaan ruukinmuseo (Dalsbruks bruksmuseum )|Sagalundin Museo|Outokummun kaivosmuseo|Jyväskylän kunnallistekniikan museo|Helsingin Taidehalli|Forum Marinum Tykkivene Karjala ja Miinalaiva Keihässalmi|Luostarinmäki|Arktikum tiedekeskus|Turun Biologinen museo|Rovaniemen taidemuseo Korundi|Nuutajärven Lasimuseo Prykäri|Johannes Lohilammen museo|Aleksis Kiven koti|Haminan kauppiaantalomuseo|Louhisaari|Taipaleen kanavamuseo|Reitzin säätiön kokoelmat|Raahen museo: Kruununmakasiinimuseo|Raahen museo: Pakkahuoneen museo|Raahen museo: Soveliuksen talo|Raahen museo: Wanha apteekki|Karkkilan ruukkimuseo Senkka: Suomen Valimomuseo|Rauman museo, Savenvalajan verstas|Lusto - Suomen Metsämuseo|Vankila|Söderlångviks museum (Söderlångvikin museo)|Seinäjoen museot, Etelä-Pohjanmaan museo|Ett Hem -museo|Seinäjoen museot, Suojeluskunta- ja Lotta Svärd -museo|Espoon kaupunginmuseo, Huvilamuseo Villa Rulludd|Saarijärven museo, Säätyläiskotimuseo|Kuddnäs museum|Carlsron museo|Heureka, suomalainen tiedekeskus|Merkki|Lyytikkälän talomuseo|Apteekkimuseo ja Qwenselin talo|Rakennuskulttuuritalo Toivo ja Korsmanin talo|Museoalus Pommern|Idänsuhteiden museo Nootti|Kotkaniemi, P. E. Svinhufvudin koti|Heikkilän museoalue|Vantaan historian museo""".split('|')
man={"Ateneumin taidemuseo":"Q754507","Kansallismuseo":"Q1418136","Sotamuseo: Sukellusvene Vesikko":"Q1312530","Forum Marinum: Fregatti Suomen Joutsen":"Q918929","Forum Marinum: Museoalus Sigyn":"Q1478975","Forum Marinum: Bore":"Q4353608","Temppeliaukion kirkko":"Q1132809","Finlandia-talo":"Q1142522","Langinkoski":"Q30689533","Visavuoren museo":"Q11901752","Håkansbölen kartanomuseo":"Q10532007","Näyttelykeskus WeeGee":"Q4357337","Säynätsalon kunnantalo":"Q2456080","Suviranta":"Q18662165","LUOMUS Kaisaniemen kasvitieteellinen puutarha":"Q3075676","LUOMUS Kumpulan kasvitieteellinen puutarha":"Q49095917","Museolaivat Tarmo ja Kemi":"Q1457510","Nelimarkka-museo, Etelä-Pohjanmaan aluetaidemuseo":"Q18346773","Bomarsundin vierailukeskus":"Q834336","Eckerön posti- ja tullitalo":"Q5398361","Seurasaaren ulkomuseo":"Q2165193","Tiedemuseo Liekki, Observatorio":"Q1154923","Turun yliopiston kasvitieteellinen puutarha":"Q4095108","Helsingin kaupunginmuseo, Ruiskumestarin talo":"Q15280777","Helsingin kaupunginmuseo, Ratikkamuseo":"Q11890140","Rauman museo: Marela":"Q18346702","Rauman museo: Marela":"Q18346692","Amos Rex":"Q22662489","Turun tuomiokirkkomuseo":"Q1187606","Härkälän kartano":"Q11864101","Holmin talo, Porvoon museo":"Q58685100","Rauman museo: Kirsti":"Q11871805","Aalto2":"Q110936384","Voipaalan taidekeskus":"Q18662930"}
names={x['name'] for x in R}; print('puuttuvat nimet',[n for n in good+list(man) if n not in names])
bad={'Kuurojen museo'}
Q={}
for x in R:
    q=man.get(x['name']) or (x['wd']['q'] if x['name'] not in bad and (x['wd']['s']>=1.1 or x['name'] in good) else None)
    if q: Q[x['slug']]=q
from collections import Counter
print('pareja',len(Q),'päällekkäin',[(q,[s for s,v in Q.items() if v==q]) for q,n in Counter(Q.values()).items() if n>1])
rq='SELECT ?m ?c ?img ?cat WHERE { VALUES ?m {'+' '.join('wd:'+q for q in set(Q.values()))+'} OPTIONAL{?m wdt:P625 ?c} OPTIONAL{?m wdt:P18 ?img} OPTIONAL{?m wdt:P373 ?cat} }'
open(S+'/q2.rq','w').write(rq)
r=subprocess.run(['curl','-s','-m','40','-A','museokartta-personal/0.1','-H','Accept: application/sparql-results+json','--data-urlencode','query@'+S+'/q2.rq','https://query.wikidata.org/sparql'],capture_output=True,text=True).stdout
D={}
for b in json.loads(r)['results']['bindings']:
    e=D.setdefault(b['m']['value'].rsplit('/',1)[1],dict(c=None,img=[],cat=None))
    if 'c' in b and not e['c']: e['c']=[round(float(v),6) for v in b['c']['value'][6:-1].split()][::-1]
    if 'img' in b:
        i=urllib.parse.unquote(b['img']['value'].rsplit('/',1)[1]); 
        if i not in e['img']: e['img'].append(i)
    if 'cat' in b and not e['cat']: e['cat']=b['cat']['value']
json.dump(dict(match=Q,data=D),open(S+'/wdsel.json','w'),ensure_ascii=False,indent=1)
print('kuva',sum(bool(D.get(q,{}).get('img')) for q in Q.values()),'luokka',sum(bool(D.get(q,{}).get('cat')) for q in Q.values()))
