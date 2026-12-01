const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const source=readFileSync('docs/app.js','utf8');
const data=JSON.parse(readFileSync('docs/data/vwce.json','utf8'));
async function run(payload,ok=true){
 const nodes=new Map();
 const node=id=>{if(!nodes.has(id))nodes.set(id,{textContent:'',innerHTML:'',hidden:true,classList:{toggle(){},add(){}}});return nodes.get(id);};
 const buttons=[12,36,0].map(range=>({...node('button'+range),dataset:{range},setAttribute(){},addEventListener(event,fn){this.click=fn;}}));
 const context=vm.createContext({console:{error(){}},Intl,Date,Number,Math,Error,document:{getElementById:node,querySelector:node,querySelectorAll:()=>buttons},fetch:async()=>({ok,json:async()=>payload})});
 vm.runInContext(source,context);
 await new Promise(resolve=>setImmediate(resolve));
 return {nodes,node,buttons};
}
(async()=>{
 let ui=await run(data);
 assert.match(ui.node('signal-title').textContent,/Hold|Sell|Awaiting/);
 assert.match(ui.node('chart').innerHTML,/<svg/);
 assert.equal((ui.node('history').innerHTML.match(/<tr>/g)||[]).length,10);
 assert.ok(!ui.node('chart').innerHTML.includes('NaN'));
 assert.equal(ui.node('table-average').textContent,ui.node('average').textContent);
 const est=structuredClone(data);est.history.at(-1).estimated=true;
 ui=await run(est);assert.match(ui.node('close-date').textContent,/estimated from last hourly price/);
 const off=structuredClone(data);delete off.history.at(-1).estimated;
 ui=await run(off);assert.match(ui.node('close-date').textContent,/adjusted close$/);
 const stale=structuredClone(data);stale.history=stale.history.slice(0,12);
 ui=await run(stale);assert.equal(ui.node('signal-title').textContent,'Awaiting updated data');assert.equal(ui.node('notice').hidden,false);
 ui=await run(null,false);assert.equal(ui.node('signal-title').textContent,'Signal unavailable');
 ui=await run({history:[]});assert.equal(ui.node('signal-title').textContent,'Signal unavailable');
 console.log('PASS: data rendering, 10-month chart and complete table, stale data, HTTP error, invalid data');
})().catch(e=>{console.error(e);process.exitCode=1;});
