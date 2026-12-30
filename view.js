const meta = {
  name:'Lotyssey',accent:'#114d45',tint:'#d9eee5',icon:'M3 5h6l6 14h6M3 19h6l6-14h6M18 2l3 3-3 3M18 16l3 3-3 3',
  field:'01   /   Parts traceability',
  headline:'Where did the suspect parts go?',
  subtitle:'Choose a group of shipments. See how many units they must have received and how many they could have received, even after lots were combined.',
  hint:'Use one ID per handling stage. Every internal stage must balance. Record leftover stock as a destination. Quantities count intact, interchangeable parts.'
};
let endpoint;
function resetView(){ endpoint='minimum'; }
function view(d,r) {
  const selected = new Set(r.selected);
  const w = r[endpoint+'Witness'];
  const lo = 100*r.minimum/r.total, hi = 100*r.maximum/r.total;
  return `<div class="split"><div class="stack"><section class="pane hero">
    <span class="eyebrow">Suspect units in selection</span>
    <strong class="big">${fmt(r.minimum)}${r.minimum===r.maximum?'':' – '+fmt(r.maximum)}</strong>
    <p>${r.minimum ? 'At least '+fmt(r.minimum)+' must be in this group.' : 'This group could have received none.'} ${fmt(r.total-r.maximum)} or more must be elsewhere.</p>
    <div class="track"><i style="left:min(calc(100% - 2px),${lo}%);width:${hi-lo}%"></i></div>
    <div class="row"><small>0 units</small><small>${fmt(r.total)} suspect units</small></div>
    </section><section class="pane"><h2>One possible allocation</h2>
    <div class="toolbar">${['minimum','maximum'].map(x=>`<button aria-pressed="${endpoint===x}" id="${x}">At ${x}</button>`).join('')}</div>
    ${w.receipts.map(x=>`<div class="row"><span>${esc(x.id)} ${selected.has(x.id)?pill('Selected'):''}</span><b>${fmt(x.units)}</b></div>`).join('')}
    <p>These counts can occur together. Adding separate worst cases can double-count the same units.</p></section></div>
    <div class="stack"><section class="pane"><h2>Shipments · ${selected.size} selected</h2>
    ${r.terminal.map((x,i)=>`<label class="row"><input type="checkbox" data-i="${i}" ${selected.has(x.id)?'checked':''} ${selected.size===1&&selected.has(x.id)?'disabled':''}>${esc(x.id)} <small>${fmt(x.units)} total</small></label>`).join('')}
    <p>Leave at least one shipment selected.</p></section>
    <section class="pane"><h2>Source lots</h2><p>${d.suspect.map(esc).join(', ')}</p><hr><small>Applies to countable units that stay intact. Missing records, contamination transfer and known routing constraints need separate review.</small></section></div></div>
    <details><summary>Trace ${d.moves.length} movements at the ${endpoint}</summary>${d.moves.map((m,k)=>`<div class="row"><span>${esc(m.from)} → ${esc(m.to)}</span><strong>${fmt(w.byMove[k])} of ${fmt(m.units)}</strong></div>`).join('')}</details>`;
}
function wire(d,r) {
  for (const x of ['minimum','maximum']) $(x).onclick = () => { endpoint=x; paint(); $(x).focus({preventScroll:true}); };
  for (const box of document.querySelectorAll('[data-i]')) box.onchange = () => {
    const selected = Array.from(document.querySelectorAll('[data-i]:checked'),item=>r.terminal[Number(item.dataset.i)].id);
    run(JSON.stringify({...d,selected},null,2),sourceName,true);
    document.querySelector('[data-i="'+box.dataset.i+'"]')?.focus({preventScroll:true});
  };
}
