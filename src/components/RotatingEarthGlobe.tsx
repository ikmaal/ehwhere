import { mat3, mat4 } from 'gl-matrix'
import { useLayoutEffect, useRef, useState } from 'react'

const EARTH_TEXTURE = `${import.meta.env.BASE_URL}earth_globe_2k.jpg`

type RotatingEarthGlobeProps = {
  className?: string
  size?: number
}

function buildSphere(segments: number) {
  const vertices: number[] = []
  const uvs: number[] = []
  const indices: number[] = []

  for (let y = 0; y <= segments; y += 1) {
    const v = y / segments
    const phi = v * Math.PI
    for (let x = 0; x <= segments; x += 1) {
      const u = x / segments
      const theta = u * Math.PI * 2
      const sinPhi = Math.sin(phi)
      const cosPhi = Math.cos(phi)
      vertices.push(Math.cos(theta) * sinPhi, cosPhi, Math.sin(theta) * sinPhi)
      uvs.push(u, 1 - v)
    }
  }

  const row = segments + 1
  for (let y = 0; y < segments; y += 1) {
    for (let x = 0; x < segments; x += 1) {
      const a = y * row + x
      const b = a + row
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }

  return { vertices, uvs, indices }
}

function FlatEarthFallback({ size }: { size: number }) {
  const sphere = Math.round(size * 0.86)
  return (
    <div className="ranked-finding-earth__sphere ranked-finding-earth__sphere--fallback" style={{ width: sphere, height: sphere }}>
      <div className="ranked-finding-earth__track">
        <img className="ranked-finding-earth__map-img" src={EARTH_TEXTURE} alt="" draggable={false} />
        <img className="ranked-finding-earth__map-img" src={EARTH_TEXTURE} alt="" draggable={false} />
      </div>
    </div>
  )
}

export function RotatingEarthGlobe({ className, size = 220 }: RotatingEarthGlobeProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [mode, setMode] = useState<'webgl' | 'flat'>('webgl')
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio ?? 1, 2) : 2
  const pixelSize = Math.floor(size * dpr)

  useLayoutEffect(() => {
    if (mode === 'flat') return

    const canvas = canvasRef.current
    if (!canvas) return

    let disposed = false
    let raf = 0

    const fail = () => {
      if (!disposed) setMode('flat')
    }

    const gl = canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
    })
    if (!gl) {
      fail()
      return
    }

    const vert = `
      attribute vec3 a_position;
      attribute vec2 a_uv;
      uniform mat4 u_matrix;
      uniform mat3 u_normalMatrix;
      varying vec2 v_uv;
      varying vec3 v_normal;
      void main() {
        v_uv = a_uv;
        v_normal = u_normalMatrix * a_position;
        gl_Position = u_matrix * vec4(a_position, 1.0);
      }
    `
    const frag = `
      precision mediump float;
      uniform sampler2D u_texture;
      uniform vec3 u_light;
      varying vec2 v_uv;
      varying vec3 v_normal;
      void main() {
        vec3 albedo = texture2D(u_texture, v_uv).rgb;
        vec3 n = normalize(v_normal);
        float diff = max(dot(n, normalize(u_light)), 0.0);
        gl_FragColor = vec4(albedo * (0.34 + diff * 0.86), 1.0);
      }
    `

    const compileShader = (type: number, source: string) => {
      const s = gl.createShader(type)
      if (!s) throw new Error('shader')
      gl.shaderSource(s, source)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'compile')
      return s
    }

    let program: WebGLProgram
    try {
      const vs = compileShader(gl.VERTEX_SHADER, vert)
      const fs = compileShader(gl.FRAGMENT_SHADER, frag)
      program = gl.createProgram()!
      gl.attachShader(program, vs)
      gl.attachShader(program, fs)
      gl.linkProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('link')
    } catch {
      fail()
      return
    }

    const mesh = buildSphere(56)
    const positionBuf = gl.createBuffer()
    const uvBuf = gl.createBuffer()
    const indexBuf = gl.createBuffer()
    if (!positionBuf || !uvBuf || !indexBuf) {
      fail()
      return
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.vertices), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.uvs), gl.STATIC_DRAW)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuf)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.indices), gl.STATIC_DRAW)

    const aPos = gl.getAttribLocation(program, 'a_position')
    const aUv = gl.getAttribLocation(program, 'a_uv')
    const uMatrix = gl.getUniformLocation(program, 'u_matrix')
    const uNormal = gl.getUniformLocation(program, 'u_normalMatrix')
    const uLight = gl.getUniformLocation(program, 'u_light')
    const uTex = gl.getUniformLocation(program, 'u_texture')

    const projection = mat4.create()
    const view = mat4.create()
    const model = mat4.create()
    const mvp = mat4.create()
    const normalMatrix = mat3.create()

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    const startRendering = (image: TexImageSource) => {
      if (disposed) return

      const tex = gl.createTexture()
      if (!tex) {
        fail()
        return
      }
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
      if (gl.getError() !== gl.NO_ERROR) {
        fail()
        return
      }

      const draw = (t: number) => {
        if (disposed) return

        const spin = reducedMotion ? 0.45 : t * 0.0003

        gl.viewport(0, 0, canvas.width, canvas.height)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
        gl.enable(gl.DEPTH_TEST)
        gl.disable(gl.CULL_FACE)

        mat4.perspective(projection, (50 * Math.PI) / 180, 1, 0.1, 20)
        mat4.identity(view)
        mat4.translate(view, view, [0, 0, -2.55])
        mat4.identity(model)
        mat4.rotateY(model, model, spin)
        mat4.rotateX(model, model, -0.2)
        mat4.multiply(mvp, view, model)
        mat4.multiply(mvp, projection, mvp)
        mat3.normalFromMat4(normalMatrix, model)

        gl.useProgram(program)
        gl.uniformMatrix4fv(uMatrix, false, mvp)
        gl.uniformMatrix3fv(uNormal, false, normalMatrix)
        gl.uniform3f(uLight, 0.75, 0.38, 0.92)

        gl.bindBuffer(gl.ARRAY_BUFFER, positionBuf)
        gl.enableVertexAttribArray(aPos)
        gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0)
        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf)
        gl.enableVertexAttribArray(aUv)
        gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0)
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, tex)
        gl.uniform1i(uTex, 0)
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuf)
        gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0)

        raf = requestAnimationFrame(draw)
      }

      raf = requestAnimationFrame(draw)
    }

    const img = new Image()
    const onReady = () => startRendering(img)
    img.onload = onReady
    img.onerror = () => fail()
    img.src = EARTH_TEXTURE
    if (img.complete && img.naturalWidth > 0) onReady()

    return () => {
      disposed = true
      cancelAnimationFrame(raf)
    }
  }, [mode, pixelSize])

  const rootClass = [
    className ?? 'ranked-finding-earth',
    mode === 'webgl' ? 'ranked-finding-earth--has-globe' : 'ranked-finding-earth--flat',
  ].join(' ')

  return (
    <div className={rootClass} style={{ width: size, height: size }} aria-hidden>
      <div className="ranked-finding-earth__halo" />
      <div className="ranked-finding-earth__glow" />
      {mode === 'flat' ? (
        <FlatEarthFallback size={size} />
      ) : (
        <canvas
          ref={canvasRef}
          className="ranked-finding-earth__canvas"
          width={pixelSize}
          height={pixelSize}
          style={{ width: size, height: size }}
        />
      )}
    </div>
  )
}