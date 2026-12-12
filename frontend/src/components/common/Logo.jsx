/**
 * Owner: Member 2 (Design System)
 * Purpose: HANDY GRID brand mark with location-grid emblem matching handy-grid.
 */
import React from 'react';
import { Link } from 'react-router-dom';

export function BrandMark({ inverted = false, onClick }) {
  return (
    <Link
      to="/"
      onClick={onClick}
      className="d-inline-flex align-items-center gap-2 text-decoration-none text-nowrap flex-shrink-0"
    >
      <span className="hg-brand-badge shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M12 2C7.58 2 4 5.58 4 10C4 15.5 12 22 12 22C12 22 20 15.5 20 10C20 5.58 16.42 2 12 2Z"
            fill="#FFFFFF"
          />
          <path
            d="M10.2 7.5V12.5M13.8 7.5V12.5M8.5 9.2H15.5M8.5 11.2H15.5"
            stroke="#5569FF"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      </span>
      <span className="font-display fs-5 fw-bold tracking-tight">
        <span className={inverted ? 'text-white' : 'text-hg-navy'}>HANDY</span>
        <span className={inverted ? 'text-hg-blue-light' : 'text-hg-blue'}>GRID</span>
      </span>
    </Link>
  );
}

export default function Logo({ onDark = false, onClick }) {
  return <BrandMark inverted={onDark} onClick={onClick} />;
}
