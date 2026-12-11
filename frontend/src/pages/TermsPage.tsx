import { Link } from "react-router-dom";
import { PublicHeader } from "../components/layout/PublicHeader";
import { Badge, Card } from "../components/ui";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

export function TermsPage() {
  useDocumentMeta({
    title: "Terms of Service — QuietSpace",
    description:
      "Terms governing access to QuietSpace, account security, acceptable use, and service availability.",
  });

  return (
    <div className="relative z-10 flex min-h-screen flex-col bg-transparent text-ink-primary">
      <PublicHeader />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <Card padding="lg" className="animate-slide-up space-y-8">
          <div className="border-b border-line pb-6">
            <Badge tone="accent" dot>
              Legal &amp; Usage
            </Badge>
            <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-ink-primary sm:text-3xl">
              Terms of Service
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
              Before broad external onboarding, replace the bracketed placeholders below
              with your{" "}
              <strong className="text-ink-primary">Operator / Legal Entity Name</strong>,{" "}
              <strong className="text-ink-primary">Support Email</strong>,{" "}
              <strong className="text-ink-primary">Minimum User Age</strong>, and{" "}
              <strong className="text-ink-primary">Governing Law / Jurisdiction</strong>.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              1. Acceptance &amp; Eligibility
            </h2>
            <p>
              By creating an account or using QuietSpace, you agree to these Terms of
              Service and our{" "}
              <Link to="/privacy" className="font-medium text-accent-ink hover:underline">
                Privacy Policy
              </Link>
              . Minimum age &amp; operator identity:{" "}
              <span className="font-medium text-ink-primary">
                [Confirm Minimum Age (e.g., 13+ or 16+) &amp; Operator Name]
              </span>
              .
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              2. Account Security
            </h2>
            <p>
              You are responsible for maintaining the confidentiality of your password
              and account access. Because QuietSpace currently does not offer automated
              self-service password reset by email, keep your credentials safely backed up
              and update your password anytime from <strong className="text-ink-primary">Account</strong>.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              3. Acceptable Use
            </h2>
            <p>
              You agree not to attempt unauthorized access to other users&apos; accounts,
              bypass CSRF/origin/rate-limit controls, overload the API with automated
              abuse, or use QuietSpace for unlawful activity.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              4. Service Availability &amp; Warranty Disclaimer
            </h2>
            <p>
              QuietSpace is provided on an &ldquo;as is&rdquo; and &ldquo;as
              available&rdquo; basis. While sessions and productivity metrics are backed
              by managed PostgreSQL, we make no uninterrupted uptime guarantees and you
              may permanently delete your account at any time in Settings.
            </p>
          </section>

          <section className="space-y-2.5 text-sm leading-relaxed text-ink-secondary">
            <h2 className="text-base font-semibold text-ink-primary">
              5. Governing Law &amp; Contact (Operator Fields)
            </h2>
            <p>
              Governing law and venue:{" "}
              <span className="font-medium text-ink-primary">
                [Add Governing Law / Jurisdiction Before Public Launch]
              </span>
              . Support contact:{" "}
              <span className="font-medium text-ink-primary">
                [Add Support Contact Email]
              </span>
              .
            </p>
          </section>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs text-ink-muted">
            <Link to="/privacy" className="font-medium text-accent-ink hover:underline">
              &larr; Read Privacy Policy
            </Link>
            <Link to="/" className="font-medium text-accent-ink hover:underline">
              Back to Home &rarr;
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
