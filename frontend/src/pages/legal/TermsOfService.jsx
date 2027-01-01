import usePageMeta from '../../hooks/usePageMeta'
import LegalLayout from '../../components/legal/LegalLayout'

const TERMS_SECTIONS = [
  { id: 'using-handy-grid', title: '1. Using Handy Grid' },
  { id: 'your-account', title: '2. Your Account' },
  { id: 'marketplace-role', title: '3. Our Role as a Marketplace' },
  { id: 'provider-verification', title: '4. Provider Verification' },
  { id: 'services-pricing', title: '5. Services and Pricing' },
  { id: 'bookings', title: '6. Bookings, Job Progress, and Cancellations' },
  { id: 'payments', title: '7. Payments, Commissions, and Payouts' },
  { id: 'subscriptions', title: '8. Optional Subscriptions' },
  { id: 'promotions', title: '9. Promotions' },
  { id: 'reviews', title: '10. Reviews' },
  { id: 'acceptable-use', title: '11. Messaging and Acceptable Use' },
  { id: 'reports', title: '12. Reports, Suspension, and Closing Your Account' },
  { id: 'intellectual-property', title: '13. Content and Intellectual Property' },
  { id: 'privacy', title: '14. Privacy' },
  { id: 'disclaimers', title: '15. Disclaimers, Liability Limits, and Indemnity' },
  { id: 'general', title: '16. General Provisions' },
  { id: 'governing-law', title: '17. Governing Law, Disputes, Updates, and Contact' },
]

