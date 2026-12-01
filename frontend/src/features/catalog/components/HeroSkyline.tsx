import { memo } from 'react'

interface Building {
  x: number
  width: number
  height: number
  windows: { x: number; y: number }[]
}

const WIDTH = 1440
const HEIGHT = 520
const WINDOW = 6

/**
 * Edificios fijos de la portada. Se generan una sola vez con una semilla, así el dibujo es siempre el mismo
 * (y los tests y el render del servidor no cambian entre corridas).
 */
const BUILDINGS: Building[] = (() => {
  let seed = 7
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  const buildings: Building[] = []
  let x = -20
  while (x < WIDTH) {
    const width = 48 + Math.round(random() * 70)
    const height = 140 + Math.round(random() * 300)
    const windows: Building['windows'] = []
    for (let wy = HEIGHT - height + 18; wy < HEIGHT - 24; wy += 16) {
      for (let wx = x + 10; wx < x + width - 10; wx += 14) {
        if (random() > 0.72) windows.push({ x: wx, y: wy })
      }
    }
    buildings.push({ x, width, height, windows })
    x += width + 4 + Math.round(random() * 10)
  }
  return buildings
})()

/** Dumb y decorativo: silueta de una ciudad de noche con ventanas encendidas, detrás de la portada. */
export const HeroSkyline = memo(function HeroSkyline() {
  return (
    <svg
      className="hero-skyline"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {BUILDINGS.map((building) => (
        <g key={building.x}>
          <rect
            className="hero-skyline__building"
            x={building.x}
            y={HEIGHT - building.height}
            width={building.width}
            height={building.height}
          />
          {building.windows.map((lit) => (
            <rect
              key={`${lit.x}-${lit.y}`}
              className="hero-skyline__window"
              x={lit.x}
              y={lit.y}
              width={WINDOW}
              height={WINDOW + 2}
            />
          ))}
        </g>
      ))}
    </svg>
  )
})
