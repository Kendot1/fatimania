import { useEffect, type ReactNode } from 'react'

type AuthLayoutProps = {
  title: string
  heading?: string
  description?: string
  compact?: boolean
  children: ReactNode
}

export function AuthLayout({
  title,
  heading = title,
  description,
  compact = false,
  children,
}: AuthLayoutProps) {
  useEffect(() => {
    const previousTitle = document.title
    document.title = `${title} | Fatimania`
    return () => {
      document.title = previousTitle
    }
  }, [title])

  return (
    <div className="auth-shell">
      <a className="auth-skip-link" href="#auth-content">
        Skip to main content
      </a>
      <aside className="auth-story" aria-label="About Fatimania">
        <a
          className="auth-wordmark"
          href="/sign-in"
          aria-label="Fatimania home"
        >
          <span className="auth-mark" aria-hidden="true">
            F
          </span>
          <span>Fatimania</span>
        </a>
        <div className="auth-story-copy">
          <p className="auth-kicker">A place to find your people</p>
          <h2>Campus life is better when we build it together.</h2>
          <p className="auth-story-note">
            Meet fellow students, share ideas, and find collaborators for what
            comes next.
          </p>
        </div>
        <div className="campus-art" aria-hidden="true">
          <div className="campus-sun" />
          <div className="campus-orbit campus-orbit-one" />
          <div className="campus-orbit campus-orbit-two" />
          <div className="campus-building campus-building-main">
            <span className="campus-roof" />
            <span className="campus-columns" />
            <span className="campus-steps" />
          </div>
          <div className="campus-building campus-building-side">
            <span className="campus-roof" />
            <span className="campus-columns" />
          </div>
          <div className="campus-ground" />
          <span className="campus-art-caption">Ideas take shape here</span>
        </div>
        <p className="auth-story-footer">
          Built around the OLFU student community
        </p>
      </aside>
      <main className="auth-main" id="auth-content" tabIndex={-1}>
        <div className="auth-mobile-brand" aria-hidden="true">
          <span className="auth-mark">F</span>
          <span>Fatimania</span>
        </div>
        <section
          className={`auth-panel${compact ? ' auth-panel-compact' : ''}`}
          aria-labelledby="auth-title"
        >
          <header className="auth-heading">
            <p className="auth-kicker">Your campus, connected</p>
            <h1 className={compact ? 'sr-only' : undefined} id="auth-title">
              {heading}
            </h1>
            {description && <p className="auth-description">{description}</p>}
          </header>
          {children}
        </section>
        <p className="auth-legal-note">
          Email verification does not confirm student eligibility.
        </p>
      </main>
    </div>
  )
}
