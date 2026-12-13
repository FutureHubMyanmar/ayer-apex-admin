import type { ReactNode } from "react";

export type StatisticCard = { label: string; value: ReactNode; note?: ReactNode; tone?: string };
export type StatisticCardClasses = { container: string; card: string; label: string; valueRow: string; value?: string; badge: string };

export function StatisticCards({ cards, classes }: { cards: StatisticCard[]; classes: StatisticCardClasses }) {
  return <div className={classes.container}>
    {cards.map((card) => <div className={classes.card} key={card.label}>
      <span className={classes.label}>{card.label}</span>
      <div className={classes.valueRow}><strong className={classes.value}>{card.value}</strong>{card.note != null && <span className={`${classes.badge} ${card.tone ?? ""}`}>{card.note}</span>}</div>
    </div>)}
  </div>;
}
