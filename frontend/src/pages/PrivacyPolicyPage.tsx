import { Link } from "react-router-dom";
import { PublicHeader } from "../components/layout/PublicHeader";
import { Badge, Card } from "../components/ui";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

export function PrivacyPolicyPage() {
  useDocumentMeta({
    title: "Privacy Policy — QuietSpace",
    description:
      "How QuietSpace handles account information, workspace records, session security, and permanent account deletion.",
  });

  return (
    <div className="relative z-10 flex min-h-screen flex-col bg-transparent text-ink-primary">
      <PublicHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Card padding="lg" className="animate-slide-up space-y-8">
          <div className="border-b border-line pb-6">
            <Badge tone="accent" dot>
              Legal &amp; Privacy
            </Badge>
            <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
              Privacy Policy
            </h1>
            <p className="mt-2 text-sm text-ink-secondary">
              Last updated: December 11, 2026
            </p>
          </div>

          <section
            aria-label="Operator review notice"
            className="rounded-2xl border border-accent/25 bg-accent-soft p-4 text-sm text-ink-secondary"
          >
            <p className="font-semibold text-ink-primary">
              Operator Review Required Before Commercial Launch
            </p>
            <p className="mt-1 leading-relaxed">
              Before accepting external users at scale, confirm your{" "}
              <strong className="text-ink-primary">Operator / Legal Entity Name</strong>,{" "}
              <strong className="text-ink-primary">Privacy Contact Email</strong>, and{" "}
              <strong className="text-ink-primary">
                Regional Compliance / Governing Law Disclosures
              </strong>{" "}
              below.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              1. Information We Collect
            </h2>
            <p>
              When you register and use QuietSpace, we store only the information
              necessary to run your personal productivity workspace:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-ink-primary">Account Details:</strong> Full name,
                normalized email address, Argon2id password hash (plaintext passwords are
                never stored), IANA timezone preference, and default focus/break durations.
              </li>
              <li>
                <strong className="text-ink-primary">Workspace Activity:</strong> Tasks,
                focus session timestamps and durations, distraction categories/notes, and
                goals that you create inside your account.
              </li>
              <li>
                <strong className="text-ink-primary">Authentication &amp; Rate Limiting:</strong>{" "}
                Server-managed session records store SHA-256 session digests and CSRF
                tokens. Authentication throttling stores keyed HMAC-SHA256 rate-limit
                buckets rather than raw client IP addresses in the database.
              </li>
            </ul>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              2. Cookies &amp; Browser Storage
            </h2>
            <p>
              QuietSpace uses strictly necessary <code className="font-mono text-xs">HttpOnly; SameSite=Lax; Secure</code>{" "}
              session cookies (<code className="font-mono text-xs">quietspace_session</code>{" "}
              and <code className="font-mono text-xs">quietspace_csrf</code>) for login
              authentication and CSRF defense, plus a local{" "}
              <code className="font-mono text-xs">quietspace-theme</code> preference to
              remember your light/dark theme without flash. QuietSpace does not run
              third-party advertising trackers.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              3. Infrastructure Providers
            </h2>
            <p>
              QuietSpace runs on <strong className="text-ink-primary">Vercel</strong>{" "}
              (application hosting and edge proxy) and{" "}
              <strong className="text-ink-primary">Neon PostgreSQL</strong> (database
              persistence), and loads interface typefaces from Google Fonts. Data is
              transmitted over HTTPS and scoped strictly per authenticated user.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              4. Data Retention &amp; Permanent Deletion
            </h2>
            <p>
              Your workspace data remains active until you delete it. You can delete
              individual tasks, focus logs, distractions, and goals at any time, or
              permanently delete your entire account from{" "}
              <strong className="text-ink-primary">Settings -&gt; Danger Zone</strong>,
              which hard-deletes your user record, sessions, tasks, focus sessions,
              distractions, and goals inside a single database transaction and expires
              your cookies.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              5. Privacy Contact (Operator Field)
            </h2>
            <p>
              For privacy or data requests, contact the QuietSpace operator at:{" "}
              <span className="font-medium text-ink-primary">
                [Add Privacy Contact Email Before Public Launch]
              </span>
              .
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-ink-muted">
            <Link to="/" className="font-medium text-accent-ink hover:underline">
              &larr; Back to Home
            </Link>
            <Link to="/terms" className="font-medium text-accent-ink hover:underline">
              Read Terms of Service &rarr;
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
