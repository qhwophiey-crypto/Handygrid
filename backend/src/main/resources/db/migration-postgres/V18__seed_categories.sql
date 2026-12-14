-- PostgreSQL-only seed (no MySQL counterpart): the 16 marketplace trades.
-- NOTE: frontend/src/data/categories.js currently lists 10 categories; the 16-trade
-- catalog matching the seeded-count contract lives in SERVICE_CATEGORIES in
-- frontend/src/data/marketplaceData.js, so those 16 rows are seeded here.
-- categories.slug is UNIQUE (V3), hence ON CONFLICT (slug) DO NOTHING.

INSERT INTO categories (name, slug, description, icon_url, is_active, display_order) VALUES
('Plumbing', 'plumbing', 'Pipe leak repairs, Polytank booster pumps, bathroom fixtures & drain clearing.', NULL, TRUE, 1),
('Electrical', 'electrical', 'House wiring, inverter & solar changeover, breaker panels & fault diagnostics.', NULL, TRUE, 2),
('Cleaning', 'cleaning', 'Deep residential cleaning, post-renovation turnarounds & office sanitization.', NULL, TRUE, 3),
('Beauty & Grooming', 'beauty-grooming', 'Home braiding, precision barbering, bridal makeup & natural hair care.', NULL, TRUE, 4),
('Tutoring', 'tutoring', 'BECE & WASSCE coaching, STEM tutoring, reading support & French lessons.', NULL, TRUE, 5),
('Automotive', 'automotive', 'On-site computer diagnostics, routine oil servicing, brake & AC repairs.', NULL, TRUE, 6),
('Catering', 'catering', 'Private family dinners, corporate lunch trays & traditional Ghanaian event menus.', NULL, TRUE, 7),
('Home Repairs', 'home-repairs', 'Custom carpentry, split AC servicing, interior painting & door lock installation.', NULL, TRUE, 8),
('Solar & Inverters', 'solar-inverters', 'Hybrid solar sizing, lithium battery banks & voltage stabilizer installation.', NULL, TRUE, 9),
('CCTV & Security', 'cctv-security', 'HD perimeter cameras, electric fencing checks & smart gate intercoms.', NULL, TRUE, 10),
('Masonry & Tiling', 'masonry-tiling', 'Porcelain floor tiling, waterproof grouting, paving blocks & plaster repairs.', NULL, TRUE, 11),
('Pest Control', 'pest-control', 'Safe residential fumigation, termite barriers & mosquito control treatments.', NULL, TRUE, 12),
('Tailoring & Alterations', 'tailoring-alterations', 'Bespoke kaftan & Kente fittings, uniform adjustments & home measurements.', NULL, TRUE, 13),
('Appliance Repair', 'appliance-repair', 'Washing machine, fridge compressor, microwave & water dispenser servicing.', NULL, TRUE, 14),
('Moving & Haulage', 'moving-haulage', 'Careful apartment relocations, furniture wrapping & van transport across Sekondi-Takoradi.', NULL, TRUE, 15),
('Landscaping', 'landscaping', 'Compound lawn maintenance, hedge trimming, garden drainage & tree pruning.', NULL, TRUE, 16)
ON CONFLICT (slug) DO NOTHING;
