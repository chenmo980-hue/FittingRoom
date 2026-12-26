import {readdirSync,readFileSync,writeFileSync} from 'fs';
for(const name of ['model_female','model_male']){
  const parts=readdirSync('public/models/parts').filter(f=>f.startsWith(name)).sort();
  writeFileSync(`public/models/${name}.glb`,Buffer.from(parts.map(p=>readFileSync(`public/models/parts/${p}`,'utf8')).join(''),'base64'));
  console.log(name,'decoded');
}
