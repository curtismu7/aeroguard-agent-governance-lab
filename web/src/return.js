import { PROXY_PATHS } from "./handoff";

const ID = /^[A-Za-z0-9.-]{1,40}$/;
const isId = (v) => typeof v === "string" && ID.test(v);

// A hand-off return keeps only a known app and use-case id. Always remove both query parameters; keep the path, other parameters and hash.
export function takeReturn() {
  let q;
  try { q = new URLSearchParams(window.location.search); } catch { return null; }
  if (!q.has("returned") && !q.has("uc")) return null;
  const app = q.getAll("returned").length === 1 ? q.get("returned") : null;
  const uc = q.getAll("uc").length === 1 ? q.get("uc") : null;
  q.delete("returned"); q.delete("uc");
  try {
    const rest = q.toString();
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${rest ? `?${rest}` : ""}${window.location.hash}`);
  } catch { /* a blocked history API leaves the address alone */ }
  return isId(app) && isId(uc) && Object.hasOwn(PROXY_PATHS, app) ? { app, uc } : null;
}
