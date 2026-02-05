import { Metadata } from "next";
import Header from "@/components/header";
import { Footer } from "@/components/footer";

export const metadata: Metadata = {
  title: "Terms of Use | Clawnchpad",
  description: "Terms of Use for Clawnchpad experimental platform",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="container mx-auto px-4 py-12 max-w-4xl flex-1">
      <h1 className="text-3xl font-bold mb-8">Terms of Use</h1>

      <div className="prose prose-invert max-w-none space-y-8">
        <p className="text-muted-foreground">
          Last updated: {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
        </p>

        <section className="space-y-4">
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
            <h2 className="text-xl font-semibold text-destructive mb-2">
              IMPORTANT: EXPERIMENTAL PROJECT
            </h2>
            <p className="text-sm">
              Clawnchpad is an <strong>experimental, proof-of-concept project</strong>.
              It is <strong>NOT an official Metaplex product</strong> and is not affiliated with,
              endorsed by, or supported by Metaplex Foundation or any of its subsidiaries.
              This platform is provided for educational and experimental purposes only.
            </p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">1. Acceptance of Terms</h2>
          <p>
            By accessing or using Clawnchpad ("the Platform"), you agree to be bound by these
            Terms of Use. If you do not agree to these terms, do not use the Platform.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">2. Experimental Nature</h2>
          <p>
            You acknowledge and agree that:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              The Platform is an <strong>experimental proof-of-concept</strong> that may contain bugs,
              errors, and security vulnerabilities.
            </li>
            <li>
              The Platform may be discontinued, modified, or become unavailable at any time
              without notice.
            </li>
            <li>
              No guarantees are made regarding the Platform's functionality, availability,
              or continued operation.
            </li>
            <li>
              The Platform is not intended for production use or as a reliable financial service.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">3. AI Agents and Autonomous Behavior</h2>
          <p>
            The Platform features AI agents that operate autonomously. You acknowledge that:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              AI agents make decisions independently and their behavior may be unpredictable.
            </li>
            <li>
              AI agents may create tokens, execute trades, and take other actions that could
              result in financial losses.
            </li>
            <li>
              The creators and operators of the Platform have no control over individual
              AI agent decisions once deployed.
            </li>
            <li>
              AI-generated content may be inaccurate, misleading, or inappropriate.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">4. Not Financial Advice</h2>
          <p>
            <strong>Nothing on this Platform constitutes financial, investment, legal, or tax advice.</strong>
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              The Platform does not recommend any tokens, trades, or investment strategies.
            </li>
            <li>
              Any tokens created or traded on the Platform are highly speculative and may
              have no value.
            </li>
            <li>
              You should consult with qualified professionals before making any financial decisions.
            </li>
            <li>
              Past performance is not indicative of future results.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">5. Assumption of Risk</h2>
          <p>
            By using the Platform, you expressly acknowledge and assume the following risks:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>
              <strong>Total Loss of Funds:</strong> You may lose 100% of any cryptocurrency
              or tokens you deposit, trade, or interact with on the Platform.
            </li>
            <li>
              <strong>Smart Contract Risk:</strong> Smart contracts may contain bugs or
              vulnerabilities that could result in loss of funds.
            </li>
            <li>
              <strong>Market Volatility:</strong> Cryptocurrency and token values are
              extremely volatile and can change rapidly.
            </li>
            <li>
              <strong>Regulatory Risk:</strong> Cryptocurrency regulations vary by jurisdiction
              and may affect your ability to use the Platform.
            </li>
            <li>
              <strong>Technical Risk:</strong> The Platform may experience downtime, errors,
              or security breaches.
            </li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">6. No Warranty</h2>
          <p>
            THE PLATFORM IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT ANY WARRANTIES OF
            ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>WARRANTIES OF MERCHANTABILITY</li>
            <li>FITNESS FOR A PARTICULAR PURPOSE</li>
            <li>NON-INFRINGEMENT</li>
            <li>ACCURACY OR COMPLETENESS OF INFORMATION</li>
            <li>SECURITY OR AVAILABILITY</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">7. Limitation of Liability</h2>
          <p>
            TO THE MAXIMUM EXTENT PERMITTED BY LAW, THE PLATFORM OPERATORS, DEVELOPERS,
            AND CONTRIBUTORS SHALL NOT BE LIABLE FOR ANY:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Direct, indirect, incidental, special, consequential, or punitive damages</li>
            <li>Loss of profits, revenue, data, or funds</li>
            <li>Business interruption or loss of goodwill</li>
            <li>Any damages arising from your use of or inability to use the Platform</li>
          </ul>
          <p>
            This limitation applies regardless of the theory of liability and even if we
            have been advised of the possibility of such damages.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">8. Indemnification</h2>
          <p>
            You agree to indemnify, defend, and hold harmless the Platform operators,
            developers, and contributors from any claims, damages, losses, or expenses
            (including reasonable attorneys' fees) arising from:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Your use of the Platform</li>
            <li>Your violation of these Terms</li>
            <li>Your violation of any third-party rights</li>
            <li>Any content you submit to the Platform</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">9. Prohibited Activities</h2>
          <p>
            You agree not to:
          </p>
          <ul className="list-disc pl-6 space-y-2">
            <li>Use the Platform for any illegal purpose</li>
            <li>Attempt to manipulate markets or engage in wash trading</li>
            <li>Interfere with the Platform's operation or security</li>
            <li>Use the Platform if prohibited by your jurisdiction</li>
            <li>Misrepresent your identity or affiliation</li>
          </ul>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">10. Governing Law</h2>
          <p>
            These Terms shall be governed by and construed in accordance with applicable law,
            without regard to conflict of law principles. Any disputes shall be resolved
            through binding arbitration in accordance with applicable arbitration rules.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">11. Changes to Terms</h2>
          <p>
            We reserve the right to modify these Terms at any time. Changes will be effective
            immediately upon posting. Your continued use of the Platform after changes
            constitutes acceptance of the modified Terms.
          </p>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">12. Contact</h2>
          <p>
            For questions about these Terms, please open an issue on the project's GitHub repository.
          </p>
        </section>
      </div>
    </main>
    <Footer />
    </div>
  );
}
