# Lotyssey

**Bristol might have received zero suspect parts. So might Leeds. Together they received at least 40.**

by [XoniAdemi](https://github.com/XoniAdemi) · MIT

Two batches of identical bearings were tipped into a sorting bin. The movement ledger survived. The labels on individual bearings didn't. A supplier flags Batch 47, and a depot manager wants to know how many parts to account for across two sites.

Open **index.html** in a modern browser. Untick Leeds, then select Leeds and untick Bristol. Each site alone has a lower bound of zero. Select both. Switch between the two allocations and expand the movement list to check the arithmetic.

## What happened to the other twenty?

Batch 47 supplied 60 units to Sort A. Only 20 units left Sort A for destinations outside Bristol and Leeds. Even if those 20 all came from Batch 47, the two depots still received 40 between them. The other extreme is 60. Adding the individual upper bounds would give 80.

## Bring a ledger

Use **Open JSON** or edit the example in the page. The [example](examples/demo.json) is the complete input contract.

- Each entry in `moves` has `from`, `to` and a positive integer `units` up to one billion. Multiple rows between the same nodes are distinct movements. Give successive visits to the same bin different IDs.
- A source has only outbound movements. Every unit of each source in `suspect` belongs to the traced set. All other sources contribute zero traced units. Split a partially suspect source into separate input lots first.
- A shipment has only inbound movements. Put one or more terminal IDs in `selected`. A terminal may also represent scrap, losses or counted stock on hand.
- Every other node must have identical incoming and outgoing totals. Cycles and incomplete balances fail validation. Up to 800 nodes and 5,000 movements.

Check the ledger against inventory independently. An accidentally omitted incoming row can turn an internal bin into an apparent source. If the ledger is incomplete, the result may be misleading.

## How to check a result

The JSON report includes `minimum`, `maximum` and two complete feasible allocations. Each `byMove` array gives suspect units in input row order. Subtract those counts from the original quantities to recover the other units. Both colours conserve inventory. Save the input with the report.

The solver uses integer maximum flow over the movement graph. A super-source feeds the suspect lots. First maximise flow into the selected shipments. Then maximise flow into their complement and subtract from the total. To complete each witness, route all remaining supply through unused capacities in topological order. At any internal node, conservation guarantees that the remaining outbound capacity equals the unused inbound capacity. Every partial solution therefore extends to a full one.

The tests compare both extrema to explicit integer enumeration on 500 seeded split-and-recombine networks, then check capacity, balances and totals in both witnesses.

## When to stop

This model assumes intact interchangeable units, arbitrary allocation at a merge and no hidden routing constraints. It does not model physical transfer of contamination, continuous mixtures, component duplication, FIFO rules or uncertain counts. A zero minimum can still mean a positive maximum. Treat the report as an investigation aid. The responsible team makes any release or recall decision.

The name follows one lot on its Odyssey through a warehouse.

## Run locally

The browser version is self-contained. Open the extracted `index.html` in a browser that allows local scripts. No server or installation is required. For batch use, run these commands from this project's directory with Node.js 22 or newer.

```sh
node cli.js examples/demo.json
node cli.js - < examples/demo.json
node --test
node build.js
```

The CLI writes a JSON report to stdout. Exit 0 means the analysis completed, including cases with operational problems. Inspect the report before taking action. Exit 2 indicates an input or execution error. Treat any other nonzero status as failure.

Use UTF-8 JSON up to 4 MB with unique property names. The native JSON parser keeps the last repeated property. Reject duplicate keys upstream if your source can emit them. IDs are case-sensitive, 1–64 characters, starting with an ASCII letter or digit. Internal spaces, dots, underscores, colons, slashes and hyphens are allowed. Avoid trailing spaces.

The tools run locally and make no network requests. Reports may include input identifiers and operational details. Keep real files in a protected location outside the repository. The page holds edits in memory. Save your input before resetting or closing.

`engine.js` contains the calculation used by both interfaces. Edit `view.js`, `app.js` or `shell.html` for interface changes. Run `node build.js` to regenerate the standalone page. The workflow checks that it matches the source. Tests use a simulated document for script behaviour. The browser checklist is in [CHECKS.md](CHECKS.md).
