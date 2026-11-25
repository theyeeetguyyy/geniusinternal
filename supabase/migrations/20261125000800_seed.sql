-- =====================================================================
-- Genius OS · 0800 · Starting data
-- Safe to re-run (on conflict do nothing). Everything here is editable
-- from the app afterwards (Settings, Team > Roles, Inventory).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------
insert into public.permissions (key, module, label, description, sort) values
  ('dashboard.company',        'Dashboard', 'Company dashboard',          'See company-wide numbers, revenue and every employee''s activity.', 10),
  ('leads.create',             'Leads',     'Add leads',                  'Create new leads.', 20),
  ('leads.view_all',           'Leads',     'See all leads',              'Without this, people only see leads assigned to or created by them.', 21),
  ('leads.edit_all',           'Leads',     'Edit any lead',              'Edit leads owned by other people.', 22),
  ('leads.assign',             'Leads',     'Assign leads',               'Give leads to other people and move them between people.', 23),
  ('leads.delete',             'Leads',     'Delete leads',               'Permanently delete leads and their history.', 24),
  ('leads.import',             'Leads',     'Import leads',               'Upload leads from a CSV or Excel file.', 25),
  ('leads.export',             'Leads',     'Export leads',               'Download lead lists.', 26),
  ('tasks.view_all',           'Follow-ups','See everyone''s follow-ups', 'See and edit follow-ups of other people.', 30),
  ('tasks.assign',             'Follow-ups','Assign follow-ups',          'Create follow-ups for other people.', 31),
  ('reports.view_team',        'Reports',   'Team reports',               'See team performance and daily reports, and review them.', 40),
  ('attendance.view_team',     'Reports',   'Team attendance',            'See check-in and check-out of the team.', 41),
  ('quotes.create',            'Quotes',    'Make quotes',                'Create and edit their own quotes.', 50),
  ('quotes.view_all',          'Quotes',    'See all quotes',             'See quotes made by other people.', 51),
  ('quotes.edit_all',          'Quotes',    'Edit any quote',             'Edit quotes made by other people.', 52),
  ('quotes.delete',            'Quotes',    'Delete quotes',              'Delete any quote. People can always delete their own drafts.', 53),
  ('quotes.templates',         'Quotes',    'Manage quote templates',     'Edit templates and the default wording, terms and layout of quotes.', 54),
  ('inventory.view',           'Inventory', 'See stock',                  'See stock levels, movements, suppliers and purchase orders.', 60),
  ('inventory.manage_products','Inventory', 'Manage products',            'Add and edit products, selling prices and store locations.', 61),
  ('inventory.view_costs',     'Inventory', 'See cost prices',            'See purchase and cost prices, and margins.', 62),
  ('inventory.adjust',         'Inventory', 'Move stock',                 'Record stock in, issue to projects, returns and adjustments.', 63),
  ('inventory.purchase',       'Inventory', 'Purchasing',                 'Manage suppliers and purchase orders, receive goods.', 64),
  ('projects.view',            'Projects',  'See projects',               'See all installation projects.', 70),
  ('projects.create',          'Projects',  'Start projects',             'Turn an accepted quote into a project.', 71),
  ('projects.manage',          'Projects',  'Manage projects',            'Edit any project, move stages, assign work.', 72),
  ('payments.record',          'Accounts',  'Record payments',            'Record money received from a customer (accounts verifies it).', 80),
  ('accounts.view',            'Accounts',  'See accounts',               'See all payments, expenses and money reports.', 81),
  ('accounts.manage',          'Accounts',  'Manage accounts',            'Verify payments, approve expenses, edit money records.', 82),
  ('team.manage',              'Team',      'Manage employees',           'Add employees, reset passwords, set targets, deactivate accounts.', 90),
  ('roles.manage',             'Team',      'Manage roles',               'Create roles and choose what each role can do.', 91),
  ('settings.manage',          'Admin',     'Company settings',           'Edit company details, pipeline stages, lists and numbering.', 95),
  ('audit.view',               'Admin',     'Audit log',                  'See who changed what, field by field.', 96),
  ('ai.use',                   'AI',        'AI assistant',               'Use the AI assistant for summaries, drafts and questions.', 99)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------
