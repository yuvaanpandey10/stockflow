-- StockFlow synthetic query benchmark fixture.
-- SAFETY: run only once against a newly migrated, disposable test database.
-- Never run against production or a database containing user data.
-- Fixed UUIDs and deterministic md5-derived IDs make the fixture repeatable.
BEGIN;
INSERT INTO organizations(id,name,slug,currency_code,timezone) VALUES
 ('11111111-1111-4111-8111-111111111111','Synthetic Large Tenant','synthetic-large','USD','UTC'),
 ('22222222-2222-4222-8222-222222222222','Synthetic Small Tenant A','synthetic-small-a','USD','UTC'),
 ('33333333-3333-4333-8333-333333333333','Synthetic Small Tenant B','synthetic-small-b','USD','UTC');
INSERT INTO users(id,email_normalized,password_hash,first_name,last_name) VALUES
 ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','benchmark-large@example.invalid','synthetic-only-not-a-login-hash','Benchmark','Large'),
 ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','benchmark-a@example.invalid','synthetic-only-not-a-login-hash','Benchmark','SmallA'),
 ('cccccccc-cccc-4ccc-8ccc-cccccccccccc','benchmark-b@example.invalid','synthetic-only-not-a-login-hash','Benchmark','SmallB');
INSERT INTO memberships(organization_id,user_id,role,status) VALUES
 ('11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','owner','active'),
 ('22222222-2222-4222-8222-222222222222','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','owner','active'),
 ('33333333-3333-4333-8333-333333333333','cccccccc-cccc-4ccc-8ccc-cccccccccccc','owner','active');
INSERT INTO categories(id,organization_id,name) VALUES
 ('dddddddd-dddd-4ddd-8ddd-dddddddddddd','11111111-1111-4111-8111-111111111111','Synthetic Category Large'),
 ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','22222222-2222-4222-8222-222222222222','Synthetic Category A'),
 ('ffffffff-ffff-4fff-8fff-ffffffffffff','33333333-3333-4333-8333-333333333333','Synthetic Category B');
INSERT INTO products(id,organization_id,category_id,name,sku,selling_price_minor,cost_price_minor,unit,on_hand_quantity,reorder_level,is_active,created_at,updated_at)
SELECT md5('product-large-'||g)::uuid,'11111111-1111-4111-8111-111111111111','dddddddd-dddd-4ddd-8ddd-dddddddddddd',
 'Synthetic Product '||lpad(g::text,6,'0'),'L-'||g,1000+(g%50000),500+(g%25000),'each',
 CASE WHEN g%20=0 THEN 0 WHEN g%5=0 THEN 2 ELSE 50 END,5,g%17<>0,
 timestamptz '2026-01-01 00:00:00+00'+(g%300)*interval '1 day',
 timestamptz '2026-01-01 00:00:00+00'+(g%300)*interval '1 day'
FROM generate_series(1,25000) g;
INSERT INTO products(id,organization_id,category_id,name,sku,selling_price_minor,cost_price_minor,unit,on_hand_quantity,reorder_level,is_active,created_at,updated_at)
SELECT md5('product-small-a-'||g)::uuid,'22222222-2222-4222-8222-222222222222','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
 'Synthetic A Product '||g,'A-'||g,1000+(g%50000),500+(g%25000),'each',
 CASE WHEN g%20=0 THEN 0 WHEN g%5=0 THEN 2 ELSE 50 END,5,g%17<>0,
 timestamptz '2026-01-01 00:00:00+00'+(g%300)*interval '1 day',
 timestamptz '2026-01-01 00:00:00+00'+(g%300)*interval '1 day'
