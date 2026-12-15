/**
 * Owner: Member 3 (Customer UI)
 * Purpose: Verified customer stories (testimonials) and bottom call-to-action banner.
 */
import React from 'react';
import { ArrowRight, Star } from '../common/LucideIcons.jsx';
import { TESTIMONIALS } from '../../data/marketplaceData.js';
import { ResilientImage } from '../common/ResilientImage.jsx';

export function TestimonialsAndCtaSection({
  onFindService,
  onJoinProvider,
  onOpenContact,
}) {
  return (
    <>
      <section className="section-blue-tint py-5 border-top border-hg-blue">
        <div className="container-xl px-3 px-lg-4 py-lg-4">
          <div className="mb-4 mb-lg-5 hg-max-w-lg">
            <p className="small fw-semibold text-hg-blue mb-2">Customer Stories</p>
            <h2 className="font-display h2 fw-bold text-hg-navy mb-0">
              Trusted by Households and Businesses Across Takoradi & Environs
            </h2>
          </div>

          <div className="row row-cols-1 row-cols-md-3 g-4">
            {TESTIMONIALS.map((item) => (
              <div key={item.id} className="col">
                <figure className="hg-card p-4 h-100 d-flex flex-column justify-content-between shadow-sm mb-0">
                  <div>
                    <div
                      className="d-flex align-items-center gap-1 mb-3"
                      aria-label={`${item.rating} out of 5 stars`}
                    >
                      {Array.from({ length: item.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          size={16}
                          fill="var(--hg-primary)"
                          color="var(--hg-primary)"
                          aria-hidden="true"
                        />
                      ))}
                    </div>

                    <blockquote className="small text-body lh-base mb-0">
                      “{item.quote}”
                    </blockquote>
                  </div>

                  <figcaption className="mt-4 pt-3 border-top border-light-subtle d-flex align-items-center gap-3">
                    <div className="rounded-circle overflow-hidden bg-hg-soft flex-shrink-0 hg-avatar-sm">
                      <ResilientImage
                        src={item.image}
                        alt={item.name}
                        initials={item.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                        className="w-100 h-100 object-fit-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display small fw-semibold text-hg-navy text-truncate mb-0">
                        {item.name}
                      </p>
                      <p className="small text-secondary text-truncate mb-0">
                        {item.role} · {item.locality}
                      </p>
                    </div>
                  </figcaption>
                </figure>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-5 bg-white">
        <div className="container-xl px-3 px-lg-4 py-lg-3">
          <div className="hero-blue-canvas rounded-4 p-4 p-sm-5 text-center mx-auto text-white shadow-lg hg-max-w-5xl">
            <h2 className="font-display h2 fw-bold text-white mx-auto hg-max-w-lg mb-3">
              Your Next Trusted Professional Is Just a Click Away.
            </h2>
            <p className="text-hg-ice mx-auto hg-max-w-md mb-4">
              Browse verified specialists across Sekondi-Takoradi, read confirmed customer reviews, and schedule help at your convenience.
            </p>
            <div className="d-flex flex-wrap align-items-center justify-content-center gap-3">
              <button
                type="button"
                onClick={onFindService}
                className="btn btn-light text-hg-navy fw-semibold d-inline-flex align-items-center gap-2 px-4 py-3 rounded-3 text-nowrap"
              >
                <span>Find a Service</span>
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onJoinProvider}
                className="btn hg-btn-primary border border-white border-opacity-25 px-4 py-3 text-nowrap"
              >
                Become a Provider
              </button>
              <button
                type="button"
                onClick={onOpenContact}
                className="btn btn-outline-light px-4 py-3 rounded-3 text-nowrap"
              >
                Contact Support
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default TestimonialsAndCtaSection;
