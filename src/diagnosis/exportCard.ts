// Draws the result card onto a canvas from data (not from the DOM) and saves it
// as a PNG. Mirrors CurlCard: the same layout (cardLayout), baselines, and the
// card's pattern edge, which stays transparent between its waves.
import { characterFor, type HairLength } from '../character/character'
import { characterMarkup } from '../character/CharacterArt'
import { card as copy, cardSubtitle, diagnosis } from '../content/copy'
import { palette } from '../content/palette'
import { EDGE_DEPTH, EDGE_PERIOD } from '../ui/pattern'
import { CARD, cardEdge, cardHeight, exportFileName, gaugeRows, gaugeWidth, spreadX, wrapLines } from './cardLayout'
import type { CardData } from './types'

const SCALE = 3

const latin = (size: number, weight = 400) => `${weight} ${size}px ${CARD.latinStack}`
const text = (size: number, weight = 400) => `${weight} ${size}px ${CARD.textStack}`
const voice = (size: number) => `400 ${size}px ${CARD.voiceStack}`

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`image failed: ${url}`))
    img.src = url
  })
}

async function fontsReady() {
  await document.fonts.ready
  await Promise.all([latin(14), latin(14, 500), text(14), text(14, 600), voice(14)].map((f) => document.fonts.load(f, 'W13 BAL 가')))
}

/** Tracked text drawn letter by letter, since ctx.letterSpacing isn't everywhere. */
function trackedWidth(ctx: CanvasRenderingContext2D, s: string, tracking: number) {
  return [...s].reduce((sum, ch) => sum + ctx.measureText(ch).width, 0) + tracking * (s.length - 1)
}

function drawTracked(ctx: CanvasRenderingContext2D, s: string, x: number, baseline: number, tracking: number) {
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  let cursor = x
  for (const ch of s) {
    ctx.fillText(ch, cursor, baseline)
    cursor += ctx.measureText(ch).width + tracking
  }
}

/** The paper: a square-cut body and the pattern edge below it, one wave centered on the card. */
function drawPaper(ctx: CanvasRenderingContext2D, c: CardData, length: HairLength) {
  const W = CARD.width
  const H = cardHeight(c)
  const P = EDGE_PERIOD[cardEdge(c, length)]
  const D = EDGE_DEPTH
  ctx.fillStyle = palette.cream
  ctx.fillRect(0, 0, W, H)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, H - 0.5, W, D + 0.5)
  ctx.clip()
  ctx.beginPath()
  for (let x0 = W / 2 - P / 2 - Math.ceil(W / 2 / P) * P; x0 < W; x0 += P) {
    ctx.moveTo(x0, H)
    ctx.bezierCurveTo(x0 + P / 4, H, x0 + P / 4, H + D, x0 + P / 2, H + D)
    ctx.bezierCurveTo(x0 + (3 * P) / 4, H + D, x0 + (3 * P) / 4, H, x0 + P, H)
    ctx.closePath()
  }
  ctx.fill()
  ctx.restore()
}

