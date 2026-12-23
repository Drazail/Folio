export const labels = {
  customer: 'New customer',
  invoice: 'New invoice',
  payment: 'Record payment',
  expense: 'Add expense',
  revenue: 'Add revenue',
} as const
export const titles = {
  ...labels,
  menu: 'New entry',
  view: 'Invoice details',
  void: 'Void entry',
  transaction: 'Transaction',
  profile: 'Customer details',
  workspace: 'Workspace',
  business: 'New workspace',
  github: 'GitHub workspace',
  google: 'Google Sheets',
  preferences: 'Preferences',
} as const
export type Page = 'Overview' | 'Transactions' | 'Invoices' | 'Customers' | 'Profit & loss'
export type FormKind = keyof typeof labels
export type Action = keyof typeof titles
export type Dialog = { action: Action; id: string; edit?: string }
export type Open = (action: Action, id?: string, edit?: string) => void
