import { prisma } from '@/lib/prisma'
import { auth } from '@clerk/nextjs/server'
import { revalidatePath } from 'next/cache'
import { DEFAULT_GOAL, DEFAULT_RAISED } from '@/lib/campaign'

export const dynamic = 'force-dynamic'

async function saveCampaign(formData: FormData) {
  'use server'
  const { userId } = await auth()
  if (!userId) throw new Error('Unauthorized')

  const goal = Math.max(1, Math.round(Number(formData.get('goal'))))
  const raised = Math.max(0, Math.round(Number(formData.get('raised'))))
  if (!Number.isFinite(goal) || !Number.isFinite(raised)) return

  await prisma.campaign.upsert({
    where: { id: 'main' },
    update: { goal, raised },
    create: { id: 'main', goal, raised },
  })
  revalidatePath('/admin/campanha')
}

export default async function CampanhaPage() {
  const campaign = await prisma.campaign.findUnique({ where: { id: 'main' } })
  const goal = campaign?.goal ?? DEFAULT_GOAL
  const raised = campaign?.raised ?? DEFAULT_RAISED
  const pct = Math.min(100, Math.round((raised / goal) * 100))

  return (
    <div className="p-8 max-w-xl">
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Campanha</h1>
      <p className="text-sm text-gray-500 mb-6">
        Meta e valor já arrecadado. A barra de progresso na capa de todas as propostas lê estes valores.
      </p>

      <div className="mb-6">
        <div className="flex justify-between text-sm font-medium text-gray-700 mb-1">
          <span>R$ {raised.toLocaleString('pt-BR')} de R$ {goal.toLocaleString('pt-BR')}</span>
          <span>{pct}%</span>
        </div>
        <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
          <div className="h-full bg-[#0A1F6B]" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <form action={saveCampaign} className="space-y-4">
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Valor arrecadado (R$)</span>
          <input
            name="raised"
            type="number"
            min={0}
            step={1}
            defaultValue={raised}
            required
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </label>
        <label className="block">
          <span className="text-sm font-medium text-gray-700">Meta de arrecadação (R$)</span>
          <input
            name="goal"
            type="number"
            min={1}
            step={1}
            defaultValue={goal}
            required
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
          />
        </label>
        <button
          type="submit"
          className="bg-[#0A1F6B] text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-[#0d2880] transition-colors"
        >
          Salvar
        </button>
      </form>
    </div>
  )
}
