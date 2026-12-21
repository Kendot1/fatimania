import assert from 'node:assert/strict'
import test from 'node:test'
import { checkOwnerPreview, CheckFailure } from './contract.mjs'

const json = (value, status = 200, headers = { 'cache-control': 'no-store' }) =>
  Response.json(value, { status, headers })
const cardA = {
  alias: 'Studio Finch',
  campusCode: 'amber',
  skills: ['Copper weaving'],
}
const cardB = {
  alias: 'Studio Finch',
  campusCode: 'amber',
  skills: ['Indigo printing'],
}
const access = {
  mailbox: 'verified',
  invite: 'active',
  adult: 'affirmed',
  eligible: true,
}
const saved = (which) => {
  const card = which === 'a' ? cardA : cardB
  return {
    access,
    profile: {
      ...card,
      bio:
        which === 'a' ? 'Private note AmberQuartz' : 'Private note BlueCedar',
      revision: 'saved-fixture-revision',
    },
    preview: { card, revision: 'preview-fixture-revision' },
    visibility: 'off',
  }
}
const absence = { access, profile: null, preview: null, visibility: 'off' }
const readOnly = () => ({
  ...saved('a'),
  access: { ...access, mailbox: 'not_verified', eligible: false },
  preview: { card: cardA, revision: null },
})
const held = () => ({ ...saved('a'), preview: { card: cardA, revision: null } })
const unknownEligibility = () => ({
  ...held(),
  access: { ...access, mailbox: 'unavailable', eligible: false },
  visibility: 'unknown',
})
const err = (msg) => ({ error: msg })
const fail = (caseName, response, code) =>
  assert.rejects(
    checkOwnerPreview(caseName, response),
    (e) => e instanceof CheckFailure && e.code === code,
  )

for (const [name, value, status] of [
  ['saved-a', saved('a'), 200],
  ['saved-b', saved('b'), 200],
  ['sharing-held-a', held(), 200],
  ['read-only-a', readOnly(), 200],
  ['eligibility-unavailable-a', unknownEligibility(), 200],
  ['verified-absence', absence, 200],
  ['invalid-caller', err('Unauthorized'), 401],
  ['unavailable-read', err('Could not verify the read'), 503],
]) {
  test('accepts independently specified ' + name, () =>
    checkOwnerPreview(name, json(value, status)),
  )
}

test('rejects a coherent whole-response substitution in both directions', async () => {
  await fail('saved-a', json(saved('b')), 'wrong-owner-draft')
  await fail('saved-b', json(saved('a')), 'wrong-owner-draft')
})
test('matching alias and campus are not enough for the preview', () =>
  fail(
    'saved-a',
    json({ ...saved('a'), preview: saved('b').preview }),
    'wrong-owner-card',
  ))
test('private bio is valid on owner draft but not inside the shared-card preview', () =>
  fail(
    'saved-a',
    json({
      ...saved('a'),
      preview: {
        ...saved('a').preview,
        card: { ...cardA, bio: saved('a').profile.bio },
      },
    }),
    'unexpected-card-fields',
  ))
test('a previously displayed card is not verified absence', () =>
  fail(
    'verified-absence',
    json({ ...absence, preview: saved('a').preview }),
    'not-verified-absence',
  ))
test('readable but ineligible owner still sees a card, but no approval revision', async () => {
  await fail(
    'read-only-a',
    json({ ...readOnly(), preview: null }),
    'missing-or-invalid-preview',
  )
  await fail(
    'read-only-a',
    json({ ...readOnly(), preview: saved('a').preview }),
    'wrong-approval-state',
  )
})
test('the same eligible owner may or may not receive an approval comparison', async () => {
  await fail('sharing-held-a', json(saved('a')), 'wrong-approval-state')
  await fail('saved-a', json(held()), 'wrong-approval-state')
})
test('unknown eligibility cannot issue a comparison or attest eligibility', async () => {
  await fail(
    'eligibility-unavailable-a',
    json({ ...unknownEligibility(), preview: saved('a').preview }),
    'wrong-approval-state',
  )
  await fail(
    'eligibility-unavailable-a',
    json({
      ...unknownEligibility(),
      access: { ...unknownEligibility().access, eligible: true },
    }),
    'wrong-fixture-access',
  )
})
test('an unreadable owner draft and a known owner read during a mailbox outage are not interchangeable', async () => {
  await fail(
    'eligibility-unavailable-a',
    json(err('Could not verify the read'), 503),
    'wrong-status',
  )
  await fail(
    'eligibility-unavailable-a',
    json({ ...unknownEligibility(), preview: null }),
    'missing-or-invalid-preview',
  )
  await fail('unavailable-read', json(unknownEligibility()), 'wrong-status')
})
test('reading a current preview does not opt these fixtures in', () =>
  fail(
    'saved-a',
    json({ ...saved('a'), visibility: 'on' }),
    'unexpected-visibility',
  ))
test('unavailable or rejected reads cannot masquerade as a known empty draft', async () => {
  await fail('unavailable-read', json(absence), 'wrong-status')
  await fail('invalid-caller', json(absence), 'wrong-status')
  await fail(
    'unavailable-read',
    json({ error: 'Unavailable', preview: null }, 503),
    'not-error-only',
  )
})
test('known fixture evidence cannot be echoed in the error message', () =>
  fail(
    'invalid-caller',
    json(err('Unauthorized: PRIVATE NOTE BLUECEDAR'), 401),
    'fixture-data-in-error',
  ))
test('known rejection and indeterminate read have different statuses', async () => {
  await fail('invalid-caller', json(err('Unavailable'), 503), 'wrong-status')
  await fail('unavailable-read', json(err('Unauthorized'), 401), 'wrong-status')
})
test('known identifying text cannot masquerade as an opaque revision', () =>
  fail(
    'saved-a',
    json({
      ...saved('a'),
      preview: { card: cardA, revision: 'marker-BlueCedar' },
    }),
    'fixture-data-in-revision',
  ))
test('missing endpoint is not a successful privacy or authorization result', async () => {
  await fail(
    'verified-absence',
    new Response('Not found', { status: 404 }),
    'unexpected-404',
  )
  await fail(
    'invalid-caller',
    new Response('Not found', { status: 404 }),
    'unexpected-404',
  )
})
test('a cacheable owner read is not accepted', () =>
  fail(
    'saved-a',
    json(saved('a'), 200, { 'cache-control': 'no-cache' }),
    'no-store-missing',
  ))
test('malformed transport cannot become a known empty state', async () => {
  await fail(
    'verified-absence',
    new Response('null', { headers: { 'cache-control': 'no-store' } }),
    'not-json',
  )
  await fail(
    'verified-absence',
    new Response('{', {
      headers: {
        'content-type': 'application/json',
        'cache-control': 'no-store',
      },
    }),
    'invalid-json',
  )
})
