'use strict';

function check(ok, message) {
  if (!ok) throw new Error(message);
}
function shape(value, fields) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).sort().join(' ') === fields.split(' ').sort().join(' ') &&
    fields.split(' ').every(k => Object.hasOwn(value, k)), 'Expected fields: ' + fields);
}
function list(items, max, min = 1) {
  check(Array.isArray(items) && items.length >= min && items.length <= max,
    'Expected an array with ' + min + ' to ' + max + ' entries');
  return items;
}
function label(x) {
  check(typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9 ._:/-]{0,63}$/.test(x)
    && x.trim() === x, 'Expected a short printable identifier');
  return x;
}
function unique(values) {
  check(new Set(values).size === values.length, 'Duplicate identifier or record');
  return values;
}
function qty(x, min = 0) {
  check(Number.isSafeInteger(x) && x >= min && x <= 1e9, 'Invalid integer quantity or cost');
  return x;
}
function parse(text) {
  check(typeof text === 'string' && text.length <= 4000000, 'Input too large');
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('Invalid JSON'); }
  return data;
}

// Build a residual network. Node numbers are compact even for sparse lot IDs.
function route(model, destinations) {
  const {nodes, edges, order, suspect, sinks, total} = model;
  const src = nodes.length, dst = src + 1;
  const adj = Array.from({length: dst + 1}, () => []);
  function add(u, v, cap) {
    const f = {to:v, cap, rev:adj[v].length};
    adj[u].push(f);
    adj[v].push({to:u, cap:0, rev:adj[u].length - 1});
    return f;
  }
  const arcs = edges.map(e => add(e.u, e.v, e.units));
  const feeds = suspect.map(i => add(src, i, nodes[i].out));
  for (const i of destinations) add(i, dst, nodes[i].in);
  let volume = 0;
  while (true) {
    const depth = adj.map(() => -1);
    const q = [src];
    depth[src] = 0;
    for (const u of q) {
      for (const e of adj[u]) if (e.cap && depth[e.to] < 0) {
        depth[e.to] = depth[u] + 1;
        q.push(e.to);
      }
    }
    if (depth[dst] < 0) break;
    const cur = adj.map(() => 0);
    function send(u, amount) {
      if (u === dst) return amount;
      for (; cur[u] < adj[u].length; cur[u]++) {
        const e = adj[u][cur[u]];
        if (!e.cap || depth[e.to] !== depth[u] + 1) continue;
        const sent = send(e.to, Math.min(e.cap, amount));
        if (sent) {
          e.cap -= sent;
          adj[e.to][e.rev].cap += sent;
          return sent;
        }
      }
      return 0;
    }
    let sent;
    while ((sent = send(src, total))) volume += sent;
  }

  // Complete the partial max flow to an allocation of EVERY suspect unit.
  // Conservation leaves enough unused outgoing capacity at each internal node.
  const allocation = arcs.map((arc, k) => edges[k].units - arc.cap);
  const left = nodes.map(() => 0);
  suspect.forEach((s, k) => { left[s] = feeds[k].cap; });
  for (const u of order) {
    for (const k of nodes[u].next) {
      const amount = Math.min(left[u], edges[k].units - allocation[k]);
      allocation[k] += amount;
      left[u] -= amount;
      left[edges[k].v] += amount;
    }
    check(!nodes[u].out || left[u] === 0, 'Flow completion failed');
  }
  const received = nodes.map(() => 0);
  edges.forEach((e,k) => { received[e.v] += allocation[k]; });
  const sum = ids => ids.reduce((s,i) => s + received[i], 0);
  check(sum(sinks) === total && sum(destinations) === volume, 'Flow invariant failed');
  return {volume, allocation, receipts:sinks.map(i => ({id:nodes[i].id, units:received[i]}))};
}

function modelOf(data) {
  shape(data, 'moves suspect selected');
  const nodes = [], ids = new Map();
  function node(id) {
    label(id);
    if (!ids.has(id)) {
      ids.set(id, nodes.length);
      nodes.push({id, in:0, out:0, degree:0, next:[]});
    }
    return ids.get(id);
  }
  const edges = list(data.moves, 5000).map((m,k) => {
    shape(m, 'from to units');
    const u = node(m.from), v = node(m.to), units = qty(m.units, 1);
    nodes[u].out += units;
    nodes[u].next.push(k);
    nodes[v].in += units;
    nodes[v].degree++;
    return {u,v,units};
  });
  list(nodes, 800);
  const order = [], sinks = [];
  nodes.forEach((n,i) => {
    if (!n.in) order.push(i);
    if (!n.out) sinks.push(i);
    check(!n.in || !n.out || n.in === n.out, 'Unbalanced internal lot. Include remaining stock or scrap.');
  });
  for (const i of order) for (const k of nodes[i].next) {
    const v = edges[k].v;
    if (--nodes[v].degree === 0) order.push(v);
  }
  check(order.length === nodes.length, 'Cycle detected. Use a separate ID for each handling stage.');
  const read = names => unique(list(names, 800).map(id => ids.get(label(id))));
  const suspect = read(data.suspect), selected = read(data.selected);
  check(suspect.every(i => i !== undefined && !nodes[i].in), 'Suspect must be a source');
  check(selected.every(i => sinks.includes(i)), 'Select terminal shipments only');
  const total = suspect.reduce((sum,i) => sum + nodes[i].out, 0);
  return {nodes,edges,order,suspect,sinks,total,selected};
}

function solve(data) {
  const m = modelOf(data), set = new Set(m.selected);
  const max = route(m, m.selected);
  const away = route(m, m.sinks.filter(i => !set.has(i)));
  return {schema:1, total:m.total, selected:data.selected,
    terminal:m.sinks.map(i => ({id:m.nodes[i].id, units:m.nodes[i].in})),
    minimum:m.total - away.volume, maximum:max.volume,
    minimumWitness:{byMove:away.allocation, receipts:away.receipts},
    maximumWitness:{byMove:max.allocation, receipts:max.receipts}};
}
if (typeof module !== 'undefined') module.exports = {solve,parse};
