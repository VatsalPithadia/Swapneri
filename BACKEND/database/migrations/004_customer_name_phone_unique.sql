-- ==============================================================================
-- Migration 004: Allow shared mobile numbers, enforce unique (name + phone)
-- ==============================================================================

-- Remove older phone-only unique index if it was previously created
DROP INDEX IF EXISTS public.idx_customers_shop_phone_unique;

-- Non-unique index for fast mobile number lookup
CREATE INDEX IF NOT EXISTS idx_customers_shop_phone
ON public.customers (shop_id, phone)
WHERE deleted_at IS NULL;

-- Composite unique index: same phone is allowed for different customer names,
-- but identical (name + phone) combinations are blocked among active customers.
CREATE UNIQUE INDEX IF NOT EXISTS idx_customers_shop_name_phone_unique
ON public.customers (shop_id, LOWER(TRIM(name)), TRIM(phone))
WHERE deleted_at IS NULL;

