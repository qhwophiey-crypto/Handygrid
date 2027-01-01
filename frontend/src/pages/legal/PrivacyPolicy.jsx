import usePageMeta from '../../hooks/usePageMeta'
import LegalLayout from '../../components/legal/LegalLayout'

const PRIVACY_SECTIONS = [
  { id: 'who-we-are', title: '1. Who We Are' },
  { id: 'what-data', title: '2. What Data We Collect' },
  { id: 'how-why', title: '3. How and Why We Use Your Data' },
  { id: 'who-share', title: '4. Who We Share Data With' },
  { id: 'protection', title: '5. How We Protect Your Data' },
  { id: 'rights', title: '6. Your Rights' },
  { id: 'cookies', title: '7. Cookies and Browser Storage' },
  { id: 'children', title: '8. Children' },
  { id: 'changes', title: '9. Changes and Contact' },
]

export default function PrivacyPolicy() {
  usePageMeta({
    title: 'Privacy Policy',
    description:
      "Learn how Handy Grid collects, uses, shares, and protects personal data under Ghana's Data Protection Act, 2012 (Act 843).",
  })

  return (
    <LegalLayout
      eyebrow="Legal"
      title="Privacy Policy"
      subtitle="Handy Grid, Anaji, Takoradi, Western Region, Ghana. Data Protection Act, 2012 (Act 843)."
      sections={PRIVACY_SECTIONS}
      otherDocument={{
        title: 'Terms of Service',
        description: 'Read the rules for using Handy Grid, bookings, payments, and provider conduct.',
        to: '/terms',
        cta: 'Read the Terms of Service',
      }}
    >
      <article className="prose" style={{ lineHeight: '1.7' }}>
        <section id="who-we-are">
          <h2>1. Who We Are</h2>
          <p>
            This Privacy Policy explains how Handy Grid (Takoradi, Ghana) collects,
            uses, shares, and protects your personal data when you use our
            marketplace, including the Customer web app and the Provider Portal.
            Read it alongside our Terms of Service.
          </p>
          <p>
            We follow Ghana's Data Protection Act, 2012 (Act 843) and applicable
            Ghanaian law. Where we rely on your consent to process data, you can
            withdraw it anytime, and we'll let you know if doing so affects any
            feature.
          </p>
          <p>
            For privacy questions or data requests, email
            <code>privacy@handygrid.com</code>, call <code>+233 31 202 0142</code>,
            message our Data Protection team
            through the Help &amp; Support section in your account, or write to
            Handy Grid, Anaji, Takoradi, Western Region, Ghana.
          </p>
        </section>

        <section id="what-data">
          <h2>2. What Data We Collect</h2>
          <p>
            We collect the details you give us when you sign up, verify your
            identity, list services, book jobs, send messages, or receive
            payouts, along with basic technical data from your device. We only
            ask for what the service requires. Individual Providers are never
            asked for business-registration papers.
          </p>
          <ul>
            <li>
              <strong>Account and profile data:</strong> Your name, email, phone
              number, display name, bio, headline, base location, profile photo,
              weekly hours, and portfolio items. We use this to run your
              account, show your profile to Customers, and keep safety records.
              Kept for the life of your account, plus up to 24 months.
            </li>
            <li>
              <strong>Provider identity documents:</strong> Your Ghana Card (or
              government-issued ID), passport, voter ID, or driver's licence
              copy and reference number. Used to verify your identity and
              prevent fraud. Stored privately, viewed only by our review team
              via expiring links, and never shown to Customers. Deleted within
              90 days after a final verification decision, unless the law
              requires us to keep them longer.
            </li>
            <li>
              <strong>Booking and job data:</strong> Requested times, service
              address and area, job-site coordinates, notes, progress updates,
              and booking history. Exact addresses and coordinates are shown
              only to the Customer and Provider on that booking. Kept for
              7 years to meet tax and audit duties.
            </li>
            <li>
              <strong>Messages and reports:</strong> In-platform chats,
              attachments, and moderation reports. Used so you can coordinate
              jobs, stay safe, and resolve disputes. Kept for the life of your
              account, plus 24 months.
            </li>
            <li>
              <strong>Payment and payout data:</strong> Paystack references,
              booking totals (in GHS), commission and net amounts, and your mobile-money
              or bank payout details. We never receive or store your card
              numbers or mobile-money credentials. Paystack handles those
              directly as a separate data controller. Kept for 7 years to meet
              tax and audit duties.
            </li>
            <li>
              <strong>Technical and preference data:</strong> Device and browser
              information, security logs, notification settings, and your light
              or dark theme preference (saved on your device). Used for
              security, abuse prevention, and remembering your settings. Kept
              for up to 12 months.
            </li>
          </ul>
        </section>

        <section id="how-why">
          <h2>3. How and Why We Use Your Data</h2>
          <p>
            We use your personal data to create and run your account and verify
            Providers; publish profiles and service listings; match, schedule,
            and track bookings; deliver messages between Customers and
            Providers; process payments, commissions, and payouts; handle
            support, disputes, fraud prevention, and tax records; and notify
            you about your account, booking requests, messages, and plan
            renewals.
          </p>
          <p>
            Under Act 843, we process your data because it's needed to fulfil a
            booking or contract with you, because we have a legitimate interest
            in running a safe marketplace (such as fraud monitoring), because
            Ghanaian law requires it (such as keeping tax records), or because
            you've consented (such as optional marketing). You can object to
            processing based on legitimate interest by emailing
            <code>privacy@handygrid.com</code>.
          </p>
          <p>
            Marketing messages are optional. You can switch them off anytime in
            your account notification settings or via the link in any marketing
            email or SMS. Service and security messages, like verification
            results or failed-payment alerts, stay on while your account is
            active.
          </p>
        </section>

        <section id="who-share">
          <h2>4. Who We Share Data With</h2>
          <p>
            We don't sell your personal data. We share it only with: the other
            person on your booking (your display name, and your address only
            after a booking is accepted); Paystack (Ghana) (to process Customer payments by card or mobile money and
            Provider payouts); hosting and messaging providers (third-party
            services that host Handy Grid and deliver email and SMS
            notifications, bound by contract to use your data only on our
            instructions); advisers and auditors (legal and accounting advisers
            when genuinely required); and authorities (law enforcement,
            regulators, or courts when Ghanaian law or a valid legal order
            requires it).
          </p>
          <p>
            If Handy Grid is sold, merged, or transferred, your data may pass
            to the new owner under protections at least as strict as this
            policy, and we'll notify you beforehand where the law requires it.
          </p>
          <p>
            Some infrastructure providers we use operate outside Ghana. When
            data crosses borders, we put contractual safeguards in place to keep
            it protected.
          </p>
        </section>

        <section id="protection">
          <h2>5. How We Protect Your Data</h2>
          <p>
            We encrypt data in transit, limit staff access to what each role
            needs (only the review team can view ID documents), serve document
            previews through short-lived signed links, and hold sign-in session
            tokens in memory rather than storing them on your device. Only your
            theme preference stays stored on your device.
          </p>
          <p>
            If a data breach creates a legal duty to notify under Act 843, we'll
            inform you and Ghana's Data Protection Commission without undue
            delay and explain what we're doing to fix it.
          </p>
        </section>

        <section id="rights">
          <h2>6. Your Rights</h2>
          <p>
            Under the Data Protection Act, 2012 (Act 843), you have the right
            to:
          </p>
          <ul>
            <li>ask what personal data we hold about you and get a copy;</li>
            <li>ask us to correct inaccurate or incomplete data;</li>
            <li>ask us to delete data we no longer have a lawful reason to keep;</li>
            <li>object to or ask us to restrict certain processing;</li>
            <li>complain to us first at <code>privacy@handygrid.com</code>, and if you aren't satisfied, to the Data Protection Commission of Ghana.</li>
          </ul>
          <p>
            Write to <code>privacy@handygrid.com</code> or call{' '}
            <code>+233 31 202 0142</code> with enough detail for
            us to verify your identity. We'll respond within 30 days. Where the
            law lets us refuse part of a request (for instance, when keeping
            records is required for an open booking dispute or tax compliance),
            we'll explain why.
          </p>
        </section>

        <section id="cookies">
          <h2>7. Cookies and Browser Storage</h2>
          <p>
            Handy Grid uses only essential cookies and browser storage to keep
            you signed in and remember choices like your theme preference. We
            don't use advertising cookies. If we introduce optional analytics
            later, they'll run only with your consent, which you can withdraw
            anytime. Clearing your browser storage logs you out and resets your
            preferences.
          </p>
        </section>

        <section id="children">
          <h2>8. Children</h2>
          <p>
            Handy Grid is strictly for users aged 18 and over. We don't
            knowingly collect personal data from children. If you believe
            someone under 18 has given us personal data, contact
            <code>privacy@handygrid.com</code> and we'll delete it.
          </p>
        </section>

        <section id="changes">
          <h2>9. Changes and Contact</h2>
          <p>
            When we make material changes to this policy, we'll notify you
            inside Handy Grid, by email, or by SMS at least 30 days before they
            take effect. The current dated version is always available in your
            account, and earlier versions are available on request.
          </p>
          <p>
            Send questions or complaints to <code>privacy@handygrid.com</code>
            or <code>+233 31 202 0142</code>, or write to Handy Grid, Anaji,
            Takoradi, Western Region, Ghana. If we can't resolve your complaint,
            you may take it to the Data Protection Commission of Ghana.
          </p>
        </section>
      </article>
    </LegalLayout>
  )
}
