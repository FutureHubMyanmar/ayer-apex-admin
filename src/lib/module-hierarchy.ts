export type ModuleLink = { id: string; name: string; parentId?: string };
export type ModuleBranch = ModuleLink & { children: ModuleBranch[] };

export function validParent(id: string, parentId: string, parents: Map<string, string | undefined>) {
  const seen = new Set([id]);
  let ancestor: string | undefined = parentId;
  while (ancestor) {
    if (!parents.has(ancestor) || seen.has(ancestor)) return false;
    seen.add(ancestor);
    ancestor = parents.get(ancestor);
  }
  return true;
}

export function moduleBranches(links: ModuleLink[]) {
  const nodes = new Map(links.map(link => [link.id, { ...link, children: [] } as ModuleBranch]));
  const roots: ModuleBranch[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId && nodes.get(node.parentId);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}
