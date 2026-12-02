import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { DEFAULT_GOAL, DEFAULT_RAISED } from '@/lib/campaign'
import puppeteer from 'puppeteer-core'
import { PDFDocument } from 'pdf-lib'
import { existsSync } from 'fs'

// Hide UI chrome; keep slides in their original interactive layout
const HIDE_UI_CSS = `<style id="__pdf__">
  .nav-bar,.pdf-download-bar,#btn-prev,#btn-next,.nav-dots,.progress-bar{display:none!important;}
  .slide{transition:none!important;}
</style>`

function chromiumPath(): string {
  if (process.env.CHROMIUM_PATH) return process.env.CHROMIUM_PATH
  for (const p of ['/usr/bin/chromium-browser', '/usr/bin/chromium']) {
    if (existsSync(p)) return p
  }
  return '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
}

function publicBaseUrl(req: NextRequest): string {
  if (process.env.APP_BASE_URL) return process.env.APP_BASE_URL.replace(/\/$/, '')
  const host = req.headers.get('host') ?? 'localhost:3000'
  const proto = host.includes('localhost') ? 'http' : 'https'
  return `${proto}://${host}`
}

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  const proposal = await prisma.proposal.findUnique({
    where: { id: params.id },
    select: { slug: true, htmlSnapshot: true },
  })

  if (!proposal) {
    return new NextResponse('Proposta não encontrada.', { status: 404 })
  }

  const base = publicBaseUrl(req)
  const html = proposal.htmlSnapshot
    .replace(/\/(projecto-de-vida\/template\/assets\/)/g, `${base}/$1`)
    .replace('</head>', `${HIDE_UI_CSS}</head>`)

  const execPath = chromiumPath()
  console.log('[pdf] chromium:', execPath, '| base:', base)

  const browser = await puppeteer.launch({
    executablePath: execPath,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--font-render-hinting=none'],
  })

  try {
    const page = await browser.newPage()
    const campaign = await prisma.campaign.findUnique({ where: { id: 'main' } }).catch(() => null)
    const campaignData = { goal: campaign?.goal ?? DEFAULT_GOAL, raised: campaign?.raised ?? DEFAULT_RAISED }
    await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 2 })
    await page.setContent(html, { waitUntil: 'load', timeout: 30_000 })
    await page.evaluate((c) => {
      const w = window as unknown as { applyCampaign?: (d: { goal: number; raised: number }) => void }
      w.applyCampaign?.(c)
    }, campaignData)
    await page.evaluate(() =>
      document.fonts.ready.then(() => new Promise<void>((r) => setTimeout(r, 1000)))
    )

    // Count slides
    // Force all lazy images to load before screenshotting
    await page.evaluate(() => {
      document.querySelectorAll('img').forEach((img) => {
        (img as HTMLImageElement).loading = 'eager'
      })
    })
    await page.evaluate(() =>
      Promise.all(
        Array.from(document.images).map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((r) => { img.onload = () => r(); img.onerror = () => r() })
        )
      )
    )

    // Trigger last-slide background (loaded lazily via JS on goTo last)
    await page.evaluate(() =>
      new Promise<void>((resolve) => {
        const slides = document.querySelectorAll('.slide')
        const lastSlide = slides[slides.length - 1] as HTMLElement | null
        if (!lastSlide) { resolve(); return }
        const img = new Image()
        img.onload = () => { lastSlide.classList.add('bg-loaded'); resolve() }
        img.onerror = () => { lastSlide.classList.add('bg-loaded'); resolve() }
        img.src = 'assets/slide9-bg.jpg'
      })
    )

    const slideCount = await page.evaluate(() =>
      document.querySelectorAll('.slide').length
    )
    console.log('[pdf] slides:', slideCount)

    // Screenshot each slide individually at exact 1280×720
    const screenshots: Buffer[] = []
    for (let i = 0; i < slideCount; i++) {
      await page.evaluate((idx) => {
        document.querySelectorAll('.slide').forEach((s, j) => {
          const el = s as HTMLElement
          el.style.opacity = j === idx ? '1' : '0'
          el.style.pointerEvents = j === idx ? 'auto' : 'none'
        })
      }, i)
      // Brief wait for transitions
      await new Promise((r) => setTimeout(r, 300))
      const shot = await page.screenshot({
        type: 'jpeg',
        quality: 95,
        clip: { x: 0, y: 0, width: 1280, height: 720 },
      })
      screenshots.push(Buffer.from(shot))
    }

    // Build PDF: one JPEG per page at 1280×720 (each page = 13.333in × 7.5in at 96dpi)
    const pdf = await PDFDocument.create()
    for (const shot of screenshots) {
      const img = await pdf.embedJpg(shot)
      const page_ = pdf.addPage([1280, 720])
      page_.drawImage(img, { x: 0, y: 0, width: 1280, height: 720 })
    }

    const pdfBytes = await pdf.save()

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="proposta-${proposal.slug}.pdf"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (err) {
    console.error('[pdf] erro:', err)
    throw err
  } finally {
    await browser.close()
  }
}
