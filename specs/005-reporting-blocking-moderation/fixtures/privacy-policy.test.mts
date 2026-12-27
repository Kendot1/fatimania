import assert from 'node:assert/strict'
import { test } from 'node:test'
import { projectDirectory, projectReportReview } from './privacy-policy.mts'
import type { DirectoryCandidate, ReportRecord } from './privacy-policy.mts'

const member = {
  alias: 'Orbit Finch',
  campusCode: 'fixture-north',
  skills: ['Sketches'],
  accountId: 'private-fixture-member',
  bio: 'not on a directory card',
}
const peer = {
  alias: 'Pocket Wren',
  campusCode: 'fixture-south',
  skills: ['Prototypes'],
}
const memberRow: DirectoryCandidate = {
  access: 'allowed',
  fromViewer: 'clear',
  fromCandidate: 'clear',
  card: member,
}
const peerRow: DirectoryCandidate = { ...memberRow, card: peer }

test('a permitted viewer receives only the approved directory card fields', () => {
  const result = projectDirectory('allowed', [memberRow, peerRow])
  assert.deepEqual(result, {
    state: 'ready',
    cards: [
      { alias: member.alias, campusCode: member.campusCode, skills: ['Sketches'] },
      peer,
    ],
  })
  assert.equal(result.state, 'ready')
  assert.notStrictEqual(result.cards[0].skills, member.skills)
})

test('denied and unavailable viewers receive no directory records', () => {
  assert.deepEqual(projectDirectory('denied', [memberRow]), { state: 'denied' })
  assert.deepEqual(projectDirectory('unavailable', [memberRow]), {
    state: 'unavailable',
  })
})

test('either direction of blocking hides the pair, not an unrelated peer', () => {
  const edges = [
    { fromViewer: 'active' },
    { fromCandidate: 'active' },
    { fromViewer: 'active', fromCandidate: 'active' },
  ] as const

  const absent = projectDirectory('allowed', [peerRow])
  assert.deepEqual(absent, { state: 'ready', cards: [peer] })
  for (const facts of edges) {
    const result = projectDirectory('allowed', [
      { ...memberRow, ...facts },
      peerRow,
    ])
    assert.deepEqual(result, absent)
  }
})

test('clear block edges do not override lost eligibility or sharing consent', () => {
  assert.deepEqual(
    projectDirectory('allowed', [{ ...memberRow, access: 'denied' }]),
    { state: 'ready', cards: [] },
  )
})

test('absent or unavailable authority returns no partial directory cards', () => {
  const missing = [
    { access: 'unavailable' },
    { fromViewer: 'unavailable' },
    { fromCandidate: 'unavailable' },
    { fromViewer: undefined },
    { fromCandidate: undefined },
  ] as const

  for (const facts of missing) {
    assert.deepEqual(
      projectDirectory('allowed', [peerRow, { ...memberRow, ...facts }]),
      { state: 'unavailable' },
    )
  }
})

test('a proven exclusion does not depend on an unresolved second fact', () => {
  assert.deepEqual(
    projectDirectory('allowed', [
      { ...memberRow, fromViewer: 'active', fromCandidate: 'unavailable' },
      { ...memberRow, fromViewer: 'unavailable', fromCandidate: 'active' },
      { ...memberRow, access: 'denied', fromViewer: undefined },
      peerRow,
    ]),
    { state: 'ready', cards: [peer] },
  )
})

const report = {
  caseId: 'fixture-case-a',
  subjectKind: 'project',
  reason: 'Fixture: a listing shows the wrong workshop location.',
  reporterId: 'private-fixture-reporter',
  subjectId: 'private-fixture-target',
  operatorNote: 'not part of this projection',
} as const satisfies ReportRecord & Record<string, string>

test('unprivileged and unavailable case reads reveal neither reason nor existence', () => {
  for (const state of ['denied', 'unavailable'] as const) {
    assert.equal(projectReportReview({ state }, report), null)
    assert.equal(projectReportReview({ state }, null), null)
  }
})

test('a case grant cannot be applied to a different or absent case', () => {
  assert.equal(
    projectReportReview({ state: 'granted', caseId: 'fixture-case-b' }, report),
    null,
  )
  assert.equal(projectReportReview({ state: 'granted', caseId: report.caseId }, null), null)
})

test('a scoped reviewer sees the reason but no raw record or identities', () => {
  assert.deepEqual(
    projectReportReview({ state: 'granted', caseId: report.caseId }, report),
    {
      caseId: report.caseId,
      subjectKind: report.subjectKind,
      reason: report.reason,
    },
  )
})
