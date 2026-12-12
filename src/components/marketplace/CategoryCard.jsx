/**
 * Owner: Member 3 (Customer UI) & Member 2 (Design System)
 * Purpose: Category card with visual thumbnail that links to the category page.
 */
import React from 'react';
import { Link } from 'react-router-dom';
import Icon from '../common/Icon.jsx';

export default function CategoryCard({ category, showDescription = false, headingLevel = 3 }) {
  const Heading = `h${headingLevel}`;
  return (
    <div className="hg-card hg-card-interactive category-card">
      {category.image && (
        <div className="category-card-thumb">
          <img src={category.image} alt={category.imageAlt || category.name} loading="lazy" />
          <span className="icon-tile icon-tile-sm category-card-badge">
            <Icon name={category.icon} />
          </span>
        </div>
      )}
      {!category.image && (
        <span className="icon-tile">
          <Icon name={category.icon} />
        </span>
      )}
      <Heading>
        <Link to={`/services/${category.slug}`} className="stretched-link text-reset text-decoration-none">
          {category.name}
        </Link>
      </Heading>
      {showDescription ? (
        <p className="category-card-meta">{category.description}</p>
      ) : (
        <p className="category-card-meta">{category.examples.slice(0, 3).join(' · ')}</p>
      )}
      <span className="category-card-arrow" aria-hidden="true">
        Explore <Icon name="arrow-right" />
      </span>
    </div>
  );
}