insert into public.roles (name, description, color, is_owner, is_default, sort) values
  ('Owner',           'Full access to everything. Cannot be edited.',                  'amber',  true,  false, 1),
  ('Manager',         'Runs the team: all leads, reports, quotes, stock and projects.', 'violet', false, false, 2),
  ('Sales Executive', 'Calls leads, books visits, makes quotes. Sees own leads only.',  'blue',   false, true,  3),
  ('Operations',      'Projects, installation, stock and purchasing.',                 'green',  false, false, 4),
  ('Accounts',        'Payments, expenses, costs and purchasing.',                     'teal',   false, false, 5)
on conflict (name) do nothing;

insert into public.role_permissions (role_id, permission)
select r.id, p.key
  from public.roles r
  join public.permissions p on p.key = any (case r.name
    when 'Manager' then array[
      'dashboard.company', 'leads.create', 'leads.view_all', 'leads.edit_all', 'leads.assign', 'leads.delete', 'leads.import', 'leads.export',
      'tasks.view_all', 'tasks.assign', 'reports.view_team', 'attendance.view_team',
      'quotes.create', 'quotes.view_all', 'quotes.edit_all', 'quotes.delete', 'quotes.templates',
      'inventory.view', 'inventory.manage_products', 'inventory.view_costs', 'inventory.adjust', 'inventory.purchase',
      'projects.view', 'projects.create', 'projects.manage', 'payments.record', 'accounts.view',
      'team.manage', 'audit.view', 'ai.use']
    when 'Sales Executive' then array[
      'leads.create', 'quotes.create', 'inventory.view', 'projects.view', 'projects.create', 'payments.record', 'ai.use']
    when 'Operations' then array[
      'leads.view_all', 'tasks.assign', 'quotes.view_all', 'inventory.view', 'inventory.manage_products', 'inventory.adjust',
      'inventory.purchase', 'projects.view', 'projects.create', 'projects.manage', 'payments.record', 'ai.use']
    when 'Accounts' then array[
      'quotes.view_all', 'inventory.view', 'inventory.view_costs', 'inventory.purchase', 'projects.view',
      'payments.record', 'accounts.view', 'accounts.manage', 'ai.use']
    else array[]::text[] end)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- Numbering. Quotes continue the existing series (last sent: GSS/26/1015).
-- ---------------------------------------------------------------------
insert into public.doc_sequences (key, prefix, next_value, pad) values
  ('quote',          'GSS/{yy}/',  1016, 4),
  ('project',        'GSP/{yy}/',  1,    3),
  ('employee',       'GS-',        1,    3),
  ('purchase_order', 'PO/{fy}/',   1,    3)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- CRM lists
-- ---------------------------------------------------------------------
insert into public.pipeline_stages (key, name, kind, color, probability, sort) values
  ('new',         'New',            'open', 'slate',  5,   10),
  ('contacted',   'Contacted',      'open', 'sky',    10,  20),
  ('interested',  'Interested',     'open', 'amber',  25,  30),
  ('site_visit',  'Site visit',     'open', 'violet', 40,  40),
  ('quotation',   'Quotation sent', 'open', 'blue',   55,  50),
  ('negotiation', 'Negotiation',    'open', 'orange', 75,  60),
  ('won',         'Won',            'won',  'green',  100, 70),
  ('lost',        'Lost',           'lost', 'red',    0,   80)
on conflict (key) do nothing;

insert into public.lead_sources (name, sort) values
  ('Website', 10), ('Inbound call', 20), ('WhatsApp', 30), ('Walk-in', 40), ('Referral', 50),
  ('Existing customer', 60), ('Facebook / Instagram', 70), ('Google Business', 80), ('IndiaMART', 90),
  ('JustDial', 100), ('PM Surya Ghar portal', 110), ('Hoarding / print', 120), ('Exhibition / event', 130), ('Other', 999)
on conflict (name) do nothing;

insert into public.call_outcomes (key, label, connected, positive, color, sort) values
  ('interested',        'Interested',                 true,  true,  'green',  10),
  ('visit_booked',      'Site visit booked',          true,  true,  'violet', 20),
  ('quote_requested',   'Wants a quotation',          true,  true,  'blue',   30),
  ('callback',          'Asked to call back',         true,  false, 'amber',  40),
  ('not_interested',    'Not interested',             true,  false, 'red',    50),
  ('already_installed', 'Already has solar',          true,  false, 'slate',  60),
  ('no_answer',         'No answer',                  false, false, 'slate',  70),
  ('busy',              'Busy / call cut',            false, false, 'slate',  80),
  ('switched_off',      'Switched off / unreachable', false, false, 'slate',  90),
  ('wrong_number',      'Wrong number',               false, false, 'red',    100)