export default function TermsOfService() {
  usePageMeta({
    title: 'Terms of Service',
    description:
      'Read the Terms of Service for using Handy Grid, including accounts, bookings, payments, provider conduct, and disputes.',
  })

  return (
    <LegalLayout
      eyebrow="Legal"
      title="Terms of Service"
      subtitle="Handy Grid, Anaji, Takoradi, Western Region, Ghana. Governed by the laws of Ghana."
      sections={TERMS_SECTIONS}
      otherDocument={{
        title: 'Privacy Policy',
        description: 'See how we collect, use, share, and protect personal data.',
        to: '/privacy',
        cta: 'Read the Privacy Policy',
      }}
    >
      <article className="prose" style={{ lineHeight: '1.7' }}>
        <section id="using-handy-grid">
          <h2>1. Using Handy Grid</h2>
          <p>
            By creating an account or using Handy Grid (our website, web app,
            Customer app, or Provider Portal), you agree to these Terms, our
            Privacy Policy, and any extra rules published for specific features
            like subscription plans or promotions. If you don't agree, don't use
            the platform.
          </p>
          <p>
            Handy Grid operates in Ghana and is built primarily for users in
            Ghana. By using it, you confirm that you're at least 18 years old
            and legally able to enter a binding contract.
          </p>
        </section>

        <section id="your-account">
          <h2>2. Your Account</h2>
          <p>
            Sign up with your legal name, a working email address, and a phone
            number that can receive verification codes. Keep your details
            accurate and current, including your mobile-money or bank payout
            details if you're a Provider.
          </p>
          <p>
            Each person or business may hold one account. A single account
            supports both Customer and Provider features, so you don't need a
            second account to offer services. Don't operate an account on
            someone else's behalf without our written permission.
          </p>
          <p>
            Keep your login credentials confidential; you're responsible for
            everything done through your account. Tell us right away at
            <code>support@handygrid.com</code> or by phone on{' '}
            <code>+233 31 202 0142</code> if you suspect someone else
            accessed it. We never ask for your password, and session
            credentials are held only while you're signed in.
          </p>
          <p>
            We may refuse, suspend, or close an account if information you gave
            is false, if you break these Terms, or if the law requires it.
          </p>
        </section>

        <section id="marketplace-role">
          <h2>3. Our Role as a Marketplace</h2>
          <p>
            Handy Grid connects Customers with independent Providers. When you
            book a service, the contract for that work is directly between the
            Customer and the Provider. Handy Grid isn't a party to that
            contract, doesn't perform the work, and isn't the employer, agent,
            or partner of any Provider.
          </p>
          <p>
            As a Provider, you're solely responsible for doing your work with
            professional skill and care, keeping the job safe, paying your own
            taxes (including income tax and VAT where applicable), managing
            your own workers, and holding any licence, permit, registration, or
            insurance Ghanaian law or your trade requires.
          </p>
          <p>
            Platform verification confirms identity only. It isn't a government
            licence, professional certification, or quality guarantee, and you
            must not present it as one.
          </p>
          <p>
            We offer tools like availability calendars, progress tracking,
            messaging, earnings reporting, and optional subscriptions, and we
            may update or change those features as Handy Grid develops.
          </p>
        </section>

        <section id="provider-verification">
          <h2>4. Provider Verification</h2>
          <p>
            Before publishing services or taking bookings, Providers must submit
            a display name, base location, service areas, and at least one
            valid ID: a Ghana Card (or government-issued ID), passport, voter
            ID, or driver's licence. Individual Providers are never asked for
            business-registration documents; business Providers may be asked for
            a business name and registration details.
          </p>
          <p>
            We usually review verification submissions within 2 business days
            and either approve them, ask for more information, or reject them
            with a recorded reason. If you're rejected, fix the issue and
            resubmit.
          </p>
          <p>
            Until you're verified, you can set up your profile and draft
            services, but you can't publish them. Suspended Providers are
            hidden from search and can't accept new bookings. We may re-verify a
            Provider anytime (for example, when documents expire, reports
            arrive, or fraud is suspected) and revoke verification if any
            information turns out to be false.
          </p>
        </section>

        <section id="services-pricing">
          <h2>5. Services and Pricing</h2>
          <p>
            Providers list services under our categories with an honest title
            and description, where the service takes place (your location, the
            Customer's location, remotely, or a mix), and the areas you serve.
          </p>
          <p>
            Prices on Handy Grid are fixed prices in Ghana cedis (GHS). Each option must state
            clearly what's included, the unit (such as per session, per event,
            or per batch), and expected duration where relevant. Handy Grid
            doesn't support hourly, range, or quote-only pricing right now; if
            we add them later, we'll publish those rules before offering them.
            Shown prices must include everything the Customer pays through the
            platform.
          </p>
          <p>
            We review submitted services before publication to verify they're
            accurate, lawful, and appropriate. If we reject a listing, we'll
            tell you why so you can edit and resubmit. Once live, you can pause
            a service (hiding it from booking until you re-publish) or archive
            it permanently.
          </p>
          <p>
            Listings, portfolio items, and profile text must be truthful and
            reflect your own work. Don't upload watermarked third-party images,
            misleading claims of licences or certifications, or content that
            infringes anyone else's rights.
          </p>
        </section>

        <section id="bookings">
          <h2>6. Bookings, Job Progress, and Cancellations</h2>
          <p>
            Booking requests show the Provider the requested times, service
            address area, and Customer's message, along with an expiry
            countdown. The Provider can accept, decline with a short reason
            shown to the Customer, or propose a new time, which gives the
            Customer a fresh 30-minute window to decide. Requests left
            unanswered when the timer runs out expire with no penalty to either
            side.
          </p>
          <p>
            Instant bookings confirm automatically as soon as the Customer
            completes payment, subject to the Provider's published
            availability.
          </p>
          <p>
            While a booking is confirmed or in progress, the Provider records
            progress updates in the Portal (on the way, arrived, work started,
            paused or resumed, and work finished) to keep the Customer
            informed. Progress markers don't alter the Provider's
            responsibility for the work itself.
          </p>
            <p>
              Customers can cancel a confirmed booking through Handy Grid. If a
              Customer cancels with less than 24 hours' notice or fails to
              attend, the cancellation policy shown at booking sets out what (if
              anything) the Customer is charged. Any refund is handled under
              Section 7 and Paystack's rules.
            </p>
          <p>
            Providers may cancel a confirmed booking only for a genuine reason
            and must give the Customer a clear explanation through Handy Grid.
            Repeated cancellations or no-shows hurt Customers and can lead to
            suspension under Section 12.
          </p>
          <p>
            If a booking is disputed, either side may report it through Handy
            Grid. We'll review the booking record, messages, progress updates,
            and payment status, and may direct a refund, a re-booking, or the
            release of earnings.
          </p>
        </section>

        <section id="payments">
          <h2>7. Payments, Commissions, and Payouts</h2>
          <p>
            All amounts on Handy Grid are stated in Ghana cedis (GHS) unless
            stated otherwise.
          </p>
          <p>
            Customers pay through Paystack (Ghana), by card or mobile money,
            including MTN MoMo and Telecel Cash where Paystack offers them.
            Handy Grid doesn't receive or store
            card numbers or mobile-money credentials; payment, refund, and
            chargeback processing follows Paystack's terms.
          </p>
          <p>
            For each completed booking, Handy Grid charges the Provider a
            commission of 10% of the gross booking amount, or the rate
            displayed on your Earnings screen when the booking is placed. Your
            Earnings screen shows the gross amount, the commission, and your
            net payout for every booking.
          </p>
          <p>
            A Provider's net earnings become payable once the Customer confirms
            completion or after the published confirmation window passes without
            a dispute. We schedule payouts weekly to the mobile-money or bank
            destination you designated, net of commission. Handy Grid doesn't
            offer wallet or self-withdrawal features at launch; if introduced
            later, their terms will appear in the Portal.
          </p>
          <p>
            We may withhold, delay, or reverse a payout if a booking is
            disputed, a payment is reversed by Paystack, fraud is suspected, or
            the law requires it. Providers cover their own taxes on earnings
            and any fees charged by their bank or mobile-money provider.
          </p>
        </section>

        <section id="subscriptions">
          <h2>8. Optional Subscriptions</h2>
          <p>
            You don't need a subscription to list services or take bookings.
            When we offer optional monthly or annual plans, the benefits,
            billing cycle, and total price appear in the Portal before checkout.
          </p>
          <p>
            Plans renew automatically at the end of each billing cycle unless
            you cancel in the Portal before the renewal date. A cancelled plan
            stays active until the paid period ends. If a renewal payment
            fails, the Portal shows a payment-failure notice and retries during
            a set grace period so you can retry payment before plan benefits
            pause.
          </p>
        </section>

        <section id="promotions">
          <h2>9. Promotions</h2>
          <p>
            We may run promotions (percentage or fixed-amount discounts) on
            selected services. Where enabled, Providers may run their own
            promotions within published limits. Promo prices apply only
            during the stated dates and can't be combined unless the promotion
            says so. Commission is calculated on the discounted gross amount
            the Customer actually pays.
          </p>
        </section>

        <section id="reviews">
          <h2>10. Reviews</h2>
          <p>
            Only a Customer with a completed booking may leave a review. Each
            booking gets one review, reflecting their genuine experience. A Provider may
            post one public reply to each review.
          </p>
          <p>
            Don't submit, arrange, or buy fake, incentivised, or retaliatory
            reviews, review a business you didn't book through Handy Grid, or
            use a review to attack a person rather than describe the work. We
            don't edit a review's wording, though we may hide a review while
            investigating a report and remove reviews that are unlawful,
            defamatory, or break these Terms.
          </p>
        </section>

        <section id="acceptable-use">
          <h2>11. Messaging and Acceptable Use</h2>
          <p>
            Handy Grid provides in-platform messaging so Customers and Providers
            can coordinate bookings. Messages are logged for safety and dispute
            resolution. Phone numbers stay private unless you choose to share
            your own contact details in a message; if you share them, you
            accept the risks.
          </p>
          <p>When using Handy Grid, you must not:</p>
          <ul>
            <li>harass, threaten, defame, or discriminate against anyone;</li>
            <li>offer, ask for, or accept off-platform payment for a booking or service introduced through Handy Grid;</li>
            <li>advertise services that are unlawful or break these Terms;</li>
            <li>impersonate another person or business, or lie about your identity, licence, certification, or affiliation;</li>
            <li>scrape, reverse-engineer, overload, or interfere with the platform or its data;</li>
            <li>upload malware or content that infringes someone else's rights;</li>
            <li>break any applicable law, including data-protection and consumer-protection laws.</li>
          </ul>
          <p>
            We may apply sending limits, moderation filters, and spam
            protections in messaging, and remove messages that violate this
            section. You remain responsible for what you send.
          </p>
        </section>

        <section id="reports">
          <h2>12. Reports, Suspension, and Closing Your Account</h2>
          <p>
            You can report another user, message, service, or review inside
            Handy Grid. We may request further details, and we treat good-faith
            reports confidentially under our Privacy Policy.
          </p>
          <p>
            We may suspend or restrict your access, in whole or in part, if we
            reasonably believe:
          </p>
          <ul>
            <li>you're breaching or have breached these Terms;</li>
            <li>you pose a risk of fraud, danger, or unlawful activity;</li>
            <li>repeated cancellations or no-shows by you as a Provider are harming Customers;</li>
            <li>Ghanaian law or a regulator requires it.</li>
          </ul>
          <p>
            Where practical, we'll tell you the reason and give you a route to
            respond. A suspended Provider is hidden from search and can't
            accept new bookings, though you may complete and be paid for work
            already in progress unless we tell you otherwise in writing. You can
            appeal a suspension through <code>support@handygrid.com</code>.
            Serious or repeated breaches can result in permanent account
            termination.
          </p>
          <p>
            You can stop using Handy Grid and close your account anytime in the
            Portal or by emailing <code>support@handygrid.com</code>. Closing
            your account doesn't cancel obligations that arose beforehand,
            including completed bookings, pending payouts, and clauses meant to
            survive closure.
          </p>
        </section>

        <section id="intellectual-property">
          <h2>13. Content and Intellectual Property</h2>
          <p>
            Handy Grid owns the Handy Grid name, software, design, trademarks,
            and the content we publish. Nothing in these Terms transfers any of
            our intellectual property to you.
          </p>
          <p>
            You keep ownership of the content you upload (profile text, photos,
            videos, and portfolio items). You grant Handy Grid a non-exclusive,
            worldwide, royalty-free licence to host, copy, display, and
            distribute that content on and through the platform while your
            account or listing is active, and to keep backup copies for a
            reasonable time afterwards. You confirm you hold all rights needed
            for what you upload. We may remove reported infringing content and
            require a valid replacement before a listing goes live again;
            repeat infringement can lead to suspension or termination.
          </p>
        </section>

        <section id="privacy">
          <h2>14. Privacy</h2>
          <p>
            We process personal data in line with our Privacy Policy and
            Ghana's Data Protection Act, 2012 (Act 843). If these Terms and the
            Privacy Policy ever conflict on data handling, the Privacy Policy
            controls.
          </p>
        </section>

        <section id="disclaimers">
          <h2>15. Disclaimers, Liability Limits, and Indemnity</h2>
          <p>
            Handy Grid is provided on an "as is" and "as available" basis.
            While we work to keep the platform running and listings accurate,
            we don't promise uninterrupted or error-free service, guaranteed
            demand for any Provider's services, or the quality, safety,
            legality, or fitness for purpose of any Provider's work.
          </p>
          <p>
            To the fullest extent permitted by Ghanaian law, Handy Grid isn't
            liable for loss of profit, revenue, goodwill, or anticipated
            savings; indirect, special, or consequential loss; or losses
            arising from the acts or omissions of another user or any third
            party, including Paystack outages. Where Handy Grid is found liable
            to you, our total liability for all claims connected to the platform
            in any 12-month period is limited to the total fees and commissions
            we actually received from you in that period (except where
            Ghanaian law doesn't allow a limitation, including for death or
            personal injury caused by negligence, or for fraud).
          </p>
          <p>
            You agree to indemnify Handy Grid against losses, claims, damages,
            and reasonable costs arising from your breach of these Terms, your
            unlawful acts, or your content or services, except where Ghanaian
            law doesn't allow that indemnity.
          </p>
        </section>

        <section id="general">
          <h2>16. General Provisions</h2>
          <p><strong>Notices:</strong> We may send notices to your registered
          email, by SMS, or via a message in your account (treated as received
          when delivered to your account). Send formal legal notices to
          <code>legal@handygrid.com</code>.</p>
          <p><strong>Events beyond reasonable control:</strong> Neither side is
          liable for delay or failure caused by events outside its reasonable
          control (such as natural disasters, epidemics, war, civil disorder,
          strikes, network or gateway failures, or government action) provided
          the affected side notifies the other promptly and takes reasonable
          steps to limit the impact.</p>
          <p><strong>Assignment:</strong> You can't transfer your rights or
          obligations under these Terms without our written consent. We may
          assign these Terms together with the business and will notify you if
          an assignment materially affects you.</p>
          <p><strong>Severability, entire agreement, and no waiver:</strong> If
          any part of these Terms is held invalid, the rest stays in force.
          Together with our Privacy Policy and published feature rules, these
          Terms form the entire agreement between us and replace earlier
          versions. Failing to enforce a right once doesn't waive it.</p>
        </section>

        <section id="governing-law">
          <h2>17. Governing Law, Disputes, Updates, and Contact</h2>
          <p>These Terms are governed by the laws of the Republic of Ghana.</p>
          <p>
            If a dispute arises from or in connection with these Terms or
            Handy Grid, both sides will first try to resolve it in good faith
            within 30 days of a written complaint. If it isn't resolved, it
            will be settled by the courts of Ghana sitting in Takoradi, in the
            Western Region, though
            either side may still seek urgent interim relief where the law
            allows.
          </p>
          <p>
            We may update these Terms as Handy Grid develops. Where an update
            materially reduces your rights or adds new obligations, we'll give
            you at least 30 days' notice in the platform, by email, or by SMS
            before it takes effect. Continuing to use Handy Grid after the
            effective date means you accept the updated Terms; if you don't
            accept them, close your account before they take effect.
          </p>
          <p>
            Questions and complaints go to <code>support@handygrid.com</code> or{' '}
            <code>+233 31 202 0142</code>, or write to Handy Grid, Anaji,
            Takoradi, Western Region, Ghana, or use our in-platform support
            channel. The
            latest version of these Terms is always available in your account.
          </p>
        </section>
      </article>
    </LegalLayout>
  )
}
