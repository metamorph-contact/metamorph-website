import './style.css'

const canvas = document.querySelector('#particles')
const context = canvas.getContext('2d')
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
const phrases = ['Transforming Programming', 'Programming Transformation']

let width = 0
let height = 0
let ratio = 1
let particles = []
let targetsFrom = []
let targetsTo = []
let state = reducedMotion ? 'still' : 'noise'
let stateStartedAt = 0
let holdUntil = 0
let pointer = { x: -9999, y: -9999 }

const NOISE_DURATION = 1050
const HOLD_DURATION = 2100
const MORPH_DURATION = 1900

function sampleText(text) {
  const buffer = document.createElement('canvas')
  const bufferContext = buffer.getContext('2d')
  buffer.width = width
  buffer.height = height
  bufferContext.fillStyle = '#fff'
  bufferContext.textAlign = 'center'
  bufferContext.textBaseline = 'middle'

  const mobile = width < 700
  const lines = mobile ? text.split(' ') : [text]
  let fontSize = mobile ? 68 : 100
  const maxWidth = width * (mobile ? 0.92 : 0.9)
  bufferContext.font = `650 ${fontSize}px Inter, system-ui, sans-serif`
  const widestLine = Math.max(...lines.map((line) => bufferContext.measureText(line).width))
  if (widestLine > maxWidth) fontSize *= maxWidth / widestLine

  const lineHeight = fontSize * 1.04
  if (mobile && lines.length * lineHeight > height * 0.9) {
    fontSize = (height * 0.9 / lines.length) / 1.04
  }

  bufferContext.font = `650 ${fontSize}px Inter, system-ui, sans-serif`
  const finalLineHeight = fontSize * 1.04
  const firstLineY = height / 2 - ((lines.length - 1) * finalLineHeight) / 2
  lines.forEach((line, index) => {
    bufferContext.fillText(line, width / 2, firstLineY + index * finalLineHeight)
  })

  const pixels = bufferContext.getImageData(0, 0, width, height).data
  const points = []
  const gap = mobile ? 3 : 5
  const jitter = mobile ? 0.8 : 1.15

  for (let y = 0; y < height; y += gap) {
    for (let x = 0; x < width; x += gap) {
      if (pixels[(y * width + x) * 4 + 3] > 128) {
        points.push({
          x: x + (Math.random() - 0.5) * jitter,
          y: y + (Math.random() - 0.5) * jitter,
        })
      }
    }
  }

  return points
}

function equalize(points, count) {
  if (points.length === 0) return points
  const result = points.slice()
  let index = 0
  while (result.length < count) {
    result.push({ ...points[index % points.length] })
    index += 1
  }
  return result
}

function buildTargets() {
  targetsFrom = sampleText(phrases[0])
  targetsTo = sampleText(phrases[1])
  const count = Math.max(targetsFrom.length, targetsTo.length)
  targetsFrom = equalize(targetsFrom, count)
  targetsTo = equalize(targetsTo, count)

  for (let index = targetsTo.length - 1; index > 0; index -= 1) {
    const swapWith = Math.floor(Math.random() * (index + 1))
    ;[targetsTo[index], targetsTo[swapWith]] = [targetsTo[swapWith], targetsTo[index]]
  }

  particles = targetsFrom.map((target, index) => {
    const previous = particles[index]
    return previous ?? {
      x: target.x + (Math.random() - 0.5) * width * 0.75,
      y: target.y + (Math.random() - 0.5) * height * 1.3,
      velocityX: (Math.random() - 0.5) * 5,
      velocityY: (Math.random() - 0.5) * 5,
      tone: Math.random(),
      size: 0.55 + Math.random() * 0.85,
    }
  })
}

function resize() {
  ratio = Math.min(window.devicePixelRatio || 1, 2)
  width = Math.max(1, Math.floor(canvas.clientWidth))
  height = Math.max(1, Math.floor(canvas.clientHeight))
  canvas.width = width * ratio
  canvas.height = height * ratio
  context.setTransform(ratio, 0, 0, ratio, 0, 0)
  buildTargets()
  if (reducedMotion) drawStill()
}

function mix(from, to, progress) {
  return from + (to - from) * progress
}

function ease(progress) {
  return progress < 0.5
    ? 2 * progress * progress
    : 1 - Math.pow(-2 * progress + 2, 2) / 2
}

