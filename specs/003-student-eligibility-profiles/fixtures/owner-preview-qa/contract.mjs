// QA only. The caller supplies an in-memory WHATWG Response from an isolated fixture.
// No fetch, routes, persistence, credentials, or inference of identity.
const owners = {
  a: { skill: 'Copper weaving', bio: 'Private note AmberQuartz' },
  b: { skill: 'Indigo printing', bio: 'Private note BlueCedar' },
}
const alias = 'Studio Finch'
const campusCode = 'amber'
// Each case is chosen before the call. Access, visibility and the ability to issue a
// comparison are separate fixture observations; none is inferred from another.
const canCompare = {
  mailbox: 'verified',
  eligible: true,
  approvalExpected: true,
  visibility: 'off',
}
const cases = {
  'saved-a': { ...canCompare, owner: 'a' },
  'saved-b': { ...canCompare, owner: 'b' },
  'sharing-held-a': { ...canCompare, owner: 'a', approvalExpected: false },
  'read-only-a': {
    owner: 'a',
    mailbox: 'not_verified',
    eligible: false,
    approvalExpected: false,
    visibility: 'off',
  },
  'eligibility-unavailable-a': {
    owner: 'a',
    mailbox: 'unavailable',
    eligible: false,
    approvalExpected: false,
    visibility: 'unknown',
  },
  'verified-absence': {
    owner: null,
    mailbox: 'verified',
    eligible: true,
    visibility: 'off',
  },
  'invalid-caller': { status: 401 },
  'unavailable-read': { status: 503 },
}

export class CheckFailure extends Error {
  constructor(code) {
    super(code)
    this.code = code
  }
}

function need(ok, code) {
  if (!ok) throw new CheckFailure(code)
}

function hasKeys(obj, keys) {
  return (
    obj !== null &&
    typeof obj === 'object' &&
    !Array.isArray(obj) &&
    Object.keys(obj).length === keys.length &&
    keys.every((key) => Object.hasOwn(obj, key))
  )
}

function stringValue(v) {
  return typeof v === 'string' && v.trim().length > 0
}

function matchesCard(card, owner) {
  // Identical alias/campus for both owners: only the independently seeded skills distinguish the cards.
  return (
    card.alias === alias &&
    card.campusCode === campusCode &&
    Array.isArray(card.skills) &&
    card.skills.length === 1 &&
    card.skills[0] === owner.skill
  )
}

const markers = [
  alias,
  'AmberQuartz',
  'BlueCedar',
  ...Object.values(owners).map((o) => o.skill),
]
const hasMarker = (s) =>
  markers.some((m) => s.toLowerCase().includes(m.toLowerCase()))

export async function checkOwnerPreview(caseName, response) {
  need(Object.hasOwn(cases, caseName), 'unknown-case')
  const expected = cases[caseName]
  need(response.status !== 404, 'unexpected-404')
  need(response.status === (expected.status ?? 200), 'wrong-status')
  const mime = response.headers
    .get('content-type')
    ?.split(';')[0]
    .trim()
    .toLowerCase()
  need(mime === 'application/json', 'not-json')
  const directives = (response.headers.get('cache-control') ?? '')
    .toLowerCase()
    .split(',')
  need(
    directives.some((s) => s.trim() === 'no-store'),
    'no-store-missing',
  )
  let value
  try {
    value = await response.json()
  } catch {
    throw new CheckFailure('invalid-json')
  }

  if (expected.status) {
    need(
      hasKeys(value, ['error']) && stringValue(value.error),
      'not-error-only',
    )
    need(!hasMarker(value.error), 'fixture-data-in-error')
    return
  }
  need(
    hasKeys(value, ['access', 'profile', 'preview', 'visibility']),
    'unexpected-owner-envelope',
  )
  const { access, profile, preview, visibility } = value
  need(
    hasKeys(access, ['mailbox', 'invite', 'adult', 'eligible']),
    'unexpected-access-shape',
  )
  need(
    access.mailbox === expected.mailbox &&
      access.invite === 'active' &&
      access.adult === 'affirmed' &&
      access.eligible === expected.eligible,
    'wrong-fixture-access',
  )
  need(visibility === expected.visibility, 'unexpected-visibility')
  if (expected.owner === null) {
    need(profile === null && preview === null, 'not-verified-absence')
    return
  }

  const owner = owners[expected.owner]
  need(
    hasKeys(profile, ['alias', 'campusCode', 'skills', 'bio', 'revision']),
    'unexpected-draft-shape',
  )
  need(
    matchesCard(profile, owner) &&
      profile.bio === owner.bio &&
      stringValue(profile.revision),
    'wrong-owner-draft',
  )
  need(hasKeys(preview, ['card', 'revision']), 'missing-or-invalid-preview')
  need(
    hasKeys(preview.card, ['alias', 'campusCode', 'skills']),
    'unexpected-card-fields',
  )
  need(matchesCard(preview.card, owner), 'wrong-owner-card')
  need(
    expected.approvalExpected
      ? stringValue(preview.revision)
      : preview.revision === null,
    'wrong-approval-state',
  )
  need(
    !hasMarker(profile.revision) &&
      (preview.revision === null || !hasMarker(preview.revision)),
    'fixture-data-in-revision',
  )
}
