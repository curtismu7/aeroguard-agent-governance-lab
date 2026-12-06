// Criterion 22 (final UI standard): step titles are plain English. The engine titles three protocol steps by their JSON-RPC method (from the
// shared hop catalog); the page shows these words instead. The method itself stays on the hop's request, which the call line and the step
// detail show (criterion 19), so nothing is lost. The server's data is never changed (the four-pack golden pins it), only the copy the page draws.
const PLAIN = {
  "tools/list": "Ask the gateway for the tool list",
  "tools/list 401": "Ask for the tool list with no token: refused",
  "tools/call 401": "Call the tool with no token: refused",
};

// The same steps' sentences (hop.label, read by the agent column's "Now" line) open with the method: the page swaps only that opening.
const LEAD = [[/^tools\/list with no token:/, "Ask for the tool list with no token:"], [/^tools\/list with a token:/, "Ask for the tool list with a token:"], [/^tools\/call with no token:/, "Call the tool with no token:"]];
const plainLabel = (label) => { if (typeof label !== "string") return label; const hit = LEAD.find(([re]) => re.test(label)); return hit ? label.replace(hit[0], hit[1]) : label; };

export const plainTitle = (title) => (Object.hasOwn(PLAIN, title) ? PLAIN[title] : title);
const plainHop = (h) => {
  if (!h) return h;
  const title = Object.hasOwn(PLAIN, h.title) ? PLAIN[h.title] : h.title;
  const label = plainLabel(h.label);
  return title === h.title && label === h.label ? h : { ...h, title, label };
};
export const plainHops = (hops) => (Array.isArray(hops) ? hops.map(plainHop) : hops);
export const plainRun = (run) => (run && Array.isArray(run.hops) ? { ...run, hops: plainHops(run.hops) } : run);
