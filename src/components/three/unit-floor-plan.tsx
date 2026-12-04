import type { InteriorPlan } from "./unit-interior-plan";

export function UnitFloorPlan({ plan, label, selectedRoom, onSelectRoom }: {
  plan: InteriorPlan; label: string; selectedRoom?: string; onSelectRoom?: (id: string) => void;
}) {
  const { width, depth } = plan;
  // Draw the upper surfaces last, so the same furnishings are legible from above.
  const parts = [...plan.parts].sort((a, b) => (a.position[1] + a.size[1] / 2) - (b.position[1] + b.size[1] / 2));
  return (
    <svg role="img" aria-label={label} width="100%" height="100%" style={{ flex: 1, minHeight: 0 }}
      viewBox={[-width / 2 - 0.6, -depth / 2 - 0.6, width + 1.2, depth + 1.2].join(" ")}>
      {parts.map(({ position: [x, , z], size: [w, , d], color, shape }, i) => shape === "shade" || shape === "cylinder"
        ? <ellipse key={i} cx={x} cy={z} rx={w / 2} ry={d / 2} fill={color} stroke="#685e52" strokeWidth={0.018} />
        : <rect key={i} x={x - w / 2} y={z - d / 2} width={w} height={d} fill={color} stroke="#685e52" strokeWidth={0.018} />)}
      {onSelectRoom && plan.rooms.map(({ id, bounds }) => (
        <rect key={id} x={bounds.x - width / 2} y={bounds.z - depth / 2} width={bounds.width} height={bounds.depth}
          fill={id === selectedRoom ? "var(--sidebar-blue)" : "transparent"} fillOpacity={0.16}
          stroke={id === selectedRoom ? "var(--sidebar-blue)" : "none"}
          vectorEffect="non-scaling-stroke" strokeWidth={2} style={{ cursor: "pointer" }} onClick={() => onSelectRoom(id)} />
      ))}
    </svg>
  );
}