FROM generate_series(1,1000) g;
INSERT INTO products(id,organization_id,category_id,name,sku,selling_price_minor,cost_price_minor,unit,on_hand_quantity,reorder_level,is_active,created_at,updated_at)
SELECT md5('product-small-b-'||g)::uuid,'33333333-3333-4333-8333-333333333333','ffffffff-ffff-4fff-8fff-ffffffffffff',
 'Synthetic B Product '||g,'B-'||g,1000+(g%50000),500+(g%25000),'each',
 CASE WHEN g%20=0 THEN 0 WHEN g%5=0 THEN 2 ELSE 50 END,5,g%17<>0,
 timestamptz '2026-01-01 00:00:00+00'+(g%300)*interval '1 day',
 timestamptz '2026-01-01 00:00:00+00'+(g%300)*interval '1 day'
FROM generate_series(1,1000) g;
INSERT INTO sales(id,organization_id,created_by_user_id,currency_code,total_minor,created_at)
SELECT md5('sale-large-'||g)::uuid,'11111111-1111-4111-8111-111111111111','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
 'USD',1000+(g%100000),timestamptz '2026-01-01 00:00:00+00'+(g%330)*interval '1 day'+(g%86400)*interval '1 second'
FROM generate_series(1,50000) g;
INSERT INTO sales(id,organization_id,created_by_user_id,currency_code,total_minor,created_at)
SELECT md5('sale-small-a-'||g)::uuid,'22222222-2222-4222-8222-222222222222','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
 'USD',1000+(g%100000),timestamptz '2026-01-01 00:00:00+00'+(g%330)*interval '1 day'+(g%86400)*interval '1 second'
FROM generate_series(1,1000) g;
INSERT INTO sales(id,organization_id,created_by_user_id,currency_code,total_minor,created_at)
SELECT md5('sale-small-b-'||g)::uuid,'33333333-3333-4333-8333-333333333333','cccccccc-cccc-4ccc-8ccc-cccccccccccc',
 'USD',1000+(g%100000),timestamptz '2026-01-01 00:00:00+00'+(g%330)*interval '1 day'+(g%86400)*interval '1 second'
FROM generate_series(1,1000) g;
INSERT INTO stock_movements(organization_id,product_id,actor_user_id,type,quantity_delta,quantity_after,source_type,source_id,created_at)
SELECT p.organization_id,p.id,m.user_id,'opening_balance',GREATEST(p.on_hand_quantity,1),GREATEST(p.on_hand_quantity,1),
 'benchmark_seed',NULL,p.created_at
FROM products p JOIN memberships m ON m.organization_id=p.organization_id;
INSERT INTO stock_movements(organization_id,product_id,actor_user_id,type,quantity_delta,quantity_after,source_type,source_id,created_at)
SELECT '11111111-1111-4111-8111-111111111111',md5('product-large-'||((g%25000)+1))::uuid,
 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','sale_reversal',1,1,'sale',md5('sale-large-'||g)::uuid,
 timestamptz '2026-01-01 00:00:00+00'+(g%330)*interval '1 day'
FROM generate_series(20,50000,20) g;
INSERT INTO stock_movements(organization_id,product_id,actor_user_id,type,quantity_delta,quantity_after,source_type,source_id,created_at)
SELECT '22222222-2222-4222-8222-222222222222',md5('product-small-a-'||((g%1000)+1))::uuid,
 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','sale_reversal',1,1,'sale',md5('sale-small-a-'||g)::uuid,
 timestamptz '2026-01-01 00:00:00+00'+(g%330)*interval '1 day'
FROM generate_series(20,1000,20) g;
INSERT INTO stock_movements(organization_id,product_id,actor_user_id,type,quantity_delta,quantity_after,source_type,source_id,created_at)
SELECT '33333333-3333-4333-8333-333333333333',md5('product-small-b-'||((g%1000)+1))::uuid,
 'cccccccc-cccc-4ccc-8ccc-cccccccccccc','sale_reversal',1,1,'sale',md5('sale-small-b-'||g)::uuid,
 timestamptz '2026-01-01 00:00:00+00'+(g%330)*interval '1 day'
FROM generate_series(20,1000,20) g;
ANALYZE products;
ANALYZE sales;
ANALYZE stock_movements;
ANALYZE users;
COMMIT;
