import { Fragment } from "react";
import Link from "next/link";
import { IconChevronRight } from "@tabler/icons-react";
import styles from "./visitor-breadcrumb.module.css";

type BreadcrumbItem = { label: string; href?: string };

export function VisitorBreadcrumb({ items }: { items: BreadcrumbItem[] }) {
  return <nav className={styles.breadcrumb} aria-label="Breadcrumb">
    {items.map((item, index) => <Fragment key={index}>
      {index > 0 && <IconChevronRight size={16} aria-hidden="true" />}
      {index === items.length - 1
        ? <span aria-current="page">{item.label}</span>
        : item.href ? <Link href={item.href}>{item.label}</Link> : <span>{item.label}</span>}
    </Fragment>)}
  </nav>;
}
