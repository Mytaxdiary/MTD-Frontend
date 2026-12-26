import type { SubmittedFiguresResponse } from '@/services/clients.service'

export function submittedFigureTotals(figures: SubmittedFiguresResponse) {
  if (figures.periods.length === 0) {
    return {
      totalIncome: figures.totalIncome,
      totalExpenses: figures.totalExpenses,
      netProfit: figures.netProfit,
      netLoss: figures.netLoss,
    }
  }

  const totalIncome = figures.periods.reduce((sum, period) => sum + period.income, 0)
  const totalExpenses = figures.periods.reduce((sum, period) => sum + period.expenses, 0)
  const net = totalIncome - totalExpenses
  return {
    totalIncome,
    totalExpenses,
    netProfit: net > 0 ? net : 0,
    netLoss: net < 0 ? Math.abs(net) : 0,
  }
}
