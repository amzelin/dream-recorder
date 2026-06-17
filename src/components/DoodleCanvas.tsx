import { useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react'
import { BrushSettings, Point, CANVAS_BACKGROUND } from '../types/doodle'

interface DoodleCanvasProps {
  width: number
  height: number
  brush: BrushSettings
}

export interface DoodleCanvasRef {
  getImageData: () => string
  clearCanvas: () => void
  isCanvasBlank: () => boolean
  undo: () => boolean
  redo: () => boolean
  canUndo: () => boolean
  canRedo: () => boolean
  saveState: () => void
}

const DoodleCanvas = forwardRef<DoodleCanvasRef, DoodleCanvasProps>(
  ({ width, height, brush }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null)
    const contextRef = useRef<CanvasRenderingContext2D | null>(null)
    const dprRef = useRef<number>(1)

    // Drawing state - all refs to avoid re-renders
    const isDrawingRef = useRef(false)
    const lastPointRef = useRef<Point | null>(null)
    const pathPointsRef = useRef<Point[]>([])

    // Undo/redo stacks
    const undoStackRef = useRef<ImageData[]>([])
    const redoStackRef = useRef<ImageData[]>([])

    // Initialize canvas with proper DPR scaling
    const initCanvas = useCallback(() => {
      const canvas = canvasRef.current
      if (!canvas) return
      const dpr = window.devicePixelRatio || 1
      dprRef.current = dpr
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // Set actual pixel dimensions
      canvas.width = width * dpr
      canvas.height = height * dpr
      // Set CSS display dimensions
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`

      // Scale context so drawing coordinates are in CSS pixels
      ctx.scale(dpr, dpr)

      // Fill background
      ctx.fillStyle = CANVAS_BACKGROUND
      ctx.fillRect(0, 0, width, height)

      // Set default drawing settings
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      contextRef.current = ctx

      // Save initial blank state
      saveStateToHistory()
    }, [width, height])

    // Save current canvas state to undo stack
    const saveStateToHistory = useCallback(() => {
      const canvas = canvasRef.current
      const ctx = contextRef.current
      if (!canvas || !ctx) return

      const imageData = ctx.getImageData(0, 0, width * dprRef.current, height * dprRef.current)
      undoStackRef.current.push(imageData)
      if (undoStackRef.current.length > 50) {
        undoStackRef.current.shift()
      }
      redoStackRef.current = []
    }, [width, height])

    // Calculate canvas point from pointer event (CSS coordinates)
    const getCanvasPoint = useCallback((e: { clientX: number; clientY: number }): Point => {
      const canvas = canvasRef.current
      if (!canvas) return { x: 0, y: 0 }

      const rect = canvas.getBoundingClientRect()

      // Calculate position in CSS pixels
      const x = (e.clientX - rect.left)
      const y = (e.clientY - rect.top)

      return { x, y }
    }, [])

    // Calculate midpoint between two points
    const getMidPoint = (p1: Point, p2: Point): Point => ({
      x: (p1.x + p2.x) / 2,
      y: (p1.y + p2.y) / 2
    })

    // Generate interpolated points between two points
    const interpolatePoints = (from: Point, to: Point, maxDistance: number): Point[] => {
      const dx = to.x - from.x
      const dy = to.y - from.y
      const distance = Math.hypot(dx, dy)

      if (distance <= maxDistance) {
        return [to]
      }

      const steps = Math.ceil(distance / maxDistance)
      const points: Point[] = []
      for (let i = 1; i <= steps; i++) {
        const t = i / steps
        points.push({
          x: from.x + dx * t,
          y: from.y + dy * t
        })
      }
      return points
    }

    // Configure brush style on context
    const applyBrushStyle = useCallback((
      ctx: CanvasRenderingContext2D,
      brushSettings: BrushSettings
    ) => {
      const { type, size, color, opacity } = brushSettings

      ctx.globalAlpha = opacity
      ctx.lineWidth = size
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'

      if (type === 'eraser') {
        ctx.globalCompositeOperation = 'destination-out'
        ctx.strokeStyle = 'rgba(0,0,0,1)'
      } else {
        ctx.globalCompositeOperation = 'source-over'
        ctx.strokeStyle = color
      }
    }, [])

    // Reset context after drawing
    const resetContextStyle = useCallback((ctx: CanvasRenderingContext2D) => {
      ctx.globalAlpha = 1
      ctx.globalCompositeOperation = 'source-over'
    }, [])

    // Start a new stroke
    const startDrawing = useCallback((e: { clientX: number; clientY: number; pointerId: number; preventDefault: () => void }) => {
      e.preventDefault()
      const canvas = canvasRef.current
      if (!canvas) return

      isDrawingRef.current = true
      const point = getCanvasPoint(e as any)
      lastPointRef.current = point
      pathPointsRef.current = [point]

      // Capture pointer for smooth tracking
      canvas.setPointerCapture(e.pointerId)

      const ctx = contextRef.current
      if (!ctx) return

      // Apply brush style and draw initial dot
      applyBrushStyle(ctx, brush)
      ctx.beginPath()
      ctx.arc(point.x, point.y, brush.size / 2, 0, Math.PI * 2)
      ctx.fill()

      resetContextStyle(ctx)
    }, [brush, getCanvasPoint, applyBrushStyle, resetContextStyle])

    // Continue drawing stroke
    const continueDrawing = useCallback((e: { clientX: number; clientY: number; pointerId: number; preventDefault: () => void }) => {
      if (!isDrawingRef.current) return
      e.preventDefault()

      const canvas = canvasRef.current
      const ctx = contextRef.current
      if (!canvas || !ctx || !lastPointRef.current) return

      const currentPoint = getCanvasPoint(e)

      // Interpolate points to avoid gaps when moving fast
      const maxDistance = Math.max(brush.size * 0.5, 4)
      const newPoints = interpolatePoints(lastPointRef.current, currentPoint, maxDistance)

      // Draw each interpolated segment smoothly
      applyBrushStyle(ctx, brush)

      for (const point of newPoints) {
        const from = lastPointRef.current!
        const to = point
        const midPoint = getMidPoint(from, to)

        ctx.beginPath()
        ctx.moveTo(from.x, from.y)
        ctx.quadraticCurveTo(to.x, to.y, midPoint.x, midPoint.y)
        ctx.stroke()

        lastPointRef.current = point
      }

      pathPointsRef.current.push(currentPoint)
      resetContextStyle(ctx)
    }, [brush, getCanvasPoint, interpolatePoints, applyBrushStyle, resetContextStyle])

    // End current stroke
    const stopDrawing = useCallback((e: { pointerId: number }) => {
      if (!isDrawingRef.current) return

      const canvas = canvasRef.current
      if (canvas && e.pointerId) {
        try {
          canvas.releasePointerCapture(e.pointerId)
        } catch {
          // Ignore release errors
        }
      }

      isDrawingRef.current = false

      // Save state after stroke ends (not during)
      saveStateToHistory()

      lastPointRef.current = null
      pathPointsRef.current = []
    }, [saveStateToHistory])

    // Handle pointer cancel (same as pointer up)
    const handlePointerCancel = useCallback((e: { pointerId: number }) => {
      stopDrawing(e)
    }, [stopDrawing])

    useImperativeHandle(ref, () => ({
      getImageData: () => {
        const canvas = canvasRef.current
        if (!canvas) return ''
        return canvas.toDataURL('image/png').replace(/^data:image\/png;base64,/, '')
      },
      clearCanvas: () => {
        const ctx = contextRef.current
        if (!ctx) return
        // Save current state BEFORE clearing (for undo)
        saveStateToHistory()
        // Clear and fill with background
        ctx.fillStyle = CANVAS_BACKGROUND
        ctx.fillRect(0, 0, width, height)
      },
      isCanvasBlank: () => {
        const canvas = canvasRef.current
        const ctx = contextRef.current
        if (!canvas || !ctx) return true

        const imageData = ctx.getImageData(0, 0, width * dprRef.current, height * dprRef.current)
        const data = imageData.data

        // Parse background color
        const bgColor = { r: 254, g: 254, b: 254 } // #fefefe
        const tolerance = 5

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const a = data[i + 3]

          // If pixel is not fully transparent and not background color, canvas has content
          if (a > 0) {
            if (Math.abs(r - bgColor.r) > tolerance ||
                Math.abs(g - bgColor.g) > tolerance ||
                Math.abs(b - bgColor.b) > tolerance) {
              return false
            }
          }
        }
        return true
      },
      undo: () => {
        if (undoStackRef.current.length <= 1) return false
        const ctx = contextRef.current
        if (!ctx) return false

        redoStackRef.current.push(ctx.getImageData(0, 0, width * dprRef.current, height * dprRef.current))
        undoStackRef.current.pop()
        ctx.putImageData(undoStackRef.current[undoStackRef.current.length - 1], 0, 0)
        return true
      },
      redo: () => {
        if (redoStackRef.current.length === 0) return false
        const ctx = contextRef.current
        if (!ctx) return false

        const imageData = redoStackRef.current.pop()!
        undoStackRef.current.push(imageData)
        ctx.putImageData(imageData, 0, 0)
        return true
      },
      canUndo: () => undoStackRef.current.length > 1,
      canRedo: () => redoStackRef.current.length > 0,
      saveState: saveStateToHistory
    }), [width, height, saveStateToHistory])

    // Initialize canvas on mount
    useEffect(() => {
      initCanvas()
    }, [initCanvas])

    return (
      <div className="relative">
        <canvas
          ref={canvasRef}
          className="rounded-2xl shadow-lg cursor-crosshair touch-none bg-[#fefefe]"
          style={{
            boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15), 0 0 0 1px rgba(0, 0, 0, 0.05)',
            touchAction: 'none',
            userSelect: 'none',
            WebkitUserSelect: 'none'
          }}
          onPointerDown={startDrawing}
          onPointerMove={continueDrawing}
          onPointerUp={stopDrawing}
          onPointerCancel={handlePointerCancel}
          onPointerLeave={handlePointerCancel}
        />
      </div>
    )
  }
)

DoodleCanvas.displayName = 'DoodleCanvas'

export default DoodleCanvas