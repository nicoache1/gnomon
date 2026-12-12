import { loginErrorMessage, safeNext } from "@/lib/session";

// Same sheet as /cli-auth ("The Ledger"), so both team-token forms read as one
// product: 4px ink top rule, Fraunces masthead, underline input, ink button.

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error: errorCode } = await searchParams;
  const error = loginErrorMessage(errorCode);

  return (
    <main className="grid min-h-screen place-items-center p-10">
      <div className="w-full max-w-[440px] border-t-4 border-ink">
        <div className="flex items-baseline gap-3.5 border-b-2 border-ink pt-6 pb-4">
          <span className="serif text-[28px] font-semibold tracking-[-0.02em]">
            gnomon<span className="text-accent">.</span>
          </span>
          <span className="text-[11px] font-semibold tracking-[.2em] text-ink-60 uppercase">
            Team dashboard
          </span>
        </div>

        <h1
          className="serif mt-6 mb-2.5 text-[34px] font-semibold tracking-[-0.01em]"
          style={{ fontVariationSettings: "'opsz' 80" }}
        >
          Sign in
        </h1>
        <p className="mb-5 max-w-[38ch] text-sm text-ink-60">
          Enter your team token to see the dashboard. It is the same token the gnomon CLI asks
          for; whoever runs this dashboard can give it to you.
        </p>

        {error && <p className="mb-5 text-[13px] font-medium text-accent">{error}</p>}

        <form method="POST" action="/api/login">
          <input type="hidden" name="next" value={safeNext(next)} />
          <div className="mb-5">
            <label
              htmlFor="team_token"
              className="mb-[7px] block text-[11px] font-semibold tracking-[.14em] text-ink-60 uppercase"
            >
              Team token
            </label>
            <input
              id="team_token"
              name="team_token"
              type="password"
              required
              autoFocus
              placeholder="••••••••••••"
              className="num w-full border-0 border-b border-ink-30 bg-transparent py-1.5 text-base tracking-[.18em]
                text-ink outline-none focus:border-accent placeholder:text-ink-30"
            />
          </div>
          <button
            type="submit"
            className="mt-2 w-full rounded-[2px] bg-ink py-3.5 text-sm font-semibold tracking-[.03em] text-paper"
          >
            Sign in
          </button>
        </form>
      </div>
    </main>
  );
}
