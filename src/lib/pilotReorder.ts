import type { FreshProduct, Order, Profile } from "./types";
export function pilotReorder(orders: Order[], storeId: string, products: FreshProduct[], profile: Profile) {
  const counts = new Map<string, number>();
  const latest = new Map<string, number>();
  for (const order of [...orders].sort((a,b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))) {
    if (order.storeId !== storeId || order.status === "annullato") continue;
    for (const id of new Set(order.lines.map(l => l.productId))) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
      if (!latest.has(id)) latest.set(id, order.lines.filter(l => l.productId === id).reduce((sum,l) => sum + (Number.isFinite(l.qty) && l.qty > 0 ? l.qty : 0), 0));
    }
  }
  // Pilot ingredient lists are incomplete: do not infer allergen safety from empty arrays.
  if (profile.health?.allergens?.length || profile.health?.notes?.trim()) return [];
  const disliked = (profile.disliked ?? "").toLowerCase().split(/[,;\n]+/).map(x => x.trim()).filter(x => x.length >= 3);
  return products.filter(p => {
    if (!counts.has(p.id)) return false;
    const name = (p.name + " " + p.desc).toLowerCase();
    if (disliked.some(x => name.includes(x))) return false;
    const diet = profile.diet;
    if (!["vegetariana","vegana","pescetariana"].includes(diet)) return true;
    if (p.category === "carne" || /rag[uù]|prosciutto|wurstel|würstel|pollo|salum|salsic|speck|mortadell|pancett|manzo|vitello|maiale|nduja|alette|carne|salame|soppressata|spianata/.test(name)) return false;
    if (diet !== "pescetariana" && (p.category === "pesce" || /pesce|tonno|acciug|sard|gamber/.test(name))) return false;
    if (p.animal?.some(a => diet === "vegana" || a === "carne" || (diet === "vegetariana" && a === "pesce"))) return false;
    if (diet === "vegana") return p.category === "ortofrutta" && /^olive$/.test(p.name.toLowerCase());
    return true;
  }).sort((a,b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.id.localeCompare(b.id)).slice(0,5).map(product => ({product, qty: latest.get(product.id) || (product.byWeight === false ? 1 : 3)}));
}
