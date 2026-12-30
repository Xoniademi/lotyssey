const $ = id => document.getElementById(id);
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const fmt = n => n.toLocaleString('en-GB');
const pill = (s,warn=false) => '<span class="pill '+(warn?'warn':'')+'">'+esc(s)+'</span>';
let data, report, sourceName, ticket = 0;
document.documentElement.style.setProperty('--accent',meta.accent);
document.documentElement.style.setProperty('--tint',meta.tint);
$('title').textContent = meta.name;
$('mark').innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+meta.icon+'"/></svg>';
for (const id of ['headline','subtitle','field','hint']) $(id).textContent = meta[id];
function message(text) {
  report = null;
  $('export').disabled = $('save').disabled = true;
  $('report').replaceChildren();
  $('err').textContent = text;
  $('source').textContent = 'No active report';
}
function paint() {
  $('report').innerHTML = view(data,report);
  wire(data,report);
}
function run(raw, source, keep=false) {
  ticket++;
  $('editor').value = raw;
  try {
    const input = parse(raw);
    const result = solve(input);
    data = input;
    report = result;
    sourceName = source;
    if (!keep) resetView();
    $('source').textContent = source;
    $('err').textContent = '';
    $('export').disabled = $('save').disabled = false;
    paint();
  } catch(e) { message(e.message); }
}
function loadDemo() { run(JSON.stringify(demo,null,2),'Example data'); }
$('reset').onclick = loadDemo;
$('editor').oninput = () => { ticket++; message('Edits pending. Run analysis to refresh the report.'); };
$('apply').onclick = () => {
  run($('editor').value,'Edited data');
  if (report) $('edit').open = false;
  $('state').scrollIntoView();
};
$('open').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  const id = ++ticket;
  message('Reading file…');
  $('editor').value = '';
  try {
    check(file.size <= 4000000, 'File over 4 MB');
    const raw = new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    if (id === ticket) run(raw,'Imported data');
  } catch(e) { if (id === ticket) message('Choose a UTF-8 JSON file up to 4 MB.'); }
};
function download(value,kind) {
  if (!report) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  link.download = meta.name.toLowerCase()+'-'+kind+'.json';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
}
$('export').onclick = () => download(report,'report');
$('save').onclick = () => download(data,'input');
loadDemo();
