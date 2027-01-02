// Compare the subject only. Exclude Android's clock, borders, controls and
// the bottom sheet. Ignore small changes in texture and compression.
const fs = require('node:fs');
const {PNG} = require('pngjs');
const [region,expect,...files]=process.argv.slice(2);
const [first,last]=files.map(file=>PNG.sync.read(fs.readFileSync(file)));
const {width,height}=first;
if (width!==last.width || height!==last.height) throw Error('Screen size changed');
const [top,bottom]=region==='model'?[.30,.46]:[.20,.42];
let count=0, changed=0;
for (let y=Math.floor(top*height);y<bottom*height;y++) {
  for (let x=Math.floor(.29*width);x<.71*width;x++) {
    const i=(y*width+x)*4;
    const delta=c=>Math.abs(first.data[i+c]-last.data[i+c]);
    if(Math.max(delta(0),delta(1),delta(2))>=22) changed++;
    count++;
  }
}
const fraction=changed/count;
console.log(region,expect,files.join(' '),(fraction*100).toFixed(2)+'% changed');
if (expect==='paused' ? fraction>.004 : fraction<.0075) process.exitCode=1;
