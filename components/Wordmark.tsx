/** Do'kon nomi xiradan aniqqa o'tadi: sahifa oxiriga yetganda ko'zoynak taqqandek bo'ladi. Faqat shaffoflik o'zgaradi. */
export function Wordmark({ name }: { name: string }) {
  const size = Math.min(240, 1180 / (Math.max(name.length, 5) * 0.52))
  const text = <text x="600" y={size * 0.86} textAnchor="middle" fontSize={size} fontWeight="700" letterSpacing={-size * 0.03}>{name}</text>
  return (
    <svg className="wordmark" viewBox={`0 0 1200 ${Math.round(size * 1.12)}`} aria-hidden="true">
      <filter id="nom-xira" x="-5%" y="-30%" width="110%" height="160%"><feGaussianBlur stdDeviation={size * 0.075} /></filter>
      <linearGradient id="nom-nur" x1="0" y1="0" x2="1" y2="0.4"><stop offset="0" stopColor="#b9ffe6" /><stop offset="0.3" stopColor="#ffffff" /><stop offset="0.5" stopColor="#9fdcff" /><stop offset="0.75" stopColor="#c9c4ff" /><stop offset="1" stopColor="#ffffff" /></linearGradient>
      <g className="wordmark-blur" filter="url(#nom-xira)">{text}</g>
      <g className="wordmark-sharp" fill="url(#nom-nur)">{text}</g>
    </svg>
  )
}
