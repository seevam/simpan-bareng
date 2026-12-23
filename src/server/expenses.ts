import type { PrismaClient } from '@/generated/prisma/client'
import { toDbDate } from '@/lib/dates'
import type { ExpenseInput } from '@/lib/expenses'
import { changeSavings, EntryNotFound } from './savings'

/**
 * Creates or changes an expense and its one linked "used" entry. Using 0 from the fund removes
 * the link. With `mustExist`, an unknown id is refused instead of created.
 */
export function saveExpense(
  db: PrismaClient,
  userId: string,
  { id, fromFundIdr, ...input }: ExpenseInput,
  { mustExist }: { mustExist: boolean },
) {
  return changeSavings(db, userId, async (tx) => {
    const values = { ...input, expenseDate: toDbDate(input.expenseDate) }
    const existing = await tx.expense.findUnique({ where: { id }, include: { savingsEntry: true } })
    if (existing ? existing.userId !== userId : mustExist) throw new EntryNotFound()

    if (existing) {
      await tx.expense.update({ where: { id }, data: values })
    } else {
      await tx.expense.create({ data: { id, userId, ...values } })
      await tx.event.create({ data: { userId, name: 'expense_added', properties: { category: input.category } } })
    }

    const entry = { amountIdr: fromFundIdr, entryDate: values.expenseDate }
    if (fromFundIdr === 0) {
      await tx.savingsEntry.deleteMany({ where: { expenseId: id } })
    } else if (existing?.savingsEntry) {
      await tx.savingsEntry.update({ where: { expenseId: id }, data: entry })
    } else {
      await tx.savingsEntry.create({ data: { userId, type: 'use', expenseId: id, ...entry } })
      await tx.event.create({ data: { userId, name: 'savings_used' } })
    }
  })
}

/** The database deletes the linked savings entry with it, which puts the money back in the balance. */
export function deleteExpense(db: PrismaClient, userId: string, id: string) {
  return changeSavings(db, userId, async (tx) => {
    const { count } = await tx.expense.deleteMany({ where: { id, userId } })
    if (count === 0) throw new EntryNotFound()
  })
}
