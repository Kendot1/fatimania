// Synthetic reference model. It is not imported by the running API.
export type Decision = 'allowed' | 'denied' | 'unavailable'

export type Project = {
  ref: string
  ownerId: string
  title: string
  campusCode: string
  open: boolean
}

export type ProjectCard = Pick<Project, 'ref' | 'title' | 'campusCode'>
export type Receipt = {
  ref: string
  projectRef: string
  state: 'submitted'
}

type Failure = { kind: 'ineligible' | 'not-found' | 'unavailable' }
export type Result<T> = { kind: 'ok' | 'created'; value: T } | Failure

// Both facts stand for current server-owned decisions, not headers, body fields, or role claims.
type Authority = {
  participation: (memberId: string) => Decision
  projectVisibility: (viewerId: string, projectRef: string) => Decision
}

export function createApplicationFixture(
  projects: readonly Project[],
  authority: Authority,
) {
  // Project -> applicant -> receipt. The duplicate check and insert are synchronous here.
  const records = new Map<string, Map<string, string>>()
  let nextRef = 1

  function callerFailure(actor: string): Failure | undefined {
    const access = authority.participation(actor)
    if (access === 'denied') return { kind: 'ineligible' }
    if (access !== 'allowed') return { kind: 'unavailable' }
  }

  function available(viewer: string, project: Project): Decision {
    if (!project.open) return 'denied'
    const owner = authority.participation(project.ownerId)
    const visibility = authority.projectVisibility(viewer, project.ref)
    if (owner === 'denied' || visibility === 'denied') return 'denied'
    return owner === 'allowed' && visibility === 'allowed'
      ? 'allowed'
      : 'unavailable'
  }

  function unavailable(viewer: string, project: Project): Failure | undefined {
    const access = available(viewer, project)
    if (access === 'denied') return { kind: 'not-found' }
    if (access !== 'allowed') return { kind: 'unavailable' }
  }

  function receipt(projectRef: string, ref: string): Receipt {
    return { ref, projectRef, state: 'submitted' }
  }

  return {
    discover(actor: string, campusCode?: string): Result<{ projects: ProjectCard[] }> {
      const denied = callerFailure(actor)
      if (denied) return denied

      const cards: ProjectCard[] = []
      for (const project of projects) {
        if (campusCode && project.campusCode !== campusCode) continue
        const access = available(actor, project)
        if (access === 'denied') continue
        if (access !== 'allowed') return { kind: 'unavailable' }
        const { ref, title, campusCode: campus } = project
        cards.push({ ref, title, campusCode: campus })
      }
      return { kind: 'ok', value: { projects: cards.slice(0, 10) } }
    },

    submit(actor: string, projectRef: string): Result<Receipt> {
      const denied = callerFailure(actor)
      if (denied) return denied
      const project = projects.find((p) => p.ref === projectRef)
      if (!project || project.ownerId === actor) return { kind: 'not-found' }
      const hidden = unavailable(actor, project)
      if (hidden) return hidden

      const applications = records.get(projectRef) ?? new Map<string, string>()
      const existing = applications.get(actor)
      if (existing) return { kind: 'ok', value: receipt(projectRef, existing) }
      const ref = `fixture-application-${nextRef++}`
      applications.set(actor, ref)
      records.set(projectRef, applications)
      return { kind: 'created', value: receipt(projectRef, ref) }
    },

    ownReceipt(actor: string, projectRef: string): Result<Receipt> {
      const denied = callerFailure(actor)
      if (denied) return denied
      const project = projects.find((p) => p.ref === projectRef)
      if (!project) return { kind: 'not-found' }
      const hidden = unavailable(actor, project)
      if (hidden) return hidden
      const ref = records.get(projectRef)?.get(actor)
      return ref
        ? { kind: 'ok', value: receipt(projectRef, ref) }
        : { kind: 'not-found' }
    },

    ownerInbox(actor: string, projectRef: string): Result<{ applications: Receipt[] }> {
      const denied = callerFailure(actor)
      if (denied) return denied
      const project = projects.find((p) => p.ref === projectRef)
      if (!project || project.ownerId !== actor) return { kind: 'not-found' }
      const hidden = unavailable(actor, project)
      if (hidden) return hidden

      const inbox: Receipt[] = []
      for (const [applicant, ref] of records.get(projectRef) ?? []) {
        const member = authority.participation(applicant)
        const pair = available(applicant, project)
        if (member === 'denied' || pair === 'denied') continue
        if (member !== 'allowed' || pair !== 'allowed') {
          return { kind: 'unavailable' }
        }
        inbox.push(receipt(projectRef, ref))
      }
      return { kind: 'ok', value: { applications: inbox } }
    },
  }
}
