import os,sys,time,json,re,pyarrow.dataset as ds,pyarrow.fs as fs,pyarrow.compute as pc,pyarrow.parquet as pq
S=sys.argv[1]; kind=sys.argv[2]; t0=time.time()
f=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY') or None,tls_ca_file_path='/root/.ccr/ca-bundle.crt')
B='overturemaps-us-west-2/release/2026-12-16.0/'
if kind=='addr':
    d=ds.dataset(B+'theme=addresses/type=address/',filesystem=f,format='parquet'); pass
    b=pc.field('bbox'); flt=(pc.field('country')=='FI')&(pc.field('bbox','xmin')>19)&(pc.field('bbox','xmax')<31.7)&(pc.field('bbox','ymin')>59.5)
    R=json.load(open(S+'/raw.json')); 
    t=d.to_table(columns=['street','number','postcode','postal_city','address_levels','bbox'],filter=flt)
else:
    CATS=['museum','art_museum','history_museum','art_gallery','science_museum','historic_site','monument','childrens_museum','botanical_garden','tourist_attraction','landmark_and_historical_building','cultural_center','aquarium','military_museum','community_museum','landmark','arts_and_entertainment','gallery','attraction']
    d=ds.dataset(B+'theme=places/type=place/',filesystem=f,format='parquet'); pass
    flt=(pc.field('bbox','xmin')>19)&(pc.field('bbox','xmax')<31.7)&(pc.field('bbox','ymin')>59.7)&(pc.field('bbox','ymax')<70.2)&(pc.field('basic_category').isin(CATS))
    t=d.to_table(columns=['names','categories','addresses','websites','confidence','bbox'],filter=flt)
print(t.num_rows,time.time()-t0); pq.write_table(t,f'{S}/{kind}.parquet'); print(t.slice(0,2).to_pylist())
