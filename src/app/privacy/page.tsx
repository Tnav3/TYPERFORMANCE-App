// Privacy policy (public: linked from login, profile and the app store listing).
// Written from what the app actually stores. Contact: NEXT_PUBLIC_PRIVACY_EMAIL.
import type { Metadata } from "next";
import { BackLink, Logo, Screen } from "@/components/ui";

export const metadata: Metadata = { title: "Privacy policy · TYPERFORMANCE" };

const UPDATED = "2 December 2026";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-lg font-black">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-muted [&_b]:text-text [&_li]:ml-5 [&_li]:list-disc">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  const email = process.env.NEXT_PUBLIC_PRIVACY_EMAIL;
  return (
    <Screen>
      <BackLink href="/" label="Back" />
      <header className="mb-6 flex items-center gap-3">
        <Logo size={36} />
        <div>
          <h1 className="text-2xl font-black uppercase leading-none tracking-tight">Privacy policy</h1>
          <p className="mt-1 text-xs text-muted">TYPERFORMANCE app · updated {UPDATED}</p>
        </div>
      </header>
      <div className="space-y-6">
        <Section title="Who we are">
          <p>The TYPERFORMANCE app is run by TYPERFORMANCE, a strength and conditioning coaching business in Sydney, Australia (&quot;we&quot;, &quot;your coach&quot;). We handle your personal information under the Australian Privacy Principles.</p>
        </Section>

        <Section title="What we collect">
          <ul>
            <li><b>Account:</b> your name, email, profile photo, birthday, sex, sport, weight class and fight dates.</li>
            <li><b>Training:</b> workouts, sets, loads, reps, RPE, maxes, test results, mobility, bodyweight, habits and your weekly check-ins (for example sleep, soreness, mood and training load).</li>
            <li><b>Nutrition</b> (if your coach switches it on): targets, macros and meal plans.</li>
            <li><b>Messages and media:</b> chat messages, photos and videos you send your coach, progress photos and test videos.</li>
            <li><b>App use:</b> when you last opened the app, your notification settings, and the page, app version and phone type when you report a problem.</li>
            <li><b>Payments:</b> payments happen outside the app, through our payment provider (GoHighLevel). The app only receives your email, the plan you bought and whether a payment went through. It never sees your card details.</li>
          </ul>
          <p><b>Heart rate:</b> if you connect a Bluetooth heart-rate strap during a circuit, your heart rate, zone and calorie estimate are shown on your phone only. They are not saved or sent to us.</p>
        </Section>

        <Section title="Why we use it">
          <ul>
            <li>To coach you: write and adjust your program, review your training and check-ins, and reply to your messages.</li>
            <li>To run the app: sign you in, send the notifications you turn on, and fix problems.</li>
            <li>To give you access to what you paid for.</li>
          </ul>
          <p>We don&apos;t sell your information or use it for advertising.</p>
        </Section>

        <Section title="Who can see it">
          <ul>
            <li><b>You and your coach</b> see your account, training, check-ins, messages and media.</li>
            <li><b>Other clients</b> only see what you choose to share: your name and player card on the leaderboard if you opt in, and posts in a group you belong to.</li>
            <li><b>Service providers</b> that store and run the app for us: Supabase (database and file storage, Sydney region), Vercel (app hosting) and GoHighLevel (payments and emails). They process it on our behalf only.</li>
          </ul>
        </Section>

        <Section title="How long we keep it">
          <ul>
            <li>While your account is open.</li>
            <li>Videos sent in chat are deleted 30 days after your coach has replied.</li>
            <li>When you delete your account, your login, profile, training data, messages, photos and videos are deleted.</li>
          </ul>
        </Section>

        <Section title="Your choices">
          <ul>
            <li><b>See and correct</b> your details in Profile, or ask your coach.</li>
            <li><b>Delete your account</b> in the app: Profile → Delete my account. Your coach can also delete it for you.</li>
            <li><b>Notifications</b> can be turned off at any time in the app or in your phone&apos;s settings.</li>
          </ul>
        </Section>

        <Section title="Contact">
          <p>
            Questions or a complaint about your privacy:{" "}
            {email ? <a href={`mailto:${email}`} className="font-bold text-text underline">{email}</a> : "message your coach in the app"}. If you&apos;re not happy with our reply, you can contact the Office of the Australian Information Commissioner (oaic.gov.au).
          </p>
        </Section>
      </div>
    </Screen>
  );
}
