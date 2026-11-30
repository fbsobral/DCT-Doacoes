import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { generateSnapshot } from '@/lib/template'
import { auth } from '@clerk/nextjs/server'

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } }
) {
  const { userId } = await auth()
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const origin = _req.headers.get('origin')
  const host = _req.headers.get('host')
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const proposal = await prisma.proposal.findUnique({
    where: { id: params.id },
    include: { template: true },
  })

  if (!proposal) {
    return NextResponse.json({ error: 'Proposta não encontrada.' }, { status: 404 })
  }

  const htmlSnapshot = await generateSnapshot(
    proposal.template.slug,
    proposal.name,
    proposal.logoPath,
    proposal.artigo ?? 'A'
  )

  await prisma.proposal.update({ where: { id: params.id }, data: { htmlSnapshot } })

  const proto = _req.headers.get('x-forwarded-proto') ?? 'https'
  const fwdHost = _req.headers.get('x-forwarded-host') ?? _req.headers.get('host') ?? 'localhost:3000'
  return NextResponse.redirect(new URL('/admin', `${proto}://${fwdHost}`))
}
