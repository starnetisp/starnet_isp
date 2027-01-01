-- StarNet Business OS — Seed SQL
-- Run this in Supabase SQL Editor

-- Clear existing data
TRUNCATE TABLE activity_logs, payments, invoices, customers, packages, users RESTART IDENTITY CASCADE;

-- ── USERS ──────────────────────────────────────────────────────────────────
INSERT INTO users (username, hashed_password, name, role, is_active, created_at) VALUES
('admin',     '$2b$12$bDWZFH5Z5I/5Oh9805.YhuQDaoGeQa3k0ywhYV9C5DK.aXXkXD9qm', 'Mumain Ahmed Sumon', 'admin',     true, NOW()),
('manager',   '$2b$12$bDWZFH5Z5I/5Oh9805.YhuQDaoGeQa3k0ywhYV9C5DK.aXXkXD9qm', 'Rahim Manager',      'manager',   true, NOW()),
('staff',     '$2b$12$bDWZFH5Z5I/5Oh9805.YhuQDaoGeQa3k0ywhYV9C5DK.aXXkXD9qm', 'Karim Staff',        'staff',     true, NOW()),
('collector', '$2b$12$bDWZFH5Z5I/5Oh9805.YhuQDaoGeQa3k0ywhYV9C5DK.aXXkXD9qm', 'Jalal Collector',    'collector', true, NOW());

-- ── PACKAGES ───────────────────────────────────────────────────────────────
INSERT INTO packages (name, speed, monthly_fee, description, is_active, created_at) VALUES
('Starter 5Mbps',     '5 Mbps',   300.0,  'Basic internet for light home use',          true, NOW()),
('Home 10Mbps',       '10 Mbps',  500.0,  'Standard home broadband',                    true, NOW()),
('Pro 20Mbps',        '20 Mbps',  800.0,  'High-speed for households & gaming',         true, NOW()),
('Business 50Mbps',   '50 Mbps',  1500.0, 'Reliable business-grade internet',           true, NOW()),
('Enterprise 100Mbps','100 Mbps', 2500.0, 'Ultra-fast dedicated enterprise line',       true, NOW());

