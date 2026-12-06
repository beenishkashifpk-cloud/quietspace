import { Link } from "react-router-dom";
import { PublicHeader } from "../components/layout/PublicHeader";
import { Badge, Card } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useDocumentMeta } from "../hooks/useDocumentMeta";

export function NotFoundPage() {
  useDocumentMeta({
    title: "Page Not Found — QuietSpace",
    noindex: true,
  });

  const { isAuthenticated } = useAuth();

  return (
    <div className="relative z-10 flex min-h-screen flex-col bg-transparent text-ink-primary">
      <PublicHeader />

      <main className="flex flex-1 items-center justify-center px-4 py-16 text-center sm:px-6">
        <Card padding="lg" className="w-full max-w-md animate-scale-in">
          <div
            aria-hidden="true"
            className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-line bg-subtle font-mono text-lg font-semibold text-accent-ink"
          >
            404
          </div>

          <Badge tone="neutral">Route Not Found</Badge>

          <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-ink-primary">
            This page isn&apos;t in your workspace
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            The link you followed may have moved or the address contains a typo.
          </p>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to={isAuthenticated ? "/app" : "/"}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-accent px-5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-accent-hover"
            >
              {isAuthenticated ? "Back to Workspace" : "Return Home"}
            </Link>
            <Link
              to="/status"
              className="inline-flex h-10 items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink-primary transition-colors hover:bg-subtle"
            >
              System Status
            </Link>
          </div>
        </Card>
      </main>
    </div>
  );
}
