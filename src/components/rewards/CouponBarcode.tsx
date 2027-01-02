import { useMemo } from 'react'

function hashBarcodeSeed(value: string): number {
  let hash = 0
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0
  }
  return hash || 1
}

type BarSegment = {
  x: number
  width: number
  dark: boolean
}

export function CouponBarcode({ value, className }: { value: string; className?: string }) {
  const { segments, totalWidth } = useMemo(() => {
    let seed = hashBarcodeSeed(value)
    const bars: BarSegment[] = []
    let x = 0
    const push = (width: number, dark: boolean) => {
      bars.push({ x, width, dark })
      x += width + 1
    }

    push(2, true)
    for (let index = 0; index < 52; index += 1) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      const dark = index % 2 === 0 ? seed % 2 === 0 : seed % 3 !== 0
      const width = 1 + (seed % 3)
      push(width, dark)
    }
    push(2, true)

    return { segments: bars, totalWidth: x }
  }, [value])

  return (
    <svg
      className={className}
      viewBox={`0 0 ${totalWidth} 40`}
      role="img"
      aria-label={`Barcode ${value}`}
    >
      <rect width={totalWidth} height={40} fill="#fafaf9" rx={2} />
      {segments.map((segment, index) =>
        segment.dark ? (
          <rect
            key={`${segment.x}-${index}`}
            x={segment.x}
            y={3}
            width={segment.width}
            height={34}
            fill="#14161a"
          />
        ) : null,
      )}
    </svg>
  )
}