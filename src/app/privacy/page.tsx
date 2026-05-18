import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy — LingoSpark",
  description: "How LingoSpark collects, uses, and protects your data.",
};

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-300">
      {/* Nav */}
      <header className="border-b border-zinc-900 px-4 py-4">
        <div className="max-w-3xl mx-auto">
          <Link href="/" className="flex items-center gap-2.5 w-fit">
            <div className="w-7 h-7 rounded-lg bg-orange-500 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="text-white font-bold text-sm tracking-tight">LingoSpark</span>
          </Link>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-3xl mx-auto px-4 py-14">
        <h1 className="text-3xl font-bold text-white mb-2">Privacy Policy</h1>
        <p className="text-sm text-zinc-500 mb-10">Last updated: May 18, 2025</p>

        <div className="space-y-10 text-sm leading-relaxed">

          <section>
            <h2 className="text-base font-semibold text-white mb-3">1. Overview</h2>
            <p>
              LingoSpark ("we", "us", or "our") operates the website at{" "}
              <span className="text-orange-400">lingospark.us</span>. We are committed to protecting
              your privacy. This policy explains what information we collect, why we collect it, and
              how we use it. We do not sell, trade, or rent your personal information to third parties.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">2. Information We Collect</h2>
            <p className="mb-3">We collect only what is necessary to provide the service:</p>
            <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-2">
              <li>
                <span className="text-zinc-300 font-medium">Email address</span> — when you create an
                account with email and password, or sign in with Google.
              </li>
              <li>
                <span className="text-zinc-300 font-medium">Usage data</span> — the number of lessons
                generated per month, used solely to enforce free-tier limits.
              </li>
              <li>
                <span className="text-zinc-300 font-medium">Lesson content</span> — topics and
                generated materials you create may be stored to support shareable links and your
                lesson history.
              </li>
              <li>
                <span className="text-zinc-300 font-medium">IP address (hashed)</span> — a
                one-way hash of your IP address is logged for abuse detection and rate limiting.
                The original IP is never stored and cannot be recovered.
              </li>
              <li>
                <span className="text-zinc-300 font-medium">AI processing</span> — the topics
                and text you submit are sent to Google Gemini AI to generate lesson content.
                Google's{" "}
                <a href="https://policies.google.com/privacy" className="text-orange-400 underline" target="_blank" rel="noopener noreferrer">
                  privacy policy
                </a>{" "}
                applies to this processing.
              </li>
            </ul>
            <p className="mt-3 text-zinc-400">
              We do not collect your name, phone number, payment information, or any other personal
              data beyond what is listed above.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">3. Cookies</h2>
            <p className="mb-3">
              We use only <span className="text-white font-medium">strictly necessary cookies</span>.
              These are essential for the site to function and cannot be disabled. We do not use
              tracking, advertising, or analytics cookies.
            </p>
            <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 space-y-2">
              <div>
                <p className="text-zinc-300 font-medium text-xs uppercase tracking-widest mb-2">Strictly Necessary Cookies</p>
                <div className="space-y-1 text-zinc-400">
                  <p><span className="text-zinc-300">sb-* (Supabase auth)</span> — keeps you signed in during your session.</p>
                </div>
              </div>
            </div>
            <p className="mt-3 text-zinc-400">
              No cookie consent banner is required because we do not use any non-essential cookies.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">4. How We Use Your Information</h2>
            <ul className="list-disc list-inside space-y-2 text-zinc-400 ml-2">
              <li>To authenticate you and manage your account.</li>
              <li>To track your monthly lesson usage against the free-tier limit.</li>
              <li>To allow you to retrieve previously generated lessons via shareable links.</li>
            </ul>
            <p className="mt-3 text-zinc-400">
              We do not use your data for advertising, profiling, or any purpose beyond operating
              the service described above.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">5. Third-Party Services</h2>
            <p className="mb-3">We use a small number of trusted third-party services to operate LingoSpark:</p>
            <div className="space-y-3">
              {[
                { name: "Supabase", purpose: "User authentication and database. Your email is stored securely in Supabase.", link: "https://supabase.com/privacy" },
                { name: "Google OAuth", purpose: "Optional sign-in with Google. We only receive your email address and public profile name.", link: "https://policies.google.com/privacy" },
                { name: "Google Gemini AI", purpose: "Generates lesson content from the topic you provide. Your topic input is sent to the Gemini API.", link: "https://ai.google.dev/terms" },
                { name: "Vercel", purpose: "Hosting and edge delivery. Vercel may log IP addresses for infrastructure purposes.", link: "https://vercel.com/legal/privacy-policy" },
              ].map(({ name, purpose, link }) => (
                <div key={name} className="bg-zinc-900 border border-zinc-800 rounded-xl p-4">
                  <p className="text-zinc-300 font-medium mb-1">{name}</p>
                  <p className="text-zinc-400 text-xs">{purpose}{" "}
                    <a href={link} target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:text-orange-300 underline underline-offset-2">
                      Privacy policy ↗
                    </a>
                  </p>
                </div>
              ))}
            </div>
            <p className="mt-3 text-zinc-400">
              We do not sell or share your data with any of these providers beyond what is required
              to deliver the service.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">6. Data Retention</h2>
            <p className="text-zinc-400">
              Your account data is retained for as long as your account is active. Generated lesson
              content stored for shareable links may be retained indefinitely to keep links working.
              You can request deletion of your account and all associated data at any time by
              contacting us.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">7. Your Rights</h2>
            <p className="mb-2 text-zinc-400">Depending on your location, you may have the right to:</p>
            <ul className="list-disc list-inside space-y-1 text-zinc-400 ml-2">
              <li>Access the personal data we hold about you.</li>
              <li>Request correction of inaccurate data.</li>
              <li>Request deletion of your account and data.</li>
              <li>Object to or restrict processing of your data.</li>
            </ul>
            <p className="mt-3 text-zinc-400">
              To exercise any of these rights, please contact us at the email below.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">8. Children's Privacy</h2>
            <p className="text-zinc-400">
              LingoSpark is intended for teachers and adult users. We do not knowingly collect
              personal information from children under 13. If you believe a child has provided us
              with personal data, please contact us and we will delete it promptly.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">9. Changes to This Policy</h2>
            <p className="text-zinc-400">
              We may update this policy from time to time. When we do, we will update the "Last
              updated" date at the top. Continued use of LingoSpark after changes constitutes
              acceptance of the updated policy.
            </p>
          </section>

          <section>
            <h2 className="text-base font-semibold text-white mb-3">10. Contact</h2>
            <p className="text-zinc-400">
              If you have any questions about this Privacy Policy or wish to exercise your data
              rights, please contact us at{" "}
              <a href="mailto:support@lingospark.us" className="text-orange-400 hover:text-orange-300 underline underline-offset-2">
                support@lingospark.us
              </a>.
            </p>
          </section>

        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-8 px-4 mt-10">
        <div className="max-w-3xl mx-auto flex items-center justify-between text-xs text-zinc-600">
          <span>© {new Date().getFullYear()} LingoSpark. All rights reserved.</span>
          <div className="flex items-center gap-4">
            <Link href="/terms" className="hover:text-zinc-400 transition-colors">Terms of Service</Link>
            <Link href="/" className="hover:text-zinc-400 transition-colors">← Back to app</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
