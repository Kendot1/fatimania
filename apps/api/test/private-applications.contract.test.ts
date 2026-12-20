import { Hono } from 'hono'
import type { Context } from 'hono'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'
import { createApplicationFixture } from '../../../specs/004-collaboration-listings-applications/fixtures/private-applications.mts'
import type {
  Decision,
  ProjectCard,
  Receipt,
  Result,
} from '../../../specs/004-collaboration-listings-applications/fixtures/private-applications.mts'
import { createApp } from '../src/app.js'
import { createBearerAuth } from '../src/middleware/auth.js'
import type { AuthEnv } from '../src/middleware/auth.js'

const actors = {
  owner: '1d8ce096-c9ef-471a-8dd6-88f6e1a0a100',
  applicant: '1d8ce096-c9ef-471a-8dd6-88f6e1a0a101',
  peer: '1d8ce096-c9ef-471a-8dd6-88f6e1a0a102',
  reviewer: '1d8ce096-c9ef-471a-8dd6-88f6e1a0a103',
  denied: '1d8ce096-c9ef-471a-8dd6-88f6e1a0a104',
}

const directory = '/fixture/projects'
const applicationRoute = '/fixture/projects/:projectRef/applications'
const inbox = (project = 'project-north') =>
  directory + '/' + project + '/applications'
const me = (project?: string) => inbox(project) + '/me'
const intent = { confirm: true }
const notFound = { error: 'Not found' }
const unavailable = { error: 'Service unavailable' }

const confirmedIntent = z.strictObject({ confirm: z.literal(true) })
const filter = z.strictObject({
  campus: z.tuple([z.enum(['fixture-north', 'fixture-south'])]).optional(),
})

type Payload =
  Receipt | { projects: ProjectCard[] } | { applications: Receipt[] }

function reply(c: Context<AuthEnv>, result: Result<Payload>) {
  switch (result.kind) {
    case 'created':
      return c.json(result.value, 201)
    case 'ok':
      return c.json(result.value, 200)
    case 'ineligible':
      return c.json({ error: 'Participation unavailable' }, 403)
    case 'not-found':
      return c.json(notFound, 404)
    case 'unavailable':
      return c.json(unavailable, 503)
  }
}

