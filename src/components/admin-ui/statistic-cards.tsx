import type { CSSProperties, ReactNode } from "react";
import styles from "./statistic-cards.module.css";

export type StatisticCard = { label: string; value: ReactNode; note?: ReactNode; tone?: string; description?: ReactNode; footer?: ReactNode };
export type StatisticCardClasses = { container: string; card: string; label: string; valueRow: string; value?: string; badge: string };

const defaultClasses: StatisticCardClasses = { container: styles.summary, card: styles.card, label: styles.label, valueRow: styles.valueRow, badge: styles.badge };

export function StatisticCards({ cards, classes = defaultClasses }: { cards: StatisticCard[]; classes?: StatisticCardClasses }) {
  return <div className={classes.container} style={{ "--statistic-columns": Math.max(1, Math.min(cards.length, 4)) } as CSSProperties}>
    {cards.map((card) => <div className={classes.card} key={card.label}>
      <span className={classes.label}>{card.label}</span>
      <div className={classes.valueRow}><strong className={classes.value}>{card.value}</strong>{card.note != null && <span className={`${classes.badge} ${(card.tone && styles[card.tone]) || card.tone || ""}`}>{card.note}</span>}</div>
      {card.description != null && <div className={styles.description}>{card.description}</div>}
      {card.footer != null && <div className={styles.footer}>{card.footer}</div>}
    </div>)}
  </div>;
}
