// Which options the card has on the dashboards of this home: the sensor then says what that card says.
const TYPE = "custom:simple-status-card";

/** The first Simple Status card in a dashboard's configuration: its options (without what only places it on a page), or null. */
export function cardIn(config) {
  const seen = new Set();
  const walk = (o) => {
    if (!o || typeof o !== "object" || seen.has(o)) return null;
    seen.add(o);
    if (Array.isArray(o)) { for (const x of o) { const f = walk(x); if (f) return f; } return null; }
    if (o.type === TYPE) { const { type, grid_options, layout_options, view_layout, visibility, ...opts } = o; return opts; }
    for (const k in o) { const f = walk(o[k]); if (f) return f; }
    return null;
  };
  return walk(config);
}

/**
 * Look through the dashboards (want: the address of one, such as "home", to look at only that one).
 * -> { options, where } of the first card found; { options: {}, where: null } when no dashboard has the card
 * (unsure: true when a dashboard could not be read, so one may have it after all).
 */
export async function options(link, want = "") {
  const one = String(want ?? "").trim().replace(/^\/+|\/+$/g, "");
  let paths = [one], unsure = false;
  if (!one) { // every dashboard, the one Home Assistant opens first before the others
    paths = [null];
    try { paths.push(...(await link.ask({ type: "lovelace/dashboards/list" })).map((d) => d.url_path).filter(Boolean)); } catch (_) { unsure = true; /* the first one, then */ }
  }
  for (const url_path of paths) {
    let cfg; try { cfg = await link.ask({ type: "lovelace/config", url_path, force: false }); } catch (e) { unsure ||= e?.code !== "config_not_found"; continue; } // (a dashboard Home Assistant makes by itself has nothing written down)
    const found = cardIn(cfg);
    if (found) return { options: found, where: url_path || "the first dashboard" };
  }
  return { options: {}, where: null, unsure };
}
