import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  const campaign = await prisma.campaign.findUnique({ where: { id: 'main' } })
  return NextResponse.json(
    { goal: campaign?.goal ?? 6808, raised: campaign?.raised ?? 0 },
    { headers: { 'Cache-Control': 'no-store' } }
  )
}
