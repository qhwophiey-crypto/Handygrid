-- PostgreSQL-only seed (no MySQL counterpart): 16 regions and 32 cities.
-- Dataset copied from DataInitializer.seedGeography
-- (backend/src/main/java/com/handygrid/config/DataInitializer.java); city codes
-- use the same slugify() rule as that seeder.
-- regions.code and regions.name are UNIQUE (V15) and cities has
-- UNIQUE(region_id, name) (V2), so ON CONFLICT guards make this seed idempotent.
-- created_at/updated_at are NOT NULL (V15 / BaseEntity), hence explicit now().

INSERT INTO regions (country_code, code, name, active, created_at, updated_at) VALUES
('GH', 'GA', 'Greater Accra', TRUE, now(), now()),
('GH', 'AS', 'Ashanti', TRUE, now(), now()),
('GH', 'WR', 'Western', TRUE, now(), now()),
('GH', 'WN', 'Western North', TRUE, now(), now()),
('GH', 'CT', 'Central', TRUE, now(), now()),
('GH', 'ET', 'Eastern', TRUE, now(), now()),
('GH', 'VT', 'Volta', TRUE, now(), now()),
('GH', 'OT', 'Oti', TRUE, now(), now()),
('GH', 'BO', 'Bono', TRUE, now(), now()),
('GH', 'BE', 'Bono East', TRUE, now(), now()),
('GH', 'AF', 'Ahafo', TRUE, now(), now()),
('GH', 'NO', 'Northern', TRUE, now(), now()),
('GH', 'NE', 'North East', TRUE, now(), now()),
('GH', 'SV', 'Savannah', TRUE, now(), now()),
('GH', 'UE', 'Upper East', TRUE, now(), now()),
('GH', 'UW', 'Upper West', TRUE, now(), now())
ON CONFLICT (code) DO NOTHING;

INSERT INTO cities (region_id, name, code, active, created_at, updated_at)
SELECT r.id, v.city_name, v.city_code, TRUE, now(), now()
FROM (VALUES
    ('GA', 'Accra', 'accra'),
    ('GA', 'Tema', 'tema'),
    ('AS', 'Kumasi', 'kumasi'),
    ('AS', 'Obuasi', 'obuasi'),
    ('WR', 'Takoradi', 'takoradi'),
    ('WR', 'Sekondi', 'sekondi'),
    ('WN', 'Sefwi Wiawso', 'sefwi-wiawso'),
    ('WN', 'Bibiani', 'bibiani'),
    ('CT', 'Cape Coast', 'cape-coast'),
    ('CT', 'Winneba', 'winneba'),
    ('ET', 'Koforidua', 'koforidua'),
    ('ET', 'Nkawkaw', 'nkawkaw'),
    ('VT', 'Ho', 'ho'),
    ('VT', 'Hohoe', 'hohoe'),
    ('OT', 'Dambai', 'dambai'),
    ('OT', 'Kete Krachi', 'kete-krachi'),
    ('BO', 'Sunyani', 'sunyani'),
    ('BO', 'Berekum', 'berekum'),
    ('BE', 'Techiman', 'techiman'),
    ('BE', 'Kintampo', 'kintampo'),
    ('AF', 'Goaso', 'goaso'),
    ('AF', 'Bechem', 'bechem'),
    ('NO', 'Tamale', 'tamale'),
    ('NO', 'Yendi', 'yendi'),
    ('NE', 'Nalerigu', 'nalerigu'),
    ('NE', 'Walewale', 'walewale'),
    ('SV', 'Damongo', 'damongo'),
    ('SV', 'Salaga', 'salaga'),
    ('UE', 'Bolgatanga', 'bolgatanga'),
    ('UE', 'Navrongo', 'navrongo'),
    ('UW', 'Wa', 'wa'),
    ('UW', 'Jirapa', 'jirapa')
) AS v(region_code, city_name, city_code)
JOIN regions r ON r.code = v.region_code
ON CONFLICT (region_id, name) DO NOTHING;
