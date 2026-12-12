/**
 * Owner: Member 3 (Customer UI)
 * Purpose: 3-step How HANDY GRID Works section + Protected Booking Guarantee + FAQs.
 */
import React from 'react';
import { CalendarCheck, Lock, Search, ShieldCheck, UserCheck } from '../common/LucideIcons.jsx';

const STEPS = [
  {
    number: '01',
    title: 'Find a Service',
    description:
      'Search for the service you need and pick your locality across Takoradi, Sekondi, Anaji, Effiakuma, and surrounding environs.',
    icon: Search,
  },
  {
    number: '02',
    title: 'Choose a Professional',
    description:
      'Compare verified provider profiles, service checklists, credentials, and real customer reviews.',
    icon: UserCheck,
  },
  {
    number: '03',
    title: 'Book with Confidence',
    description:
      'Confirm your preferred date and pay securely via MTN MoMo, Telecel Cash, or card with escrow protection.',
    icon: CalendarCheck,
  },
];

const FAQS = [
  {
    q: 'How are professionals verified in Takoradi?',
    a: 'Every applicant completes Ghana Card identity verification, trade credential checks, and local reference screening with our Takoradi vetting team before appearing on the marketplace.',
  },
  {
    q: 'How does Mobile Money escrow work?',
    a: 'When you book via MTN MoMo, Telecel Cash, or card, payment is safeguarded until the specialist completes your requested service checklist.',
  },
  {
    q: 'Which areas around Takoradi are covered?',
    a: 'We serve Beach Road, Chapel Hill, Windy Ridge, Anaji, Airport Ridge, Fijai, Effiakuma, Kwesimintsim, Market Circle, Kojokrom, Sekondi, and Tarkwa.',
  },
];

export function HowItWorksSection({ standalone = false }) {
  return (
    <section id="how-it-works" className="py-5 bg-white">
      <div className="container-xl px-3 px-lg-4 py-lg-4">
        <div className="mb-4 mb-lg-5 hg-max-w-lg">
          <p className="small fw-semibold text-hg-blue mb-2">
            Simple, Transparent Process
          </p>
          <h2 className="font-display h2 fw-bold text-hg-navy mb-2">
            How HANDY GRID Works
          </h2>
          <p className="text-secondary mb-0">
            Go from household problem to confirmed appointment in three straightforward steps.
          </p>
        </div>

        <div className="row row-cols-1 row-cols-md-3 g-4">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.number} className="col">
                <div className="p-4 rounded-4 bg-hg-soft border border-hg-blue h-100">
                  <div className="d-flex align-items-center justify-content-between mb-4">
                    <div className="hg-brand-badge hg-step-badge">
                      <Icon size={22} className="text-white" aria-hidden="true" />
                    </div>
                    <span className="font-display fs-3 fw-bold text-hg-blue opacity-50 tabular-nums">
                      {step.number}
                    </span>
                  </div>

                  <h3 className="font-display h5 fw-semibold text-hg-navy mb-2">
                    {step.number}. {step.title}
                  </h3>
                  <p className="small text-secondary lh-base mb-0">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {standalone && (
          <div className="row g-4 mt-4 pt-4 border-top">
            <div className="col-lg-5">
              <div className="bg-hg-dark-card text-white rounded-4 p-4 p-lg-5 h-100">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <ShieldCheck size={24} className="text-hg-blue-light" aria-hidden="true" />
                  <h3 className="font-display h5 fw-bold mb-0">Protected Booking Guarantee</h3>
                </div>
                <p className="small text-hg-ice lh-base mb-3">
                  Every booking confirmed on HANDY GRID receives a unique Takoradi dispatch reference, arrival window SMS/WhatsApp tracking, and 30-day workmanship follow-up support.
                </p>
                <div className="d-flex align-items-center gap-2 small text-hg-blue-light">
                  <Lock size={15} aria-hidden="true" />
                  <span>MTN MoMo, Telecel Cash & Card Escrow</span>
                </div>
              </div>
            </div>

            <div className="col-lg-7">
              <h3 className="font-display h5 fw-bold text-hg-navy mb-3">
                Frequently Asked Questions
              </h3>
              <div className="d-flex flex-column gap-3">
                {FAQS.map((faq) => (
                  <div key={faq.q} className="p-4 rounded-4 bg-hg-soft border border-hg-blue">
                    <h4 className="font-display h6 fw-semibold text-hg-navy mb-1">
                      {faq.q}
                    </h4>
                    <p className="small text-secondary lh-base mb-0">{faq.a}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default HowItWorksSection;