on conflict (key) do nothing;

insert into public.lost_reasons (label, sort) values
  ('Price too high', 10), ('Chose another company', 20), ('Roof not suitable', 30), ('Not the decision maker', 40),
  ('Postponed / not now', 50), ('Rented property', 60), ('Subsidy or loan issue', 70),
  ('No response after many tries', 80), ('Other', 999)
on conflict (label) do nothing;

insert into public.project_stages (key, name, color, sort, is_final) values
  ('booking',        'Booking & survey',          'slate',  10, false),
  ('documentation',  'Documents & registration',  'sky',    20, false),
  ('discom',         'DISCOM approval',           'amber',  30, false),
  ('material',       'Material dispatch',         'orange', 40, false),
  ('installation',   'Installation',              'violet', 50, false),
  ('inspection',     'Inspection & net meter',    'blue',   60, false),
  ('commissioning',  'Commissioning',             'teal',   70, false),
  ('subsidy',        'Subsidy claim',             'green',  80, false),
  ('completed',      'Completed',                 'green',  90, true)
on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- Inventory starting catalogue (from the current bill of materials).
-- Selling prices are left empty on purpose: fill them in Inventory.
-- ---------------------------------------------------------------------
insert into public.product_categories (name, kind, sort) values
  ('Solar panels',              'panel',      10),
  ('Inverters',                 'inverter',   20),
  ('Mounting structure',        'structure',  30),
  ('Cables',                    'cable',      40),
  ('Protection & distribution', 'protection', 50),
  ('Earthing & lightning',      'earthing',   60),
  ('Meters & monitoring',       'meter',      70),
  ('Batteries',                 'battery',    80),
  ('Accessories',               'accessory',  90),
  ('Services',                  'service',    100)
on conflict (name) do nothing;

insert into public.warehouses (name, code, address, is_default) values
  ('Main store', 'MAIN', 'G-1, Swarna Palace, Plot No. 1108, Scheme No. 114, Part 1, Vijay Nagar, Indore 452010', true)
on conflict (name) do nothing;

