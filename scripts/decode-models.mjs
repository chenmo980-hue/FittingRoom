import {readdirSync,readFileSync,writeFileSync} from 'fs';
// Stage3D fetches /models/{female|male}.glb; the repo stores the GLBs as
// base64 parts (model_female/model_male), so decode to the stage's names.
for(const [name,out] of [['model_female','female'],['model_male','male']]){
  const parts=readdirSync('public/models/parts').filter(f=>f.startsWith(name)).sort();
  writeFileSync(`public/models/${out}.glb`,Buffer.from(parts.map(p=>readFileSync(`public/models/parts/${p}`,'utf8')).join(''),'base64'));
  console.log(out,'decoded');
}