function drawNoise(progress) {
  context.clearRect(0, 0, width, height)
  const fade = progress < 0.72 ? 1 : 1 - (progress - 0.72) / 0.28
  const count = Math.floor((width * height) / 34 * fade)

  for (let index = 0; index < count; index += 1) {
    const gray = Math.round(95 + Math.random() * 155)
    context.fillStyle = `rgba(${gray}, ${gray}, ${gray}, ${0.05 + Math.random() * 0.22})`
    const size = Math.random() < 0.08 ? 1.5 : 0.8
    context.fillRect(Math.random() * width, Math.random() * height, size, size)
  }

  const scanY = ((progress * 1.7) % 1) * height
  const gradient = context.createLinearGradient(0, scanY - 18, 0, scanY + 18)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 0)')
  gradient.addColorStop(0.5, `rgba(255, 255, 255, ${0.08 * fade})`)
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  context.fillStyle = gradient
  context.fillRect(0, scanY - 18, width, 36)
}

function drawStill() {
  context.clearRect(0, 0, width, height)
  sampleText(phrases[0]).forEach((point) => {
    context.fillStyle = 'rgba(235, 235, 231, 0.92)'
    context.beginPath()
    context.arc(point.x, point.y, 1.25, 0, Math.PI * 2)
    context.fill()
  })
}

function drawParticles(progress, locking) {
  context.clearRect(0, 0, width, height)

  particles.forEach((particle, index) => {
    const from = targetsFrom[index]
    const to = targetsTo[index]
    if (!from || !to) return

    const targetX = mix(from.x, to.x, progress)
    const targetY = mix(from.y, to.y, progress)
    const stiffness = locking ? 0.1 : 0.045
    const damping = locking ? 0.72 : 0.78
    particle.velocityX = (particle.velocityX + (targetX - particle.x) * stiffness) * damping
    particle.velocityY = (particle.velocityY + (targetY - particle.y) * stiffness) * damping

    const pointerX = particle.x - pointer.x
    const pointerY = particle.y - pointer.y
    const pointerDistance = pointerX * pointerX + pointerY * pointerY
    if (pointerDistance < 6800) {
      const force = (6800 - pointerDistance) / 6800
      const distance = Math.sqrt(pointerDistance) || 1
      particle.velocityX += (pointerX / distance) * force * 3
      particle.velocityY += (pointerY / distance) * force * 3
    }

    particle.x += particle.velocityX
    particle.y += particle.velocityY

    const speed = Math.min(Math.hypot(particle.velocityX, particle.velocityY), 6)
    const shade = Math.round(mix(150, 244, particle.tone * 0.7 + (1 - speed / 6) * 0.3))
    const alpha = Math.min(0.48 + (1 - speed / 6) * 0.48, 0.96)
    context.fillStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha})`
    context.beginPath()
    context.arc(particle.x, particle.y, particle.size + speed * 0.1, 0, Math.PI * 2)
    context.fill()
  })
}

function animate(timestamp) {
  if (stateStartedAt === 0) stateStartedAt = timestamp

  if (state === 'noise') {
    const progress = Math.min((timestamp - stateStartedAt) / NOISE_DURATION, 1)
    drawNoise(progress)
    if (progress === 1) {
      state = 'hold'
      stateStartedAt = timestamp
      holdUntil = timestamp + HOLD_DURATION
      document.body.classList.add('hero-ready')
    }
    requestAnimationFrame(animate)
    return
  }

  if (state === 'hold' && timestamp > holdUntil) {
    state = 'morph'
    stateStartedAt = timestamp
  }

  let progress = 0
  if (state === 'morph') {
    const rawProgress = Math.min((timestamp - stateStartedAt) / MORPH_DURATION, 1)
    progress = ease(rawProgress)
    if (rawProgress === 1) {
      ;[targetsFrom, targetsTo] = [targetsTo, targetsFrom]
      state = 'hold'
      stateStartedAt = timestamp
      holdUntil = timestamp + HOLD_DURATION
      progress = 0
    }
  }

  drawParticles(progress, timestamp - stateStartedAt < 700 && state === 'hold')
  requestAnimationFrame(animate)
}

canvas.addEventListener('pointermove', (event) => {
  const bounds = canvas.getBoundingClientRect()
  pointer = { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
})

canvas.addEventListener('pointerleave', () => {
  pointer = { x: -9999, y: -9999 }
})

window.addEventListener('resize', resize)

resize()
if (reducedMotion) {
  drawStill()
  document.body.classList.add('hero-ready')
} else {
  requestAnimationFrame(animate)
}
