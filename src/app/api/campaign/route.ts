import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET() {
  let goal = 6808
  let raised = 0
  try {
    const campaign = await prisma.campaign.findUnique({ where: { id: 'main' } })
    if (campaign) {
      goal = campaign.goal
      raised = campaign.raised
    }
  } catch (err) {
    console.error('campaign read failed', err)
  }
  return NextResponse.json({ goal, raised }, { headers: { 'Cache-Control': 'no-store' } })
}
