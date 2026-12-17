import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { gsap } from 'gsap'
import { useStore } from '../lib/store.jsx'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'

// film look: vignette + animated grain + slight warm lift, applied after bloom
const FilmShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
    float rand(vec2 c){ return fract(sin(dot(c, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float d = distance(vUv, vec2(.5, .45));
      c.rgb *= smoothstep(.95, .25, d) * .55 + .45;
      c.rgb += (rand(vUv * 900. + uTime) - .5) * .045;
      c.rgb = mix(c.rgb, c.rgb * vec3(1.04, 1.0, .95), .5);
      gl_FragColor = c;
    }`,
}

const cssColor = (n) => '#' + new THREE.Color().setRGB(...getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim().split(/\s+/).map((x) => +x / 255), THREE.SRGBColorSpace).getHexString(THREE.SRGBColorSpace)

function skyTexture(mid) {
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 512
  const g = cv.getContext('2d').createLinearGradient(0, 0, 0, 512)
  const top = new THREE.Color(mid).multiplyScalar(0.45).getStyle(); g.addColorStop(0, top); g.addColorStop(0.55, mid); g.addColorStop(0.8, '#3D5A4E'); g.addColorStop(1, '#8A6E45')
  const ctx = cv.getContext('2d'); ctx.fillStyle = g; ctx.fillRect(0, 0, 4, 512)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t
}

function glowTexture(inner = 'rgba(255,214,150,1)', outer = 'rgba(255,176,32,0)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256
  const ctx = cv.getContext('2d'); const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  g.addColorStop(0, inner); g.addColorStop(0.25, 'rgba(255,190,90,.55)'); g.addColorStop(1, outer)
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t
}

// A low-poly patchwork of Malwa fields at golden hour. Mandi pins rise out of the
// land and price routes arc from one farm to each mandi. Camera drifts with the pointer
// and dollies down as the hero scrolls away.

const PALETTE = ['#C9A54A', '#8E9A3C', '#5E7F3A', '#3F6B3A', '#A87F45', '#D8B962', '#6E8B3D', '#7A5A35']

function height(x, z) {
  return (
    Math.sin(x * 0.11) * 1.1 + Math.cos(z * 0.09) * 1.2 + Math.sin((x + z) * 0.05) * 1.6 +
    Math.sin(x * 0.33 + z * 0.21) * 0.25
  ) * 0.55
}

function hash(a, b) {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}

export default function FieldScene({ className = '', trigger, delay = 0.2 }) {
  const mount = useRef(null)
  const { state } = useStore()
  const palette = state.palette || 'teal'
  const bloomOn = state.fx?.bloom !== false

  useEffect(() => {
    const el = mount.current
    if (!el) return
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      el.classList.add('no-webgl')
      return
    }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.1
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    el.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const C = { accent: cssColor('accent'), b900: cssColor('brand-900'), b500: cssColor('brand-500') }
    scene.background = skyTexture(C.b900)
    scene.fog = new THREE.Fog(new THREE.Color('#2F5550'), 22, 58)

    // low sun glow on the horizon (ignores fog so it reads through the haze)
    const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffffff', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }))
    sunGlow.position.set(-22, 5, -58); sunGlow.scale.set(46, 46, 1)
    scene.add(sunGlow)

    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200)
    const camBase = new THREE.Vector3(-4, 15, 30)
    camera.position.copy(camBase)
    const look = new THREE.Vector3(4, 0, 0)

    // ---- terrain: patchwork plots with crop rows baked into vertex colours
    const size = 150, seg = 280
    const geo = new THREE.PlaneGeometry(size, size, seg, seg)
    geo.rotateX(-Math.PI / 2)
    const pos = geo.attributes.position
    const colors = new Float32Array(pos.count * 3)
    const c = new THREE.Color()
    const plot = 5.2
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i)
      const y = height(x, z)
      pos.setY(i, y)
      // warp the grid a little so plots aren't perfect squares
      const wx = x + Math.sin(z * 0.15) * 1.4, wz = z + Math.cos(x * 0.13) * 1.4
      const px = Math.floor(wx / plot), pz = Math.floor(wz / plot)
      const h = hash(px, pz)
      c.set(PALETTE[Math.floor(h * PALETTE.length)])
      const ang = hash(pz, px) > 0.5 ? wx : wz
      const rows = 0.86 + Math.sin(ang * 6.2) * 0.14
      // bunds between plots
      const fx = wx / plot - px, fz = wz / plot - pz
      const edge = Math.min(fx, 1 - fx, fz, 1 - fz) < 0.035 ? 0.55 : 1
      const shade = rows * edge * (0.92 + y * 0.03)
      colors[i * 3] = c.r * shade
      colors[i * 3 + 1] = c.g * shade
      colors[i * 3 + 2] = c.b * shade
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geo.computeVertexNormals()
    const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true }))
    land.receiveShadow = true
    scene.add(land)

    // ---- trees along bunds
    const treeGeo = new THREE.ConeGeometry(0.38, 1.3, 6)
    treeGeo.translate(0, 0.65, 0)
    const treeMat = new THREE.MeshStandardMaterial({ color: '#244B30', roughness: 1, flatShading: true })
    const trees = new THREE.InstancedMesh(treeGeo, treeMat, 160)
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3()
    for (let i = 0; i < 160; i++) {
      const x = (hash(i, 3) - 0.5) * 70, z = (hash(7, i) - 0.5) * 60
      const sc = 0.7 + hash(i, i) * 0.9
      p3.set(x, height(x, z) - 0.05, z)
      s3.set(sc, sc * (0.9 + hash(i, 2) * 0.6), sc)
      m4.compose(p3, q, s3)
      trees.setMatrixAt(i, m4)
    }
    trees.castShadow = true
    scene.add(trees)

    // ---- mandi pins + price routes from one farm
    const farm = new THREE.Vector3(-6, 0, 6)
    farm.y = height(farm.x, farm.z)
    const mandis = [
      [6, -4, 1.0, true], [13, 3, 0.7], [-1, -10, 0.82], [17, -11, 0.6], [2, 9, 0.55], [-14, -4, 0.66], [9, -16, 0.5],
    ]
    const pinGroup = new THREE.Group()
    scene.add(pinGroup)
    const haldi = new THREE.Color(C.accent)
    const pins = []
    const routes = []
    mandis.forEach(([x, z, hgt, best]) => {
      const y = height(x, z)
      const g = new THREE.Group()
      g.position.set(x, y, z)
      const colH = 2.2 + hgt * 4.4
      const col = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.07, colH, 8),
        new THREE.MeshStandardMaterial({ color: best ? haldi : '#E9DFC4', emissive: best ? haldi : '#000', emissiveIntensity: best ? 0.6 : 0, roughness: 0.5 }),
      )
      col.position.y = colH / 2
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(best ? 0.36 : 0.24, 20, 14),
        new THREE.MeshStandardMaterial({ color: best ? haldi : '#ffffff', emissive: best ? haldi : '#E9DFC4', emissiveIntensity: best ? 2.4 : 0.5 }),
      )
      head.position.y = colH
      const base = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.55, 32), new THREE.MeshBasicMaterial({ color: best ? haldi : '#E9DFC4', transparent: true, opacity: 0.7, side: THREE.DoubleSide }))
      base.rotation.x = -Math.PI / 2
      base.position.y = 0.06
      col.castShadow = true
      g.add(col, head, base)
      g.scale.set(1, reduce ? 1 : 0.001, 1)
      pinGroup.add(g)
      pins.push({ g, base, best })

      // arc route
      const end = new THREE.Vector3(x, y + 0.1, z)
      const mid = farm.clone().lerp(end, 0.5)
      mid.y += 3 + farm.distanceTo(end) * 0.18
      const curve = new THREE.QuadraticBezierCurve3(farm.clone().setY(farm.y + 0.1), mid, end)
      const pts = curve.getPoints(80)
      const lg = new THREE.BufferGeometry().setFromPoints(pts)
      const line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: best ? haldi : '#E9DFC4', transparent: true, opacity: best ? 1 : 0.45 }))
      lg.setDrawRange(0, reduce ? 81 : 0)
      scene.add(line)
      routes.push({ lg, curve, best })
    })

    // farm marker
    const farmMark = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }))
    farmMark.position.copy(farm).add(new THREE.Vector3(0, 0.45, 0))
    farmMark.castShadow = true
    const roof = new THREE.Mesh(new THREE.ConeGeometry(0.8, 0.6, 4), new THREE.MeshStandardMaterial({ color: '#B5532F', flatShading: true }))
    roof.position.copy(farm).add(new THREE.Vector3(0, 1.2, 0))
    roof.rotation.y = Math.PI / 4
    scene.add(farmMark, roof)

    // travelling packets along the best route
    const packets = Array.from({ length: 3 }, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshBasicMaterial({ color: haldi }))
      m.visible = false
      scene.add(m)
      return m
    })

    // ---- dust motes drifting through the sunlight
    const DUST = 700
    const dGeo = new THREE.BufferGeometry()
    const dPos = new Float32Array(DUST * 3), dSeed = new Float32Array(DUST)
    for (let i = 0; i < DUST; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 60; dPos[i * 3 + 1] = Math.random() * 9 + 0.5; dPos[i * 3 + 2] = (Math.random() - 0.5) * 50
      dSeed[i] = Math.random() * 100
    }
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3))
    const dust = new THREE.Points(dGeo, new THREE.PointsMaterial({ map: glowTexture('rgba(255,236,200,1)', 'rgba(255,220,160,0)'), size: 0.22, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }))
    scene.add(dust)

    // ---- light
    scene.add(new THREE.HemisphereLight('#FCE7C0', C.b900, 0.9))
    const sun = new THREE.DirectionalLight('#FFD39A', 2.4)
    sun.position.set(-26, 18, -12)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 90 })
    scene.add(sun)
    const rim = new THREE.DirectionalLight(C.b500, 0.5)
    rim.position.set(20, 10, 25)
    scene.add(rim)

    // ---- post-processing: bloom on the lit pins and sun, then a film pass
    const composer = new EffectComposer(renderer)
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.75, 0.6, 0.78)
    if (bloomOn) composer.addPass(bloom)
    const film = new ShaderPass(FilmShader)
    composer.addPass(film)
    composer.addPass(new OutputPass())

    // ---- sizing
    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight
      renderer.setSize(w, h, false)
      composer.setSize(w, h)
      camera.aspect = w / h
      // pull the camera back on narrow screens
      camera.fov = w < 700 ? 52 : 38
      look.x = w < 900 ? 0 : 4
      camera.updateProjectionMatrix()
    }
    const ro = new ResizeObserver(resize)
    ro.observe(el)
    resize()

    // ---- intro timeline
    const prog = { route: 0, dolly: 0 }
    const tl = gsap.timeline({ delay })
    if (!reduce) {
      camera.position.set(-10, 26, 44)
      tl.to(camera.position, { x: camBase.x, y: camBase.y, z: camBase.z, duration: 2.6, ease: 'power3.inOut' }, 0)
      pins.forEach((p, i) => tl.to(p.g.scale, { y: 1, duration: 1.1, ease: 'elastic.out(1, 0.55)' }, 1.2 + i * 0.09))
      tl.to(prog, { route: 1, duration: 1.8, ease: 'power2.inOut' }, 1.6)
    }

    let st
    if (trigger?.current && !reduce) {
      st = ScrollTrigger.create({
        trigger: trigger.current, start: 'top top', end: 'bottom top', scrub: 0.6,
        onUpdate: (self) => { prog.dolly = self.progress },
      })
    }

    // pointer parallax
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
    const onMove = (e) => {
      const r = el.getBoundingClientRect()
      mouse.tx = ((e.clientX - r.left) / r.width - 0.5) * 2
      mouse.ty = ((e.clientY - r.top) / r.height - 0.5) * 2
    }
    addEventListener('pointermove', onMove)

    // only render while visible
    let visible = true
    const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting })
    io.observe(el)

    const clock = new THREE.Clock()
    let raf
    const tick = () => {
      raf = requestAnimationFrame(tick)
      if (!visible) return
      const t = clock.getElapsedTime()
      mouse.x += (mouse.tx - mouse.x) * 0.04
      mouse.y += (mouse.ty - mouse.y) * 0.04

      routes.forEach((r) => r.lg.setDrawRange(0, Math.floor(81 * prog.route)))
      pins.forEach((p, i) => {
        const k = 1 + Math.sin(t * 2 + i) * 0.15
        p.base.scale.set(k, k, k)
        p.base.material.opacity = p.best ? 0.55 + Math.sin(t * 3) * 0.35 : 0.5
      })
      const best = routes.find((r) => r.best)
      packets.forEach((m, i) => {
        m.visible = prog.route > 0.98
        const u = (t * 0.22 + i / packets.length) % 1
        best.curve.getPoint(u, m.position)
      })

      if (!reduce && tl.progress() === 1) {
        const d = prog.dolly
        camera.position.x = camBase.x + mouse.x * 1.8 + Math.sin(t * 0.08) * 1.2
        camera.position.y = camBase.y - d * 6 - mouse.y * 0.8
        camera.position.z = camBase.z - d * 9
      }
      // drift the dust
      const pa = dGeo.attributes.position.array
      for (let i = 0; i < DUST; i++) {
        pa[i * 3] += Math.sin(t * 0.3 + dSeed[i]) * 0.004 + 0.006
        pa[i * 3 + 1] += Math.cos(t * 0.4 + dSeed[i]) * 0.003
        if (pa[i * 3] > 30) pa[i * 3] = -30
      }
      dGeo.attributes.position.needsUpdate = true
      sunGlow.material.opacity = 0.85 + Math.sin(t * 0.6) * 0.08
      film.uniforms.uTime.value = t

      camera.lookAt(look)
      composer.render()
    }
    tick()

    return () => {
      cancelAnimationFrame(raf)
      tl.kill()
      st?.kill()
      ro.disconnect()
      io.disconnect()
      removeEventListener('pointermove', onMove)
      scene.traverse((o) => {
        o.geometry?.dispose()
        if (o.material) [].concat(o.material).forEach((m) => m.dispose())
      })
      composer.dispose?.()
      renderer.dispose()
      el.removeChild(renderer.domElement)
    }
  }, [trigger, palette, bloomOn]) // eslint-disable-line

  return <div ref={mount} className={className} aria-hidden="true" />
}
