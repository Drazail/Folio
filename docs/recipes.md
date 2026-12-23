---
title: Everyday tasks
---

## Language and time zone

Open **Language and time zone** from the sidebar or the language icon on your phone. Choose a language and the time zone for your business. Check the date and time shown, then choose **Done**. **Use device settings** restores automatic detection.

Your time zone sets today's date for new entries and determines when invoices become overdue and when reporting periods change. Choose the same zone as your partner if you want the day to start at the same instant. Saved dates never shift. Reports use Gregorian months and years, and the date picker follows your browser.

Switch languages before printing to change invoice labels. Folio keeps customer names, descriptions, notes and the entry currency as entered.

## Work with several currencies

When entering an expense, direct sale or invoice, select **Currency**. Search by code, symbol or name. Recent currencies come first. Check the code when symbols overlap, for example USD and CAD. Iranian tomans (IRT) and rials (IRR) are separate whole-unit currencies.

Every invoice uses one currency for all lines and payments. On **Overview** and **Profit & loss**, **All currencies** shows a row for each currency when more than one is in use. Choose the code to see its individual report. **Outstanding** always includes all dates. Customer totals also stay separate.

## Issue your first invoice

1. Choose **Customers → New customer**. Enter a name and any contact details you want printed on invoices. Choose **Save customer**.
2. Open the customer and choose **New invoice**. Keep the suggested invoice number or enter a unique number. Check the issue date and due date.
3. Enter a description, whole quantity and rate. For example, enter `Design work`, quantity `2` and rate `50`. The total should be **100**.
4. Add any payment instructions and choose **Issue invoice**. Choose **Print / PDF** to print it or save a PDF from your browser's print dialog. Send the invoice to the customer yourself.

Issuing the invoice adds 100 to **Outstanding**. Revenue changes when you receive a payment.

## Record money in or out

| What happened | Where to enter it |
| --- | --- |
| A customer paid part or all of an invoice | Open **Invoices**, select the invoice and choose **Record payment**. Replace the suggested balance with the actual amount received. |
| You received money without an invoice | Choose **Overview → New entry → Add revenue**. You can link the sale to a customer. |
| You paid for supplies or another expense | Choose **Overview → New entry → Add expense**. Select a category or type your own. |

Enter a positive amount and the date money changed hands. Use a decimal point or your selected language's decimal separator and omit thousands separators. For example, enter `12.50`, `12,50` in Spanish or `۱۲٫۵۰` in Persian. A payment must fall on or after the invoice date and cannot exceed the balance due.

## Read the profit and loss report

Open **Profit & loss** and choose a period. Folio counts direct revenue and invoice payments received in that period, then subtracts expenses paid in the same period.

Suppose you issue a 100 invoice, collect 40 and spend 15 on supplies. These figures assume no other activity.

| After this step | Revenue | Expenses | Net profit | Outstanding |
| --- | ---: | ---: | ---: | ---: |
| Issue the invoice | 0 | 0 | 0 | 100 |
| Receive a partial payment | 40 | 0 | 40 | 60 |
| Buy supplies | 40 | 15 | 25 | 60 |

If the customer pays the remaining 60 next month, it counts toward next month's revenue. **Outstanding** on **Overview** always covers all dates. **Last 6 months** includes the current calendar month and five previous months.

Folio uses cash-basis reporting. It does not calculate taxes, manage inventory, run payroll or maintain double-entry accounts.

## Correct a mistake

To update a customer's name, contact details or address, open **Customers**, select the customer and choose **Edit customer**. Choose **Save changes**. Existing invoices show the updated details the next time you open or print them. Payments and balances stay linked to the same customer. Previously exported PDFs stay unchanged.

Open a transaction or unpaid invoice and choose **Edit**. Correct the details and select **Save changes**. Switching the currency keeps the number you typed. For example, changing USD 50 to EUR records EUR 50. The old version remains in storage and leaves the totals.

To change a payment amount, open the payment and choose **Edit**. To change an invoice's currency, first void any recorded payments, edit the invoice, then re-enter the correct payments. Check the actual amounts received before doing so.

To remove a transaction from the totals, choose **Void transaction** and confirm. Voiding removes the amount from totals and preserves the original record. To void an invoice, void its payments first, then open the invoice and choose **Void**.

- **Overpaid** means recorded payments exceed the invoice total. Compare them with the payments you actually received. Void a duplicate only after confirming it.
- **Review** means a payment arrived while someone was voiding or editing the invoice. The old version stays visible for reconciliation and is excluded from outstanding totals. Check the payment history together. Void the misplaced payment and record it against the correct invoice if appropriate.
