/**
 * Owner: Member 3 (Customer UI) & Member 4 (Provider UI)
 * Purpose: Trust pillars section and "Turn Your Skills Into Opportunities" provider recruitment card.
 */
import React from 'react';
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Headphones,
  Lock,
  MessageSquareText,
} from '../common/LucideIcons.jsx';
import { ResilientImage } from '../common/ResilientImage.jsx';
import { assetUrl } from '../../utils/assetUrl.js';

const TRUST_PILLARS = [
  {
    title: 'Verified Service Providers',
    description:
      'Every artisan completes Ghana Card identity verification, skill certification checks, and reference screening before listing.',
    icon: BadgeCheck,
  },
  {
    title: 'Secure Escrow Payments',
    description:
      'Pay safely via MTN Mobile Money, Telecel Cash, or Visa/Mastercard. Funds are released only once your service is completed.',
    icon: Lock,
  },
  {
    title: 'Transparent Ratings & Reviews',
    description:
      'Read unedited reviews and compare verified credentials from confirmed customers in your locality.',
    icon: MessageSquareText,
  },
  {
    title: 'Easy Scheduling & Booking',
    description:
      'Select your preferred date and time slot in under two minutes with real-time SMS and WhatsApp confirmation.',
    icon: CalendarClock,
  },
  {
    title: 'Reliable Local Support',
    description:
      'Our Takoradi-based customer care team is ready seven days a week to assist with rescheduling or workmanship guarantees.',
    icon: Headphones,
  },
];

const PROVIDER_BENEFITS = [
  'Zero subscription fees — pay only on completed bookings',
  'Direct next-day payouts to your MTN MoMo or bank account',
  'Verified digital profile to build lasting customer trust',
];

export function TrustAndProviderSections({ onOpenProviderApply }) {
  return (
    <>
      <section id="about" className="py-5 bg-white">
        <div className="container-xl px-3 px-lg-4 py-lg-4">
          <div className="row g-4 g-lg-5 align-items-start">
            <div className="col-lg-5">
              <p className="small fw-semibold text-hg-blue mb-2">
                Why Choose HANDY GRID?
              </p>
              <h2 className="font-display h2 fw-bold text-hg-navy mb-3">
                Built for Accountability, Safety, and Everyday Convenience.
              </h2>
              <p className="text-secondary lh-base mb-4">
                Finding dependable tradespeople shouldn’t depend on guesswork or last-minute phone calls. HANDY GRID brings structure, verified profiles, and reliable standards to local services across Takoradi and its environs.
              </p>

              <div className="p-4 rounded-4 bg-hg-soft border border-hg-blue">
                <p className="font-display h6 fw-semibold text-hg-navy mb-1">
                  30-Day Service Assurance
                </p>
                <p className="small text-secondary lh-base mb-0">
                  If an issue arises with a completed repair booked through HANDY GRID, our support team coordinates a prompt follow-up resolution.
                </p>
              </div>
            </div>

            <div className="col-lg-7">
              <div className="row g-3 g-md-4">
                {TRUST_PILLARS.map((pillar, idx) => {
                  const Icon = pillar.icon;
                  const isLast = idx === TRUST_PILLARS.length - 1;
                  return (
                    <div key={pillar.title} className={isLast ? 'col-12' : 'col-sm-6'}>
                      <div className="hg-card p-4 h-100">
                        <div className="hg-icon-box mb-3">
                          <Icon size={20} aria-hidden="true" />
                        </div>
                        <h3 className="font-display h6 fw-semibold text-hg-navy mb-2">
                          {pillar.title}
                        </h3>
                        <p className="small text-secondary lh-base mb-0">
                          {pillar.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-4 bg-white">
        <div className="container-xl px-3 px-lg-4 pb-lg-4">
          <div className="bg-hg-navy-card rounded-4 overflow-hidden">
            <div className="row g-0 align-items-stretch">
              <div className="col-lg-7 p-4 p-sm-5 d-flex flex-column justify-content-center">
                <p className="small fw-semibold text-hg-blue-light mb-2">
                  For Skilled Artisans & Specialists
                </p>
                <h2 className="font-display h2 fw-bold text-white mb-3">
                  Turn Your Skills Into Opportunities.
                </h2>
                <p className="text-hg-ice lh-base mb-4 hg-max-w-md">
                  Join skilled plumbers, electricians, hairstylists, tutors, caterers, and mechanics across Sekondi-Takoradi receiving steady, verified customer bookings in their neighbourhood.
                </p>

                <ul className="list-unstyled d-flex flex-column gap-2 small text-white mb-4">
                  {PROVIDER_BENEFITS.map((item) => (
                    <li key={item} className="d-flex align-items-start gap-2">
                      <CheckCircle2
                        size={16}
                        className="text-hg-blue-light flex-shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <div>
                  <button
                    type="button"
                    onClick={onOpenProviderApply}
                    className="btn hg-btn-primary d-inline-flex align-items-center gap-2 px-4 py-3 text-nowrap"
                  >
                    <span>Join as a Provider</span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="col-lg-5 hg-provider-photo-col">
                <ResilientImage
                  src={assetUrl('images/provider_carpenter_clean_1794928920701.jpg')}
                  alt="Ghanaian carpenter measuring timber at a sunlit workshop bench"
                  initials="HG"
                  subtitle="Grow Your Trade on HANDY GRID"
                  className="w-100 h-100 object-fit-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default TrustAndProviderSections;