function drawCard(ctx: CanvasRenderingContext2D, c: CardData, length: HairLength, character: HTMLImageElement) {
  const { head, art, marks, code, desc, gauges, banner } = CARD
  const ch = characterFor(c, length)
  drawPaper(ctx, c, length)

  ctx.drawImage(character, art.cx - art.side / 2, art.cy - art.side / 2, art.side, art.side)

  // WAVY | FINE | DENSE, spread across the inner width.
  ctx.fillStyle = palette.chocolate
  ctx.font = latin(head.size)
  const headTracking = head.tracking * head.size
  const words = copy.latinRow(c).flatMap((w, i) => (i > 0 ? ['|', w] : [w]))
  const xs = spreadX(words.map((w) => trackedWidth(ctx, w, headTracking)))
  words.forEach((w, i) => drawTracked(ctx, w, xs[i], head.baseline, headTracking))

  // L / S (/ XS) marks, then the 임시 tag.
  let x = marks.x
  for (const l of ch.lengths) {
    const on = l === ch.length
    const w = marks.w[l]
    ctx.fillStyle = on ? palette.chocolate : palette.stone
    ctx.fillRect(x, marks.y, w, marks.h)
    ctx.fillStyle = on ? palette.cream : palette.chocolate
    ctx.font = latin(marks.size)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(copy.lengthMark[l], x + w / 2, marks.y + marks.h / 2 + 0.5)
    x += w + marks.gap
  }
  x += marks.gap
  for (const t of c.tags.filter((tag) => tag !== 'growing').map(copy.tag)) {
    ctx.font = text(marks.tagSize, 600)
    const w = ctx.measureText(t).width + 2 * marks.tagPadX
    ctx.fillStyle = palette.oat
    ctx.fillRect(x, marks.y, w, marks.h)
    ctx.fillStyle = palette.chocolate
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(t, x + marks.tagPadX, marks.y + marks.h / 2 + 0.5)
    x += w + 2 * marks.gap
  }

  // The code, and the description whose last line sits on the code's baseline.
  ctx.fillStyle = palette.chocolate
  ctx.font = latin(code.size)
  drawTracked(ctx, c.code, CARD.padX, code.baseline, code.tracking * code.size)
  ctx.font = voice(desc.size)
  const lines = wrapLines(cardSubtitle(c), CARD.width - CARD.padX - desc.x, desc.lines, (s) => ctx.measureText(s).width)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  lines.forEach((line, i) => ctx.fillText(line, desc.x, desc.lastBaseline - (lines.length - 1 - i) * desc.line))

  // BAL ●●● POR ●●○ DMG ●○○
  ctx.font = latin(gauges.size)
  const rows = gaugeRows(c)
  const tracking = gauges.tracking * gauges.size
  const labelWs = rows.map((r) => trackedWidth(ctx, r.short, tracking))
  const lefts = spreadX(labelWs.map(gaugeWidth))
  const capMiddle = gauges.baseline - 0.357 * gauges.size
  rows.forEach((row, i) => {
    ctx.fillStyle = palette.chocolate
    drawTracked(ctx, row.short, lefts[i], gauges.baseline, tracking)
    const first = lefts[i] + labelWs[i] + gauges.labelGap
    row.dots.forEach((on, d) => {
      const dx = first + d * (gauges.dot + gauges.dotGap) + gauges.dot / 2
      ctx.beginPath()
      ctx.arc(dx, capMiddle, on ? gauges.dot / 2 : gauges.dot / 2 - 0.55, 0, Math.PI * 2)
      if (on) {
        ctx.fill()
      } else {
        ctx.lineWidth = 1.1
        ctx.strokeStyle = palette.chocolate
        ctx.stroke()
      }
    })
  })

  // The scalp note.
  if (c.scalpAlert) {
    const w = CARD.width - 2 * CARD.padX
    ctx.fillStyle = palette.oat
    ctx.fillRect(CARD.padX, banner.y, w, banner.h)
    ctx.fillStyle = palette.chocolate
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const tx = CARD.padX + banner.padX
    ctx.font = text(banner.headSize, 600)
    ctx.fillText(copy.alertHeading, tx, banner.y + banner.padY + banner.headSize)
    ctx.font = text(banner.bodySize)
    const lineH = banner.bodySize * banner.bodyLine
    const body = wrapLines(copy.alertBody, w - 2 * banner.padX, 2, (s) => ctx.measureText(s).width)
    body.forEach((line, i) => ctx.fillText(line, tx, banner.y + banner.padY + banner.headSize + 6 + lineH * (i + 1) - 3))
  }
}

/** The character at the export's pixel size, so the canvas never upscales it. */
function characterImage(c: CardData, length: HairLength): Promise<HTMLImageElement> {
  const svg = characterMarkup(characterFor(c, length).key, CARD.art.side * SCALE)
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)
}

export async function renderCardPng(c: CardData, length: HairLength): Promise<Blob> {
  await fontsReady()
  const character = await characterImage(c, length)
  const canvas = document.createElement('canvas')
  canvas.width = CARD.width * SCALE
  canvas.height = Math.ceil((cardHeight(c) + EDGE_DEPTH) * SCALE)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('no 2d context')
  ctx.scale(SCALE, SCALE)
  drawCard(ctx, c, length, character)
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))), 'image/png'),
  )
}

/** Shares on touch devices that can share files; otherwise downloads. */
export async function saveCard(c: CardData, length: HairLength): Promise<'saved' | 'cancelled'> {
  const blob = await renderCardPng(c, length)
  const name = exportFileName(c.code)
  const file = new File([blob], name, { type: 'image/png' })
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: diagnosis.export.shareTitle })
      return 'saved'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      throw error
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  return 'saved'
}
