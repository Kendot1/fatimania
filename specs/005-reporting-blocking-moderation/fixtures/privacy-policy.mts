// Synthetic reference only. These inputs model trusted server decisions; no route imports this file.

type Permission = 'allowed' | 'denied' | 'unavailable'
type BlockFact = 'clear' | 'active' | 'unavailable'

export type DirectoryCard = {
  alias: string
  campusCode: string
  skills: readonly string[]
}

export type DirectoryCandidate = {
  // Feature 003's current effective participation and sharing result, not a client claim.
  access: Permission
  fromViewer?: BlockFact
  fromCandidate?: BlockFact
  card: DirectoryCard
}

type DirectoryView =
  | { state: 'ready'; cards: DirectoryCard[] }
  | { state: 'denied' }
  | { state: 'unavailable' }

// Use one authoritative snapshot. Neither the presence nor direction of an edge is a card field.
export function projectDirectory(
  viewer: Permission,
  candidates: readonly DirectoryCandidate[],
): DirectoryView {
  if (viewer === 'denied') return { state: 'denied' }
  if (viewer !== 'allowed') return { state: 'unavailable' }

  const cards: DirectoryCard[] = []
  for (const row of candidates) {
    if (
      row.access === 'denied' ||
      row.fromViewer === 'active' ||
      row.fromCandidate === 'active'
    ) {
      continue
    }
    if (
      row.access !== 'allowed' ||
      row.fromViewer !== 'clear' ||
      row.fromCandidate !== 'clear'
    ) {
      return { state: 'unavailable' }
    }
    const { alias, campusCode, skills } = row.card
    cards.push({ alias, campusCode, skills: [...skills] })
  }
  return { state: 'ready', cards }
}

export type ReportRecord = {
  caseId: string
  subjectKind: 'member' | 'project'
  reason: string
}

// A grant is a hypothetical, server-proven permission for this exact case. No assignment or role
// model is chosen here. Reporter, reported member, and other members receive no such grant.
export type CaseReviewAccess =
  | { state: 'granted'; caseId: string }
  | { state: 'denied' }
  | { state: 'unavailable' }

export function projectReportReview(
  access: CaseReviewAccess,
  record: ReportRecord | null,
): ReportRecord | null {
  if (access.state !== 'granted' || !record || access.caseId !== record.caseId) {
    return null
  }
  const { caseId, subjectKind, reason } = record
  return { caseId, subjectKind, reason }
}
