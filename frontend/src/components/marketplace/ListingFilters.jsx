/**
 * Owner: Member 3 (Customer UI) & Member 7 (Search)
 * Purpose: Filter controls for listings. `layout="sidebar"` (browse page) or `layout="inline"` (category page).
 * Controlled entirely by the parent through `filters` and `onChange(key, value)`.
 */
import React from 'react';
import Icon from '../common/Icon.jsx';
import { categories } from '../../data/categories.js';
import { locationNames } from '../../data/locations.js';
import { bookingTypeOptions, pricingTypeOptions, providerTypeOptions } from '../../utils/listingQuery.js';

function locationOptions(current) {
  const names = current && !locationNames.some((n) => n.toLowerCase() === current.toLowerCase())
    ? [current, ...locationNames]
    : locationNames;
  return [{ value: '', label: 'Anywhere in Ghana' }, ...names.map((name) => ({ value: name, label: name }))];
}

function Select({ id, label, value, options, onChange }) {
  return (
    <div className="filter-group">
      <label htmlFor={id} className="filter-title d-block">
        {label}
      </label>
      <select id={id} className="form-select" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function ListingFilters({ filters, onChange, onReset, showCategory = true, layout = 'sidebar', idPrefix = 'filter' }) {
  const activeCount = ['location', 'type', 'pricing', 'booking', ...(showCategory ? ['category'] : [])].filter(
    (key) => filters[key]
  ).length;

  const selects = [
    { key: 'location', label: 'Location', options: locationOptions(filters.location) },
    { key: 'type', label: 'Provider type', options: providerTypeOptions },
    { key: 'pricing', label: 'Pricing style', options: pricingTypeOptions },
    { key: 'booking', label: 'Booking type', options: bookingTypeOptions },
  ];

  if (layout === 'inline') {
    return (
      <div className="filter-panel">
        <div className="row g-3 align-items-end">
          {selects.map((item) => (
            <div className="col-12 col-sm-6 col-lg" key={item.key}>
              <Select
                id={`${idPrefix}-${item.key}`}
                label={item.label}
                value={filters[item.key]}
                options={item.options}
                onChange={(value) => onChange(item.key, value)}
              />
            </div>
          ))}
          <div className="col-12 col-lg-auto">
            <button type="button" className="btn btn-outline-primary w-100" onClick={onReset} disabled={!activeCount}>
              <Icon name="arrow-counterclockwise" />
              Reset filters
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="filter-panel">
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h2 className="h6 mb-0 fw-bold">
          Filters{' '}
          {activeCount > 0 && (
            <span className="hg-badge hg-badge-info ms-1">
              {activeCount} <span className="visually-hidden">active</span>
            </span>
          )}
        </h2>
        <button type="button" className="btn btn-link btn-sm" onClick={onReset} disabled={!activeCount}>
          Clear all
        </button>
      </div>

      {showCategory && (
        <fieldset className="filter-group">
          <legend className="filter-title">Category</legend>
          <div className="form-check">
            <input
              className="form-check-input"
              type="radio"
              name={`${idPrefix}-category`}
              id={`${idPrefix}-category-all`}
              checked={!filters.category}
              onChange={() => onChange('category', '')}
            />
            <label className="form-check-label" htmlFor={`${idPrefix}-category-all`}>
              All categories
            </label>
          </div>
          {categories.map((category) => (
            <div className="form-check" key={category.slug}>
              <input
                className="form-check-input"
                type="radio"
                name={`${idPrefix}-category`}
                id={`${idPrefix}-category-${category.slug}`}
                checked={filters.category === category.slug}
                onChange={() => onChange('category', category.slug)}
              />
              <label className="form-check-label" htmlFor={`${idPrefix}-category-${category.slug}`}>
                {category.name}
              </label>
            </div>
          ))}
        </fieldset>
      )}

      {selects.map((item) => (
        <Select
          key={item.key}
          id={`${idPrefix}-${item.key}`}
          label={item.label}
          value={filters[item.key]}
          options={item.options}
          onChange={(value) => onChange(item.key, value)}
        />
      ))}
    </div>
  );
}
