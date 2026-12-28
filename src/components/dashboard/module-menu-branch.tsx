"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { IconChevronDown, IconFileText } from "@tabler/icons-react";
import type { ModuleBranch } from "@/lib/module-hierarchy";
import styles from "./visitor-app-shell.module.css";

function containsPath(node: ModuleBranch, pathname: string): boolean {
  return pathname === "/dashboard/modules/" + node.id || node.children.some(child => containsPath(child, pathname));
}

export function ModuleMenuBranch({ node, pathname, collapsed, onExpand, nested = false, overview }: {
  node: ModuleBranch;
  pathname: string;
  collapsed: boolean;
  onExpand: () => void;
  nested?: boolean;
  overview: string;
}) {
  const href = "/dashboard/modules/" + node.id;
  const active = containsPath(node, pathname);
  const [open, setOpen] = useState(active);
  useEffect(() => { if (active) setOpen(true); }, [active, pathname]);
  const rowClass = nested ? styles.childLink : styles.moduleLink;
  const content = <><IconFileText size={18} aria-hidden />{!collapsed && <span>{node.name}</span>}</>;
  if (!node.children.length) return <Link href={href} className={rowClass} title={node.name}
    aria-label={node.name} aria-current={pathname === href ? "page" : undefined}>{content}</Link>;
  return <div>
    <button type="button" className={rowClass} aria-label={node.name} title={node.name}
      aria-expanded={!collapsed && open} data-active={active ? "parent" : undefined}
      onClick={() => { if (collapsed) onExpand(); setOpen(collapsed || !open); }}>
      {content}{!collapsed && <IconChevronDown size={15} className={styles.chevron} aria-hidden />}
    </button>
    {open && !collapsed && <div className={styles.children}>
      <Link href={href} className={styles.childLink} aria-current={pathname === href ? "page" : undefined}>
        <IconFileText size={16} aria-hidden /><span>{overview}</span>
      </Link>
      {node.children.map(child => <ModuleMenuBranch key={child.id} node={child} pathname={pathname}
        collapsed={false} onExpand={onExpand} nested overview={overview} />)}
    </div>}
  </div>;
}
