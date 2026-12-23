import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mountApp } from './mount-app.mjs'

test('edit customer details twice, reopen the invoice and start another for the same customer', async (test) => {
  const { document, click, store, io } = await mountApp(test)
  const find = (selector, label) =>
    [...document.querySelectorAll(selector)].find((el) => el.textContent.includes(label))
  const name = () => document.querySelector('input[name=name]')
  const notes = () => document.querySelector('textarea[name=notes]')
  await click('.demo-link', '/src/Dashboard.tsx')
  await click(find('aside nav button', 'Customers'))
  await click(find('.record', 'Luna Creative'), '/src/Dialog.tsx')
  const id = store.getState().modal.id
  const count = store.getState().events.length
  await click(find('.profile button', 'Edit customer'))
  assert.equal(name().value, 'Luna Creative')
  assert.equal(notes().value, 'hi@luna.example')
  assert.equal(document.querySelector('.customer select'), null)
  name().value = 'Luna Studio'
  notes().value = 'Main Street'
  await click('.customer form button.main')
  assert.equal(store.getState().error, '')
  assert.equal(store.getState().events.at(-1).replaces, id)
  assert.equal(find('.record', 'Luna Creative'), undefined)

  await click(find('.record', 'Luna Studio'))
  await click(find('.profile button', 'Edit customer'))
  assert.equal(name().value, 'Luna Studio')
  assert.equal(notes().value, 'Main Street')
  notes().value = 'Market Street'
  await click('.customer form button.main')
  const saved = io.loadDemo(store.getState().today, false)
  assert.equal(saved.length, count + 2)
  assert.equal(saved.at(-1).replaces, saved.at(-2).id)
  assert.equal(saved.at(-1).notes, 'Market Street')

  await click(find('.record', 'Luna Studio'))
  await click(find('.profile button', 'INV-1023'))
  const receipt = document.querySelector('.receipt').textContent
  assert.match(receipt, /Luna Studio/)
  assert.match(receipt, /Market Street/)
  await click('.dialog-title button')
  await click(find('.record', 'Luna Studio'))
  await click(find('.profile button', 'New invoice'))
  assert.equal(document.querySelector('select[name=customer]').value, id)
})
