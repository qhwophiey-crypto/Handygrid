/**
 * Owner: Member 3 (Customer UI) & Member 2 (Design System)
 * Purpose: Listing results grid with loading, error, empty and no-results states.
 *  - empty:      nothing is listed in this scope yet (e.g. a new category)
 *  - no-results: listings exist, but the current search/filters exclude them all
 */
import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../common/Icon.jsx';
import ListingCard from './ListingCard.jsx';

function SkeletonCard() {
  return (
    <div className="hg-card listing-card" aria-hidden="true">
      <div className="skeleton" style={{ aspectRatio: '16 / 9', borderRadius: 0 }} />
      <div className="listing-card-body">
        <div className="skeleton" style={{ height: 12, width: '40%' }} />
        <div className="skeleton" style={{ height: 18, width: '85%' }} />
        <div className="skeleton" style={{ height: 12, width: '60%' }} />
        <div className="skeleton" style={{ height: 36, width: '100%' }} />
        <div className="skeleton mt-2" style={{ height: 20, width: '50%' }} />
      </div>
    </div>
  );
}

export default function ListingResults({
  status,
  results,
  totalInScope,
  error,
  onRetry,
  onReset,
  hasActiveFilters,
  scopeLabel,
  columns = 'row-cols-1 row-cols-sm-2 row-cols-xl-3',
}) {
  if (status === 'loading') {
    return (
      <div aria-busy="true">
        <p className="visually-hidden" role="status">
          Loading sample listings…
        </p>
        <div className={`row ${columns} g-4`}>
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="col" key={index}>
              <SkeletonCard />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="state-panel" role="alert">
        <span className="icon-tile icon-tile-lg" style={{ background: 'var(--hg-danger-bg)', color: 'var(--hg-danger)' }}>
          <Icon name="wifi-off" />
        </span>
        <h2 className="h4">We couldn’t load services</h2>
        <p className="text-muted">{error?.message || 'Something went wrong while loading listings.'} Please try again.</p>
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          <Icon name="arrow-clockwise" />
          Try again
        </button>
      </div>
    );
  }

  if (totalInScope === 0) {
    return (
      <div className="state-panel">
        <span className="icon-tile icon-tile-lg">
          <Icon name="inbox" />
        </span>
        <h2 className="h4">No providers listed {scopeLabel ? `in ${scopeLabel}` : 'here'} yet</h2>
        <p className="text-muted">
          Providers appear on HandyGrid once their profile has been reviewed and approved. Check back soon, or explore
          other categories.
        </p>
        <div className="d-flex flex-wrap gap-2 justify-content-center">
          <Link to="/services" className="btn btn-primary">
            Browse all services
          </Link>
          <Link to="/for-providers" className="btn btn-outline-primary">
            Offer this service
          </Link>
        </div>
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div className="state-panel">
        <span className="icon-tile icon-tile-lg">
          <Icon name="search" />
        </span>
        <h2 className="h4">No services match your search</h2>
        <p className="text-muted">
          Try a different service name, a nearby location, or fewer filters. Sample listings currently cover Accra,
          Tema, Kumasi, Takoradi, Cape Coast, Tamale, Ho and Koforidua.
        </p>
        <div className="d-flex flex-wrap gap-2 justify-content-center">
          {hasActiveFilters && (
            <button type="button" className="btn btn-primary" onClick={onReset}>
              <Icon name="arrow-counterclockwise" />
              Clear search and filters
            </button>
          )}
          <Link to="/services" className="btn btn-outline-primary">
            View all services
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ul className={`row ${columns} g-4 list-plain`}>
      {results.map((listing) => (
        <li className="col" key={listing.id}>
          <ListingCard listing={listing} />
        </li>
      ))}
    </ul>
  );
}
