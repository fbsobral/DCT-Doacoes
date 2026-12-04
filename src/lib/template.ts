import fs from 'fs/promises'
import path from 'path'

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export async function generateSnapshot(
  templateSlug: string,
  donorName: string,
  logoPath: string,
  artigo: string = 'A'
): Promise<string> {
  const templatePath = path.join(process.cwd(), 'projecto-de-vida', 'template', 'index.html')
  let html = await fs.readFile(templatePath, 'utf-8')

  // Fix relative asset paths → absolute so they resolve from any URL
  // The template lives at /projecto-de-vida/template/, so assets/ → /projecto-de-vida/template/assets/
  html = html.replace(/(src|href)="assets\//g, '$1="/projecto-de-vida/template/assets/')
  html = html.replace(/url\('assets\//g, "url('/projecto-de-vida/template/assets/")
  html = html.replace(/url\("assets\//g, 'url("/projecto-de-vida/template/assets/')
  // JS lazy-load: img.src = 'assets/...'
  html = html.replace(/img\.src = 'assets\//g, "img.src = '/projecto-de-vida/template/assets/")

  const safeName = escapeHtml(donorName)

  // Replace article and name placeholders
  html = html.replace(/\[ARTIGO\]/g, artigo.toUpperCase())
  html = html.replace(/\[artigo\]/g, artigo.toLowerCase())
  html = html.replace(/\[EMPRESA\]/g, safeName)
  html = html.replace(/\[Empresa\]/g, safeName)

  // Replace "Sua Logo" placeholder in slide 8 with the actual donor logo
  html = html.replace(
    /<div style="font-size:clamp\([^)]+\)[^"]*"[^>]*>Sua Logo<\/div>/,
    `<img src="${logoPath}" alt="${safeName}" style="max-width:96%; max-height:96px; object-fit:contain; display:block;">`
  )

  // Donor overlay injected right after the first slide's opening tag
  const overlay = `<div style="position:absolute; top:16px; right:clamp(28px,5vw,60px); z-index:100; display:flex; align-items:center; gap:10px; background:rgba(255,255,255,0.12); backdrop-filter:blur(8px); border:1px solid rgba(255,255,255,0.2); border-radius:10px; padding:8px 14px;">
  <img src="${logoPath}" alt="${safeName}" style="height:32px; width:auto; object-fit:contain; display:block;">
  <div style="font-size:11px; font-weight:600; color:rgba(255,255,255,0.85); letter-spacing:0.08em; text-transform:uppercase;">Proposta para ${safeName}</div>
</div>`

  html = html.replace(
    /(<div[^>]*class="[^"]*\bslide-1\b[^"]*"[^>]*>)/,
    `$1\n${overlay}`
  )

  return html
}

const GENERIC_CSS = `<style id="__generic__">
  .s6-logo-rect { display: none !important; }
</style>`

export async function generateGenericSnapshot(): Promise<string> {
  const templatePath = path.join(process.cwd(), 'projecto-de-vida', 'template', 'index.html')
  let html = await fs.readFile(templatePath, 'utf-8')

  // Fix relative asset paths (same as generateSnapshot)
  html = html.replace(/(src|href)="assets\//g, '$1="/projecto-de-vida/template/assets/')
  html = html.replace(/url\('assets\//g, "url('/projecto-de-vida/template/assets/")
  html = html.replace(/url\("assets\//g, 'url("/projecto-de-vida/template/assets/')
  html = html.replace(/img\.src = 'assets\//g, "img.src = '/projecto-de-vida/template/assets/")

  // Generic text: slides that mention the company name
  html = html.replace(
    /COMO \[ARTIGO\] <span[^>]*>\[EMPRESA\]<\/span> PODE CONTRIBUIR\?/,
    'COMO SUA EMPRESA PODE CONTRIBUIR?'
  )

  html = html.replace(
    /O QUE <span[^>]*>\[EMPRESA\]<\/span> GANHA SENDO PARCEIRA\?/,
    'O QUE SUA EMPRESA GANHA SENDO PARCEIRA?'
  )

  html = html.replace(
    /COM R\$ 340, \[ARTIGO\] <span[^>]*>\[EMPRESA\]<\/span> JÁ AJUDA 1 JOVEM/g,
    'COM R$ 340, SUA EMPRESA JÁ AJUDA 1 JOVEM'
  )

  html = html.replace(
    /Com R\$ 340 \[artigo\] <strong>\[EMPRESA\]<\/strong> ajuda/,
    'Com R$ 340 <strong>a sua empresa</strong> ajuda'
  )

  // Clean up any remaining placeholders
  html = html.replace(/\[ARTIGO\]/g, 'A')
  html = html.replace(/\[artigo\]/g, 'a')
  html = html.replace(/\[EMPRESA\]/g, '')
  html = html.replace(/\[Empresa\]/g, '')

  // Hide logo rect (requires company logo) + inject generic CSS
  html = html.replace('</head>', `${GENERIC_CSS}</head>`)

  return html
}