insert into public.products (sku, name, brand, model, category_id, unit, hsn_code, gst_rate, specs, track_serials, description)
select v.sku, v.name, v.brand, v.model, c.id, v.unit, v.hsn, v.gst, v.specs::jsonb, v.serials, v.description
  from (values
    ('ADN-TOPCON-600', 'Adani Solar 600 Wp TOPCon bifacial (DCR)', 'Adani Solar', '600 Wp+ N-type TOPCon bifacial (DCR)',
     'Solar panels', 'nos', '85414300', 5,
     '{"watt":600,"technology":"N-type TOPCon, bifacial, dual glass","cells":"144 half-cut N-type cells","efficiency":22.2,"lengthMm":2382,"widthMm":1134,"thicknessMm":30,"weightKg":33.4,"tempCoeff":-0.29,"bifaciality":80,"degradationFirst":1,"degradationAnnual":0.4,"warrantyProduct":12,"warrantyPerformance":30,"certifications":"IEC 61215 · IEC 61730 · BIS · ALMM listed · DCR","dcr":true}',
     true, 'Made in India DCR module, eligible for PM Surya Ghar subsidy.'),
    ('HVL-ENVIRO-15K', 'Havells Enviro 15 kW three-phase on-grid inverter', 'Havells', 'Enviro 15 kW three-phase on-grid',
     'Inverters', 'nos', '85044090', 5,
     '{"kw":15,"phase":"Three phase","mppt":2,"maxEfficiency":98.4,"maxDcVoltage":1100,"protection":"IP65 enclosure, anti-islanding, DC and AC surge protection","monitoring":"Wi-Fi data logger with mobile app","warranty":10}',
     true, null),
    ('STR-HDG-ELEV', 'Elevated HDG mounting structure (per kWp)', 'JSW', 'Hot-dip galvanised, ISI marked',
     'Mounting structure', 'kwp', '73089090', 5,
     '{"type":"Elevated hot-dip galvanised steel structure","columns":"140 × 40 mm GI C-channel","rafters":"80 × 40 mm GI C-channel","purlins":"41 × 41 × 2 mm GI strut channel","steel":"JSW, ISI marked","coating":"Hot-dip galvanised","clearHeightFt":8,"warranty":10,"designLife":25}',
     false, 'RCC pedestals with anchor bolts, no drilling into roof waterproofing.'),
    ('CBL-DC-4SQ', 'DC solar cable 4 sq mm', 'Polycab', '4 sq mm copper, EN 50618',
     'Cables', 'm', '85444999', 18, '{"size":"4 sq mm","conductor":"copper","standard":"EN 50618"}', false, null),
    ('CBL-AC-ARM', 'AC armoured copper cable', 'Polycab', 'Copper armoured, sized per run',
     'Cables', 'm', '85444999', 18, '{"conductor":"copper","armoured":true}', false, null),
    ('DCDB-HVL', 'DC distribution box', 'Havells', 'DC fuses, Type II SPD, DC isolator, IP65',
     'Protection & distribution', 'nos', '85371000', 18, '{"ip":"IP65"}', false, null),
    ('ACDB-HVL', 'AC distribution box', 'Havells', 'MCB/MCCB, Type II SPD, IP65',
     'Protection & distribution', 'nos', '85371000', 18, '{"ip":"IP65"}', false, null),
    ('EARTH-CHEM-3', 'Chemical earthing kit (3 pits: DC, AC, LA)', 'True Power', 'Chemical earthing',
     'Earthing & lightning', 'set', '85359090', 18, '{"pits":3}', false, null),
    ('LA-SPIKE', 'Lightning arrester, spike type', 'True Power', 'Spike type LA',
     'Earthing & lightning', 'set', '85354010', 18, '{}', false, null),
    ('MC4-PAIR', 'MC4 connector pair', 'Standard', 'TUV certified, IP68',
     'Accessories', 'pair', '85366990', 18, '{}', false, null),
    ('CONDUIT-PVC', 'UV-stabilised PVC conduit and accessories', 'Polycab', 'Conduit, ties, lugs, glands',
     'Accessories', 'lot', '39172390', 18, '{}', false, null),
    ('MON-WIFI', 'Wi-Fi monitoring data logger', 'Havells', 'Wi-Fi logger with mobile app',
     'Meters & monitoring', 'set', '85176290', 18, '{}', false, null),
    ('NET-METER', 'Bi-directional net meter (DISCOM approved)', 'DISCOM approved', 'Bi-directional meter',
     'Meters & monitoring', 'nos', '90283010', 18, '{}', false, null),
    ('SVC-INSTALL', 'Installation, testing and commissioning', 'Genius Solar', 'Turnkey service',
     'Services', 'job', '995461', 18, '{}', false, 'Transport, installation, testing, commissioning, DISCOM liaison and subsidy filing.')
  ) as v (sku, name, brand, model, category, unit, hsn, gst, specs, serials, description)
  join public.product_categories c on c.name = v.category
on conflict (sku) do nothing;

update public.products set track_stock = false where sku in ('SVC-INSTALL');

