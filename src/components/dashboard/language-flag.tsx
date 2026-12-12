/** Bundled inline flags also work offline and cannot fail as image requests. */
export function LanguageFlag({ language, size = 24 }: { language: "en" | "mm"; size?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox={language === "mm" ? "0 0 180 120" : "0 0 190 100"}
      preserveAspectRatio="xMidYMid slice"
      width={size}
      height={size}
      role="img"
      aria-label={language === "mm" ? "Myanmar" : "English"}
      style={{ display: "block", flexShrink: 0, borderRadius: "50%", overflow: "hidden" }}
    >
      {language === "mm" ? <>
        <rect width="180" height="40" fill="#fecb00" />
        <rect y="40" width="180" height="40" fill="#34b233" />
        <rect y="80" width="180" height="40" fill="#ea2839" />
        <polygon fill="white" points="90,18 100.1,49.1 133,49.1 106.4,68.4 116.6,100 90,80.7 63.4,100 73.6,68.4 47,49.1 79.9,49.1" />
      </> : <>
        <rect width="190" height="100" fill="white" />
        {Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 200 / 13} width="190" height={100 / 13} fill="#b22234" />)}
        <rect width="76" height={700 / 13} fill="#3c3b6e" />
        {Array.from({ length: 9 }, (_, row) =>
          Array.from({ length: row % 2 ? 5 : 6 }, (_, col) => <path
            key={`${row}-${col}`}
            transform={`translate(${(col + (row % 2 ? 1 : 0.5)) * 76 / 6} ${(row + 1) * 70 / 13})`}
            fill="white"
            d="M0-3 0.7-1 2.9-0.9 1.2 0.4 1.8 2.4 0 1.2-1.8 2.4-1.2 0.4-2.9-0.9-0.7-1Z"
          />)
        )}
      </>}
    </svg>
  );
}
