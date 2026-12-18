"use client";

import { createContext, Fragment, useContext } from "react";
import Link from "next/link";
import { IconChevronRight } from "@tabler/icons-react";
import styles from "./visitor-breadcrumb.module.css";

type BreadcrumbItem = { label: string; href?: string };

type BreadcrumbRoute = { home?: BreadcrumbItem; parent?: BreadcrumbItem & { en: string }; section?: BreadcrumbItem; current?: string };
export const BreadcrumbContext = createContext<BreadcrumbRoute>({});

export function VisitorBreadcrumb({ items: custom, title }: { items?: BreadcrumbItem[]; title?: string }) {
  const { home, parent, section, current } = useContext(BreadcrumbContext);
  const label = title ?? current;
  const items: BreadcrumbItem[] = custom ? [...custom] : [
    ...(section ? [section] : []),
    ...(label ? [{ label }] : []),
  ];
  // Keep record names, IDs and return links supplied by detail and form pages.
  if (home && items[0]?.href === home.href) items.shift();
  const first = items[0];
  if (parent && custom && first && (first.label === parent.en || (first.href && first.href === parent.href))) {
    items[0] = { ...first, label: parent.label };
  } else if (parent && (!custom || (first?.href && first.label !== parent.label && !first.href.startsWith("/dashboard/overview/")))) {
    items.unshift(parent);
  }
  if (!items.length) return null;
  if (home && items[0].href !== home.href) items.unshift(home);
  return <nav className={styles.breadcrumb} aria-label="Breadcrumb">
    {items.map((item, index) => <Fragment key={index}>
      {index > 0 && <IconChevronRight size={16} aria-hidden="true" />}
      {index === items.length - 1
        ? <span aria-current="page">{item.label}</span>
        : item.href ? <Link href={item.href}>{item.label}</Link> : <span>{item.label}</span>}
    </Fragment>)}
  </nav>;
}
