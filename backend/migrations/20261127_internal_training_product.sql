-- Add the internal training option to the dashboard product selector.
-- Idempotent so installations can apply it safely.
INSERT INTO public.products (name, description, base_price, pricing_type, active)
VALUES (
    'Training',
    'Internal staff training. Specify the training type in the project form.',
    NULL,
    'quoted',
    TRUE
)
ON CONFLICT (name) DO UPDATE
SET description = EXCLUDED.description,
    base_price = EXCLUDED.base_price,
    pricing_type = EXCLUDED.pricing_type,
    active = TRUE;