function fixture() {
  const projects = [
    {
      ref: 'project-north',
      ownerId: actors.owner,
      title: 'Build a sample study planner',
      moderationNote: 'Private synthetic review context',
      campusCode: 'fixture-north',
      open: true,
    },
    {
      ref: 'project-south',
      ownerId: actors.peer,
      title: 'Map a fictional workshop',
      campusCode: 'fixture-south',
      open: true,
    },
    {
      ref: 'project-closed',
      ownerId: actors.owner,
      title: 'Archived prototype',
      campusCode: 'fixture-north',
      open: false,
    },
  ]
  const participation = new Map<string, Decision>(
    Object.values(actors).map((id) => [id, 'allowed']),
  )
  participation.set(actors.denied, 'denied')
  const visibility = new Map<string, Decision>()
  const reference = createApplicationFixture(projects, {
    participation: (id) => participation.get(id) ?? 'unavailable',
    projectVisibility: (viewer, ref) =>
      visibility.get(viewer + ':' + ref) ?? 'allowed',
  })
  const app = new Hono<AuthEnv>()
  const fixtureFetch: typeof fetch = async (input, init) => {
    if (
      String(input) !== 'https://auth.invalid/auth/v1/user' ||
      (init?.method ?? 'GET') !== 'GET'
    ) {
      throw new Error('Unexpected synthetic Auth request')
    }
    const header = new Headers(init?.headers).get('Authorization')
    const member = Object.entries(actors).find(
      ([name]) => header === 'Bearer fixture-' + name,
    )
    if (!member) return new Response(null, { status: 401 })
    const [role, id] = member
    return Response.json({
      id,
      email_confirmed_at: '2026-01-01T00:00:00Z',
      // A moderation label is not permission to read an application.
      app_metadata: role === 'reviewer' ? { role: 'fixture-reviewer' } : {},
    })
  }

  app.use('*', async (c, next) => {
    c.header('Cache-Control', 'no-store')
    await next()
  })
  app.use(
    '*',
    createBearerAuth({
      url: 'https://auth.invalid',
      publishableKey: 'fixture-public-config',
      fetch: fixtureFetch,
    }),
  )
  app.get(directory, (c) => {
    const input = filter.safeParse(c.req.queries())
    if (!input.success) return c.json({ error: 'Invalid request' }, 400)
    return reply(
      c,
      reference.discover(c.var.auth.user.id, input.data.campus?.[0]),
    )
  })
  app.use(`${applicationRoute}/*`, async (c, next) => {
    if (new URL(c.req.url).searchParams.size !== 0) {
      return c.json({ error: 'Invalid request' }, 400)
    }
    await next()
  })
  app.post(applicationRoute, async (c) => {
    const body = await c.req.json().catch(() => null)
    if (!confirmedIntent.safeParse(body).success) {
      return c.json({ error: 'Invalid request' }, 400)
    }
    return reply(
      c,
      reference.submit(c.var.auth.user.id, c.req.param('projectRef')),
    )
  })
  app.get(`${applicationRoute}/me`, (c) =>
    reply(
      c,
      reference.ownReceipt(c.var.auth.user.id, c.req.param('projectRef')),
    ),
  )
  app.get(applicationRoute, (c) =>
    reply(
      c,
      reference.ownerInbox(c.var.auth.user.id, c.req.param('projectRef')),
    ),
  )

  function request(
    actor: keyof typeof actors | null,
    path: string,
    body?: unknown,
  ) {
    return app.request(path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        ...(actor ? { Authorization: 'Bearer fixture-' + actor } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  }
  return { request, participation, visibility }
}

async function result(
  pending: Promise<Response> | Response,
  status: number,
  expected?: unknown,
) {
  const response = await pending
  expect(response.status).toBe(status)
  expect(response.headers.get('cache-control')).toBe('no-store')
  const body: unknown = await response.json()
  if (expected !== undefined) expect(body).toEqual(expected)
  return body
}

describe('Feature 004 synthetic HTTP contract', () => {
  it('is not registered in the running API', async () => {
    expect((await createApp().request(directory)).status).toBe(404)
  })

  it('shows permitted project cards and narrows discovery by fixture campus', async () => {
    const f = fixture()
    const query = directory + '?campus=fixture-north'
    const visible = {
      projects: [
        {
          ref: 'project-north',
          title: 'Build a sample study planner',
          campusCode: 'fixture-north',
        },
      ],
    }
    await result(f.request('applicant', query), 200, visible)
    f.visibility.set(actors.applicant + ':project-north', 'denied')
    await result(f.request('applicant', query), 200, { projects: [] })
    f.visibility.set(actors.applicant + ':project-north', 'unavailable')
    await result(f.request('applicant', directory), 503, unavailable)
  })

  it('separates authentication and eligibility without returning records', async () => {
    const f = fixture()
    const ineligible = { error: 'Participation unavailable' }
    await result(f.request(null, directory), 401, { error: 'Unauthorized' })
    await result(f.request('denied', directory), 403, ineligible)
    await result(f.request('denied', inbox(), intent), 403, ineligible)
    f.participation.set(actors.applicant, 'unavailable')
    await result(f.request('applicant', inbox(), intent), 503, unavailable)
    await result(f.request('owner', inbox()), 200, { applications: [] })
  })

  it('validates campus and explicit intent without accepting contact fields', async () => {
    const f = fixture()
    const invalid = { error: 'Invalid request' }
    for (const query of [
      'campus=unknown',
      'campus=fixture-north&campus=fixture-south',
      'q=planner',
    ]) {
      await result(
        f.request('applicant', directory + '?' + query),
        400,
        invalid,
      )
    }
    for (const body of [
      {},
      { confirm: false },
      { ...intent, contact: 'fixture-contact' },
    ]) {
      await result(f.request('applicant', inbox(), body), 400, invalid)
    }
    await result(
      f.request('applicant', inbox() + '?applicant=peer', intent),
      400,
      invalid,
    )
    await result(f.request('owner', inbox()), 200, { applications: [] })
  })

  it('creates one exact private receipt for a repeated submission through Hono', async () => {
    const f = fixture()
    const responses = await Promise.all([
      f.request('applicant', inbox(), intent),
      f.request('applicant', inbox(), intent),
    ])
    expect(responses.map((response) => response.status).sort()).toEqual([
      200, 201,
    ])
    const receipt = {
      ref: 'fixture-application-1',
      projectRef: 'project-north',
      state: 'submitted',
    }
    for (const response of responses)
      await result(response, response.status, receipt)
    await result(f.request('applicant', me()), 200, receipt)
    await result(f.request('owner', inbox()), 200, { applications: [receipt] })
    await result(f.request('peer', inbox('project-south')), 200, {
      applications: [],
    })
  })

  it('keeps the owner inbox and receipt separate from other roles and projects', async () => {
    const f = fixture()
    await result(f.request('applicant', inbox(), intent), 201)
    for (const actor of ['applicant', 'peer', 'reviewer'] as const) {
      await result(f.request(actor, inbox()), 404, notFound)
    }
    for (const actor of ['owner', 'peer', 'reviewer'] as const) {
      await result(f.request(actor, me()), 404, notFound)
    }
    await result(f.request('peer', me('project-missing')), 404, notFound)
  })

  it('refuses one’s own, closed, hidden, or missing project without a write', async () => {
    const f = fixture()
    await result(f.request('owner', inbox(), intent), 404, notFound)
    for (const project of ['project-closed', 'project-missing']) {
      await result(
        f.request('applicant', inbox(project), intent),
        404,
        notFound,
      )
    }
    f.visibility.set(actors.applicant + ':project-north', 'denied')
    await result(f.request('applicant', inbox(), intent), 404, notFound)
    f.visibility.set(actors.applicant + ':project-north', 'unavailable')
    await result(f.request('applicant', inbox(), intent), 503, unavailable)
    await result(f.request('owner', inbox()), 200, { applications: [] })
    f.participation.set(actors.owner, 'denied')
    await result(
      f.request('applicant', directory + '?campus=fixture-north'),
      200,
      { projects: [] },
    )
    await result(f.request('applicant', inbox(), intent), 404, notFound)
  })

  it('rechecks withheld applications without leaking details or stale receipts', async () => {
    const f = fixture()
    await result(f.request('applicant', inbox(), intent), 201)
    const peerReceipt = await result(f.request('peer', inbox(), intent), 201)
    await result(f.request('peer', me()), 200, peerReceipt)
    f.visibility.set(actors.applicant + ':project-north', 'denied')
    await result(f.request('applicant', me()), 404, notFound)
    await result(f.request('applicant', inbox(), intent), 404, notFound)
    await result(f.request('owner', inbox()), 200, {
      applications: [peerReceipt],
    })
    f.visibility.set(actors.applicant + ':project-north', 'unavailable')
    await result(f.request('owner', inbox()), 503, unavailable)
  })
})
