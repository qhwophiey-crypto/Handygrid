/**
 * Owner: Member 3 (Customer UI) & Member 2 (Design System)
 * Purpose: Service + location search form used on the home and browse pages.
 * It does not search by itself; it calls `onSearch({ q, location })`.
 */
import React, { useEffect, useId, useState } from 'react';
import Icon from '../common/Icon.jsx';
import { categories } from '../../data/categories.js';
import { locationNames } from '../../data/locations.js';

export default function ServiceSearchForm({ initialQuery = '', initialLocation = '', onSearch, variant = 'hero' }) {
  const [query, setQuery] = useState(initialQuery);
  const [location, setLocation] = useState(initialLocation);
  const uid = useId();

  // Keep the inputs in sync when the URL changes (e.g. back/forward or clearing filters).
  useEffect(() => setQuery(initialQuery), [initialQuery]);
  useEffect(() => setLocation(initialLocation), [initialLocation]);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSearch({ q: query.trim(), location: location.trim() });
  };

  const isHero = variant === 'hero';

  return (
    <form
      role="search"
      aria-label="Search for services"
      className={`search-panel${isHero ? '' : ' search-panel-compact'}`}
      onSubmit={handleSubmit}
    >
      <div className="row g-2 align-items-end">
        <div className="col-12 col-md">
          <div className="px-md-2 pt-1">
            <label htmlFor={`${uid}-service`} className="form-label">
              What service do you need?
            </label>
            <div className="input-icon">
              <Icon name="search" />
              <input
                id={`${uid}-service`}
                type="text"
                className="form-control"
                placeholder="e.g. plumber, photographer, cleaning"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                list={`${uid}-service-options`}
                autoComplete="off"
              />
              <datalist id={`${uid}-service-options`}>
                {categories.map((category) => (
                  <option key={category.slug} value={category.name} />
                ))}
              </datalist>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-4">
          <div className="px-md-2 pt-1">
            <label htmlFor={`${uid}-location`} className="form-label">
              Location
            </label>
            <div className="input-icon">
              <Icon name="geo-alt" />
              <input
                id={`${uid}-location`}
                type="text"
                className="form-control"
                placeholder="e.g. Accra, Kumasi, Tamale"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                list={`${uid}-location-options`}
                autoComplete="off"
              />
              <datalist id={`${uid}-location-options`}>
                {locationNames.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>
        </div>
        <div className="col-12 col-md-auto">
          <button type="submit" className={`btn btn-primary w-100 ${isHero ? 'btn-lg' : ''}`}>
            <Icon name="search" />
            Search
          </button>
        </div>
      </div>
    </form>
  );
}
