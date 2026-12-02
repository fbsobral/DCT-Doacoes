import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { DEFAULT_GOAL, DEFAULT_RAISED } from '@/lib/campaign'

export const dynamic = 'force-dynamic'

export async function GET() {
  let goal = DEFAULT_GOAL
  let raised = DEFAULT_RAISED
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
