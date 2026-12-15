/**
 * Owner: Member 2 (Design System) & Member 3 (Customer UI)
 * Purpose: Contact page (/contact) matching the preferred handy-grid layout and style.
 */
import React, { useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { CheckCircle2, Clock, Mail, MapPin, Phone } from '../../components/common/LucideIcons.jsx';
import { DEFAULT_LOCALITY, GHANA_LOCALITIES } from '../../data/marketplaceData.js';
import { submitContactInquiry } from '../../services/demoCatalogService.js';
import { useMarketplace } from '../../context/AuthContext.jsx';

export default function ContactPage() {
  usePageMeta({
    title: 'Get in Touch With HANDY GRID Takoradi',
    description:
      'Need assistance with a booking, provider verification, or partnership across Sekondi-Takoradi? Contact our local support desk.',
  });

  const { currentUser } = useMarketplace();
  const [name, setName] = useState(currentUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState('Beach Road, Takoradi');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ticketRef, setTicketRef] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const ref = await submitContactInquiry(currentUser, {
        name,
        phone,
        locality,
        subject,
        message,
      });
      setTicketRef(ref);
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="hero-blue-canvas py-5 text-white">
        <div className="container-xl px-3 px-lg-4 py-lg-3">
          <p className="small fw-semibold text-hg-blue-light mb-2">
            Takoradi Support Desk
          </p>
          <h1 className="font-display h1 fw-bold text-white hg-max-w-lg mb-3">
            Get in Touch With HANDY GRID Takoradi
          </h1>
          <p className="text-hg-ice hg-max-w-md mb-0">
            Need assistance with a booking, provider verification, or partnership across Sekondi-Takoradi? Our local team responds promptly.
          </p>
        </div>
      </section>

      <section className="section-blue-tint py-5">
        <div className="container-xl px-3 px-lg-4 py-lg-3">
          <div className="row g-4 align-items-start">
            <div className="col-lg-5">
              <div className="bg-white border border-hg-blue rounded-4 p-4 shadow-sm">
                <h2 className="font-display h5 fw-bold text-hg-navy mb-4">
                  Takoradi Office Details
                </h2>

                <div className="d-flex flex-column gap-4 small text-body">
                  <div className="d-flex align-items-start gap-3">
                    <div className="hg-icon-box flex-shrink-0">
                      <MapPin size={18} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="fw-semibold text-hg-navy mb-1">Office Location</p>
                      <p className="mb-0 text-secondary">
                        Harbour View Business District, Beach Road, Takoradi, Western Region, Ghana
                      </p>
                    </div>
                  </div>

                  <div className="d-flex align-items-start gap-3">
                    <div className="hg-icon-box flex-shrink-0">
                      <Phone size={18} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="fw-semibold text-hg-navy mb-1">Phone & WhatsApp Desk</p>
                      <p className="mb-0 text-secondary tabular-nums">+233 31 202 8810</p>
                    </div>
                  </div>

                  <div className="d-flex align-items-start gap-3">
                    <div className="hg-icon-box flex-shrink-0">
                      <Mail size={18} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="fw-semibold text-hg-navy mb-1">Email Support</p>
                      <p className="mb-0 text-secondary">hello@handygrid.gh</p>
                    </div>
                  </div>

                  <div className="d-flex align-items-start gap-3">
                    <div className="hg-icon-box flex-shrink-0">
                      <Clock size={18} aria-hidden="true" />
                    </div>
                    <div>
                      <p className="fw-semibold text-hg-navy mb-1">Operating Hours</p>
                      <p className="mb-0 text-secondary">Monday to Sunday, 7:30 AM to 8:00 PM GMT</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="col-lg-7">
              <div className="bg-white border border-hg-blue rounded-4 p-4 p-sm-5 shadow-sm">
                {ticketRef ? (
                  <div className="text-center py-4">
                    <div className="hg-icon-box mx-auto mb-3 hg-icon-lg">
                      <CheckCircle2 size={28} aria-hidden="true" />
                    </div>
                    <h2 className="font-display h4 fw-bold text-hg-navy mb-2">
                      Message Sent Successfully
                    </h2>
                    <p className="small text-secondary mx-auto hg-max-w-sm mb-4">
                      Our Takoradi support desk logged your inquiry under ticket{' '}
                      <span className="fw-semibold text-hg-navy tabular-nums">{ticketRef}</span>. We will reach out shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setTicketRef(null)}
                      className="btn hg-btn-primary px-4 py-2"
                    >
                      Send Another Message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit}>
                    <h2 className="font-display h5 fw-bold text-hg-navy mb-4">
                      Send a Support Message
                    </h2>

                    <div className="row g-3 mb-3">
                      <div className="col-sm-6">
                        <label htmlFor="page-cnt-name" className="form-label small fw-medium">
                          Full Name
                        </label>
                        <input
                          id="page-cnt-name"
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your full name"
                          className="form-control"
                        />
                      </div>
                      <div className="col-sm-6">
                        <label htmlFor="page-cnt-phone" className="form-label small fw-medium">
                          Phone Number
                        </label>
                        <input
                          id="page-cnt-phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="024 555 0192"
                          className="form-control"
                        />
                      </div>
                    </div>

                    <div className="row g-3 mb-3">
                      <div className="col-sm-6">
                        <label htmlFor="page-cnt-loc" className="form-label small fw-medium">
                          Takoradi Locality
                        </label>
                        <select
                          id="page-cnt-loc"
                          value={locality}
                          onChange={(e) => setLocality(e.target.value)}
                          className="form-select"
                        >
                          {GHANA_LOCALITIES.filter((l) => l !== DEFAULT_LOCALITY).map((loc) => (
                            <option key={loc} value={loc}>
                              {loc}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="col-sm-6">
                        <label htmlFor="page-cnt-subj" className="form-label small fw-medium">
                          Subject
                        </label>
                        <input
                          id="page-cnt-subj"
                          type="text"
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="Booking assistance or provider onboarding"
                          className="form-control"
                        />
                      </div>
                    </div>

                    <div className="mb-3">
                      <label htmlFor="page-cnt-msg" className="form-label small fw-medium">
                        Message
                      </label>
                      <textarea
                        id="page-cnt-msg"
                        rows={4}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tell us how our Takoradi team can help..."
                        className="form-control"
                      />
                    </div>

                    {error && (
                      <div className="alert alert-danger py-2 small" role="alert">
                        {error}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn hg-btn-primary px-4 py-2"
                    >
                      {submitting ? 'Sending Message...' : 'Send Message'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
