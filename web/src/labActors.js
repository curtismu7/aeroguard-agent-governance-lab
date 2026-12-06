import { ACTORS } from "./evidence/lanes";

// This lab's own actors (owner-accepted deviation, docs/FINAL-UI-CONVERSION.md): PingOne, the lab's tool server and HIVE (represented, never
// called). They are added to the shared actor table here, once, at load, so the vendored evidence/lanes.js stays byte for byte equal to
// shared/evidence. An id already in the shared table is never overwritten.
export const LAB_ACTORS = {
  pingone: { label: "PingOne", initials: "P1", lane: "idp", role: "PingOne, the identity provider. It signs the user in (pi.flow), then issues the agent's token and runs both RFC 8693 token exchanges (the first stamps act = the agent).", sees: "credentials at sign-in (the password goes to it once) and every token it issues", never: "what the tool returns" },
  toolserver: { label: "Tool server", initials: "TS", lane: "mcp", role: "The tool server this lab ships (or an SE-hosted copy of it). It checks the delegated token itself, applies its own rules and runs the tool; no gateway sits in front of it in this path.", sees: "the delegated token and the tool call", never: "the user token, the user password or the agent secret" },
  hive: { label: "HIVE (not called)", initials: "HV", lane: "neutral", represented: true, role: "The back-end platform. It manages back-end data policy and which MCP servers may be used. This lab never calls it: its side is represented, not run, so no step in any run touches this lane.", sees: "nothing: the lab never calls it", never: "any call from this lab" },
};
for (const [id, actor] of Object.entries(LAB_ACTORS)) if (!Object.hasOwn(ACTORS, id)) ACTORS[id] = actor;
