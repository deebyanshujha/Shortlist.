import { useEffect, useRef } from 'react'

// Orthographic projection of a smooth height field. Draw back to front,
// filling each ridge to occlude the grid below it.
export default function Terrain() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const paint = () => {
      const dpr = Math.min(devicePixelRatio, 2)
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      canvas.width = w * dpr
      canvas.height = h * dpr
      ctx.scale((w * dpr) / 710, (h * dpr) / 310)
      const dark = document.documentElement.classList.contains('dark')
      const gaussian = (x: number, z: number, cx: number, cz: number, sx: number, sz: number) =>
        Math.exp(-(((x - cx) / sx) ** 2 + ((z - cz) / sz) ** 2))
      function point(i: number, j: number) {
        const z = j / 55,
          x = i * 9 + z * 154 - 175
        const height =
          146 * gaussian(x, z, 416 - 120 * z, 0.33, 94, 0.32) +
          93 * gaussian(x, z, 625, 0.22, 98, 0.3) +
          122 * gaussian(x, z, 586 - 65 * z, 0.78, 141, 0.28) +
          63 * gaussian(x, z, 208, 0.64, 112, 0.32) +
          16 * Math.sin(x / 57 + z * 7) +
          10 * Math.cos(x / 97 - z * 6)
        return [x, 149 + z * 140 - height]
      }
      ctx.lineWidth = 0.8
      for (let j = 0; j <= 55; j++) {
        const line = new Path2D()
        for (let i = 0; i <= 105; i++) {
          const [x, y] = point(i, j)
          if (!i) line.moveTo(x, y)
          else line.lineTo(x, y)
        }
        const level = 0.32 + 0.47 * Math.sin((j / 55) * Math.PI)
        ctx.fillStyle = dark ? '#1a1918' : '#fff7f1'
        const area = new Path2D(line)
        area.lineTo(900, 400)
        area.lineTo(-210, 400)
        area.closePath()
        ctx.fill(area)
        ctx.strokeStyle = 'rgba(253,101,39,' + level + ')'
        ctx.stroke(line)
        if (j < 55) {
          ctx.beginPath()
          for (let i = 0; i <= 105; i++) {
            const [x, y] = point(i, j),
              [x1, y1] = point(i, j + 1)
            ctx.moveTo(x, y)
            ctx.lineTo(x1, y1)
          }
          ctx.stroke()
        }
      }
    }
    const resize = new ResizeObserver(paint)
    resize.observe(canvas)
    const theme = new MutationObserver(paint)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
    return () => {
      resize.disconnect()
      theme.disconnect()
    }
  }, [])
  return <canvas className="terrain" ref={ref} aria-hidden="true" />
}