-- ---------------------------------------------------------------------
-- Company settings (from geniussolarservices.com). Edit in Settings.
-- ---------------------------------------------------------------------
insert into public.app_settings (key, value) values
('company', $json${
  "name": "Genius Solar Services",
  "shortName": "Genius Solar",
  "tagline": "Let the Sun pay your Bills!",
  "proprietor": "Dhirendra Bandil",
  "proprietorRole": "Proprietor",
  "gstin": "23AIOPB0405A1ZA",
  "email": "geniussolarservices@gmail.com",
  "web": "geniussolarservices.com",
  "phones": ["+91 98267 12299", "+91 78288 12299", "0731 400 4499"],
  "whatsapp": "919826712299",
  "address": ["G-1, Swarna Palace, Plot No. 1108", "Scheme No. 114, Part 1, Vijay Nagar", "Near MP Gramin Bank, Indore 452010"],
  "city": "Indore",
  "maps": "https://maps.google.com/?cid=7477678490696461002",
  "hours": "Mon to Sat, 10:00 am to 7:00 pm",
  "serviceArea": ["Indore", "Mhow", "Rau", "Pithampur", "Sanwer", "Dewas", "Ujjain", "Dhar"],
  "yearsInBusiness": 20,
  "credentials": [
    {"title": "MP Annual Solar Awards 2025", "body": "Awarded at the Global Solar Expo, Indore, December 2025."},
    {"title": "Most Valuable Solar Ambassador", "body": "Award from the Adani Solar network for our work in Madhya Pradesh."},
    {"title": "Registered and empanelled", "body": "PM Surya Ghar vendor (MNRE), MSME registered, MP West Discom empanelled."},
    {"title": "20+ years in Indore", "body": "Serving Indore households for more than 20 years."}
  ],
  "brands": ["Adani Solar", "Havells", "Polycab", "RR Kabel", "Vikram Solar", "Luminous"],
  "stats": {"installations": null, "kwInstalled": null, "googleRating": null, "googleReviews": null}
}$json$::jsonb),
('bank', $json${
  "holder": "Genius Solar Services",
  "account": "885320110000489",
  "bank": "Bank of India",
  "branch": "Dewas Naka Branch, Indore",
  "ifsc": "BKID0008853",
  "upiId": "boim-885322990489@boi"
}$json$::jsonb),
('targets', $json${
  "callsPerDay": 60,
  "connectedPerDay": 20,
  "positivePerDay": 4,
  "quotesPerWeek": 5,
  "maxOverdueFollowUps": 5,
  "reportDueTime": "19:30",
  "firstCallWithinMinutes": 15
}$json$::jsonb),
('crm', $json${
  "workingHours": {"start": "10:00", "end": "19:00", "days": [1, 2, 3, 4, 5, 6]},
  "defaultFollowUpHours": 24,
  "whatsappTemplates": [
    {"id": "intro", "label": "Introduction", "text": "Namaste {name} ji, this is {me} from Genius Solar Services, Indore. Thank you for your interest in rooftop solar. Can I call you for 2 minutes to understand your electricity bill and roof?"},
    {"id": "after_call", "label": "After call", "text": "Thank you for your time today, {name} ji. As discussed, a {kw} kW system can bring your bill close to zero, and the PM Surya Ghar subsidy is up to Rs 78,000. Please share a photo of your latest electricity bill here."},
    {"id": "visit", "label": "Site visit confirmation", "text": "Namaste {name} ji, our engineer will visit your site on {date}. Please keep the roof accessible and your latest electricity bill handy. - Genius Solar Services, +91 98267 12299"},
    {"id": "quote", "label": "Quote sent", "text": "Namaste {name} ji, here is your solar proposal from Genius Solar Services: {link} . Happy to explain anything on a call."},
    {"id": "follow_up", "label": "Gentle follow-up", "text": "Namaste {name} ji, just checking if you had a chance to look at the solar proposal. Subsidy slots and prices are best this month. Shall I call you today?"}
  ]
}$json$::jsonb),
('subsidy', $json${
  "residential": {"slabs": [{"uptoKw": 2, "perKw": 30000}, {"uptoKw": 3, "perKw": 18000}], "cap": 78000},
  "society": {"perKw": 18000, "maxKw": 500},
  "note": "PM Surya Ghar: Muft Bijli Yojana central financial assistance. Credited by MNRE through PFMS after commissioning."
}$json$::jsonb)
on conflict (key) do nothing;

-- Default quote template: empty overrides = the built-in Genius proposal.
insert into public.quote_templates (name, description, segment, theme, data, is_default, sort) values
  ('Residential · elevated structure', 'Home rooftop with 8 ft elevated HDG structure, PM Surya Ghar subsidy.', 'residential', 'navy', '{}'::jsonb, true, 10),
  ('Residential · standard structure', 'Home rooftop with low-height structure.', 'residential', 'navy',
   '{"site":{"clearHeightFt":2},"system":{"structure":{"type":"Standard galvanised steel structure"}}}'::jsonb, false, 20),
  ('Commercial / industrial', 'No subsidy, GST input credit, ROI focused.', 'commercial', 'navy',
   '{"pricing":{"subsidy":{"enabled":false}},"energy":{"tariff":9}}'::jsonb, false, 30)
on conflict (name) do nothing;

commit;