-- ── CUSTOMERS (20) ─────────────────────────────────────────────────────────
INSERT INTO customers (customer_id, name, phone, email, address, area, package_id, connection_type, monthly_fee, status, joined_date, created_at) VALUES
('SN-001', 'Mohsin Ali',        '01711-111001', 'mohsin.ali@email.com',   'House 12, Road 5, Mirpur-1',              'Mirpur',      3, 'Fiber',    800.0,  'active',    NOW() - INTERVAL '200 days', NOW()),
('SN-002', 'Hasib Rahman',      '01711-111002', 'hasib.rahman@email.com', 'House 7, Block B, Uttara Sector 7',       'Uttara',      4, 'Cable',    1500.0, 'active',    NOW() - INTERVAL '350 days', NOW()),
('SN-003', 'Rahim Uddin',       '01712-222001', NULL,                     'Vill: Char Itna, PS Raipura, Narshingdi','Narshingdi',  1, 'Wireless', 300.0,  'active',    NOW() - INTERVAL '100 days', NOW()),
('SN-004', 'Karim Ahmed',       '01712-222002', 'karim@gmail.com',        'Flat 3B, House 22, Dhanmondi 15',         'Dhanmondi',   3, 'Fiber',    800.0,  'active',    NOW() - INTERVAL '250 days', NOW()),
('SN-005', 'Nasrin Begum',      '01813-333001', NULL,                     'House 45, Mohakhali C/A',                 'Mohakhali',   2, 'Cable',    500.0,  'active',    NOW() - INTERVAL '180 days', NOW()),
('SN-006', 'Abdullah Al-Mamun', '01813-333002', 'mamun@email.com',        'Road 3, House 9, Banani',                 'Banani',      4, 'Wireless', 1500.0, 'active',    NOW() - INTERVAL '400 days', NOW()),
('SN-007', 'Fatema Khatun',     '01914-444001', NULL,                     'House 8, Gulshan Avenue, Gulshan 1',      'Gulshan',     2, 'Fiber',    500.0,  'active',    NOW() - INTERVAL '150 days', NOW()),
('SN-008', 'Mizanur Rahman',    '01914-444002', 'mizan@email.com',        'Flat 7A, Shantinagar Main Road',          'Shantinagar', 3, 'Cable',    800.0,  'active',    NOW() - INTERVAL '220 days', NOW()),
('SN-009', 'Shahinur Islam',    '01511-555001', NULL,                     'Vill: Rajoir, Upazila: Rajoir, Madaripur','Madaripur',   1, 'Wireless', 300.0,  'active',    NOW() - INTERVAL '90 days',  NOW()),
('SN-010', 'Razia Sultana',     '01511-555002', 'razia@email.com',        'House 2, Azimpur Road, Lalbagh',          'Azimpur',     2, 'Fiber',    500.0,  'active',    NOW() - INTERVAL '310 days', NOW()),
('SN-011', 'Habibur Rahman',    '01611-666001', NULL,                     'Shop 5, Narayanganj City Bazar',          'Narayanganj', 4, 'Cable',    1500.0, 'active',    NOW() - INTERVAL '270 days', NOW()),
('SN-012', 'Jalal Uddin',       '01611-666002', 'jalal@email.com',        'House 20, Tejgaon Industrial Area',       'Tejgaon',     3, 'Wireless', 800.0,  'active',    NOW() - INTERVAL '130 days', NOW()),
('SN-013', 'Morsheda Begum',    '01711-777001', NULL,                     'Flat 2C, Block D, Mohammadpur',           'Mohammadpur', 2, 'Fiber',    500.0,  'active',    NOW() - INTERVAL '190 days', NOW()),
('SN-014', 'Tariqul Islam',     '01711-777002', 'tariq@email.com',        'House 15, Middle Rampura',                'Rampura',     3, 'Cable',    800.0,  'active',    NOW() - INTERVAL '230 days', NOW()),
('SN-015', 'Salma Begum',       '01812-888001', NULL,                     'Vill: Satkhira Sadar, Satkhira',          'Satkhira',    1, 'Wireless', 300.0,  'inactive',  NOW() - INTERVAL '500 days', NOW()),
('SN-016', 'Moniruzzaman',      '01812-888002', 'monir@email.com',        'House 9, Khilgaon Chowdhurypara',         'Khilgaon',    2, 'Fiber',    500.0,  'active',    NOW() - INTERVAL '160 days', NOW()),
('SN-017', 'Rubel Hossain',     '01913-999001', 'rubel@email.com',        'Flat 4A, Bashabo Main Road',              'Bashabo',     3, 'Cable',    800.0,  'active',    NOW() - INTERVAL '280 days', NOW()),
('SN-018', 'Shamsun Nahar',     '01913-999002', NULL,                     'House 30, Jatrabari, Dhaka',              'Jatrabari',   2, 'Wireless', 500.0,  'active',    NOW() - INTERVAL '75 days',  NOW()),
('SN-019', 'Rafiqul Islam',     '01510-000001', 'rafiq@email.com',        'Road 12, Wari, Old Dhaka',                'Wari',        5, 'Fiber',    2500.0, 'active',    NOW() - INTERVAL '600 days', NOW()),
('SN-020', 'Jasmine Akter',     '01510-000002', 'jasmine@email.com',      'House 5, Lalmatia Block C',               'Lalmatia',    4, 'Cable',    1500.0, 'suspended', NOW() - INTERVAL '120 days', NOW());

-- ── INVOICES (current month for active customers) ───────────────────────────
INSERT INTO invoices (invoice_number, customer_id, amount, discount, final_amount, issue_date, due_date, month_year, status, created_at)
SELECT
  'INV-' || TO_CHAR(NOW(), 'YYYY') || '-' || LPAD(ROW_NUMBER() OVER ()::TEXT, 4, '0'),
  id,
  monthly_fee,
  0,
  monthly_fee,
  DATE_TRUNC('month', NOW())::DATE,
  (DATE_TRUNC('month', NOW()) + INTERVAL '9 days')::DATE,
  TO_CHAR(NOW(), 'YYYY-MM'),
  'unpaid',
  NOW()
FROM customers
WHERE status = 'active';

-- ── ACTIVITY LOG ───────────────────────────────────────────────────────────
INSERT INTO activity_logs (action, description, created_at) VALUES
('SYSTEM', 'Database seeded via SQL', NOW());
