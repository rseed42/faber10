const el = id => document.getElementById(id);
const euro = value => new Intl.NumberFormat('en-IE', {style:'currency', currency:'EUR'}).format(value);
const monthName = month => new Date(month + '-01T12:00:00Z').toLocaleDateString('en-GB', {month:'short',year:'numeric',timeZone:'UTC'});
let history = [];
function drawChart(range) {
  const rows = range ? history.slice(-range) : history;
  const width=1060, height=300, left=58, right=18, top=24, bottom=40;
  const values=rows.flatMap(p => p.sma === null ? [p.close] : [p.close,p.sma]);
  const lo=Math.floor((Math.min(...values)-5)/10)*10, hi=Math.ceil((Math.max(...values)+5)/10)*10;
  const x=i=>left+i*(width-left-right)/(rows.length-1 || 1);
  const y=v=>top+(hi-v)/(hi-lo)*(height-top-bottom);
  let svg=`<svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="chart-title"><title id="chart-title">VWCE monthly adjusted close and 10-month moving average, ${monthName(rows[0].month)} to ${monthName(rows.at(-1).month)}</title>`;
  for(let i=0;i<=4;i++) {const v=lo+(hi-lo)*i/4;svg+=`<line x1="${left}" x2="${width-right}" y1="${y(v)}" y2="${y(v)}" stroke="#e9efeb"/><text x="${left-12}" y="${y(v)+4}" text-anchor="end" fill="#7b8a81" font-size="12">${v.toFixed(0)}</text>`;}
  const path=key=>rows.map((p,i)=>p[key]===null?'':`${i===0 || rows[i-1][key]===null?'M':'L'}${x(i)},${y(p[key])}`).join(' ');
  svg+=`<defs><linearGradient id="wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#357355" stop-opacity=".12"/><stop offset="1" stop-color="#357355" stop-opacity="0"/></linearGradient></defs><path d="${path('close')} L${x(rows.length-1)},${height-bottom} L${left},${height-bottom}Z" fill="url(#wash)"/><path d="${path('close')}" fill="none" stroke="#28674f" stroke-width="2.5"/><path d="${path('sma')}" fill="none" stroke="#c29550" stroke-width="2.3"/>`;
  rows.forEach((p,i)=>{svg+=`<circle cx="${x(i)}" cy="${y(p.close)}" r="6" fill="transparent"><title>${monthName(p.month)}: ${euro(p.close)}${p.sma!==null ? '; average '+euro(p.sma):''}</title></circle>`;});
  for(let j=0;j<5;j++){const i=Math.round(j*(rows.length-1)/4);svg+=`<text x="${x(i)}" y="${height-10}" text-anchor="${j===0?'start':j===4?'end':'middle'}" fill="#7b8a81" font-size="12">${monthName(rows[i].month)}</text>`;}
  el('chart').innerHTML=svg+'</svg>';
}
function render(data) {
  history=data.history;
  if(data.ticker!=='VWCE.DE' || !Array.isArray(history) || history.length<10 || history.some(p=>!/^\d{4}-\d{2}$/.test(p.month)||!Number.isFinite(p.close)||p.close<=0||!(p.sma===null||Number.isFinite(p.sma)))) throw new Error('Invalid data');
  const last=history.at(-1);
  if(!['invested','cash'].includes(last.signal)||!Number.isFinite(last.sma)) throw new Error('Invalid signal');
  const today=new Date(new Date().toLocaleString('en-US',{timeZone:'Europe/Berlin'}));
  const expected=new Date(Date.UTC(today.getFullYear(),today.getMonth()-1,1)).toISOString().slice(0,7);
  const stale=last.month<expected;
  const invested=last.signal==='invested';
  document.querySelector('.signal-card').classList.toggle('cash',!invested);
  el('signal-title').textContent=stale?'Awaiting updated data':invested?'Hold / add to VWCE':'Sell / stay in cash';
  el('signal-detail').textContent=stale?`The last available signal was ${invested?'hold / add':'sell / stay in cash'} for ${monthName(last.month)}. It is not the latest month-end signal.`:`VWCE closed ${last.close>last.sma?'above':last.close<last.sma?'below':'at'} its 10-month average. ${invested?'The strategy remains invested.':'The strategy calls for cash.'}`;
  el('signal-foot').textContent=`${stale?'Historical':'Confirmed'} signal · ${monthName(last.month)} close`;
  el('close').textContent=euro(last.close);el('average').textContent=euro(last.sma);
  const distance=(last.close/last.sma-1)*100;
  el('distance').textContent=`${distance>=0?'+':''}${distance.toFixed(2)}%`;
  el('distance-label').textContent=distance>=0?'Above the trend threshold':'Below the trend threshold';
  el('close-date').textContent=`${last.date} · adjusted close`;
  el('asof').textContent=`Signal month: ${monthName(last.month)} · Monthly review`;
  if(stale){el('notice').hidden=false;el('notice').textContent=`Data pending for ${monthName(expected)}. Updates run during the first week of each month; check the update workflow if this persists.`;}
  el('updated').textContent=`Source: Yahoo Finance · Updated ${new Date(data.updatedAt).toLocaleString('en-GB')}`;
  el('history').innerHTML=history.filter(p=>p.signal).slice(-6).reverse().map(p=>`<tr><td>${monthName(p.month)}</td><td>${euro(p.close)}</td><td>${euro(p.sma)}</td><td><span class="badge ${p.signal==='cash'?'cash':''}">${p.signal==='invested'?'Hold / add':'Cash'}</span></td></tr>`).join('');
  drawChart(36);
}
document.querySelectorAll('[data-range]').forEach(button=>button.addEventListener('click',()=>{if(!history.length)return;document.querySelectorAll('[data-range]').forEach(b=>{b.classList.toggle('active',b===button);b.setAttribute('aria-pressed',String(b===button));});drawChart(Number(button.dataset.range));}));
fetch('data/vwce.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw new Error('Data unavailable');return r.json();}).then(render).catch(error=>{console.error(error);history=[];el('signal-title').textContent='Signal unavailable';el('signal-detail').textContent='Verified monthly data could not be loaded. No portfolio action is indicated.';el('asof').textContent='Monthly data unavailable';document.querySelector('.signal-card').classList.add('unavailable');el('notice').hidden=false;el('notice').textContent='Try reloading the page. If this persists, check the GitHub data-update workflow.';});
