import { requireState } from "@/lib/session";
import { Alert, BackLink, Heading, Screen } from "@/components/ui";
import { deleteMyAccount } from "../delete-actions";

export const dynamic = "force-dynamic";

export default async function DeleteAccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { viewAs } = await requireState(["athlete", "pending"]);
  const sp = await searchParams;
  return (
    <Screen>
      <BackLink href="/profile" label="Profile" />
      <Heading sub="This can't be undone.">Delete my account</Heading>
      {sp.error && <Alert>{sp.error}</Alert>}
      <div className="space-y-3 rounded-2xl border border-line bg-surface p-4 text-sm">
        <p>Deleting your account removes, for good:</p>
        <ul className="list-disc space-y-1 pl-5 text-muted">
          <li>your login and profile</li>
          <li>your workouts, sets, maxes, tests and check-ins</li>
          <li>your messages, photos and videos</li>
          <li>your trophies and player card</li>
        </ul>
        <p className="text-muted">Payments are handled outside the app. Deleting your account doesn&apos;t cancel a coaching subscription: ask your coach to cancel it.</p>
      </div>
      {viewAs ? (
        <p className="mt-4 text-sm text-muted">You&apos;re viewing as this client, so this is switched off.</p>
      ) : (
        <form action={deleteMyAccount} className="mt-4 space-y-3">
          <label className="block text-sm font-bold">
            Type DELETE to confirm
            <input
              name="confirm"
              autoComplete="off"
              autoCapitalize="characters"
              required
              className="mt-1 min-h-11 w-full rounded-xl border border-line bg-surface-2 px-3 text-text focus:border-brand focus:outline-none"
            />
          </label>
          <button className="min-h-12 w-full rounded-xl bg-brand font-black uppercase tracking-wide text-white">Delete my account</button>
        </form>
      )}
    </Screen>
  );
}
