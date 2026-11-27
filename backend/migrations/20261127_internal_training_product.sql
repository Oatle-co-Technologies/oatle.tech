-- Add Training to the internal product and task selectors.
-- This migration is safe to re-run.
WITH training_product AS (
    INSERT INTO public.products (name, description, base_price, pricing_type, active)
    VALUES (
        'Training',
        'Internal staff training. Specify the training type or topic for each project.',
        NULL,
        'quoted',
        TRUE
    )
    ON CONFLICT (name) DO UPDATE
    SET description = EXCLUDED.description,
        base_price = EXCLUDED.base_price,
        pricing_type = EXCLUDED.pricing_type,
        active = TRUE
    RETURNING id
), training_task AS (
    INSERT INTO public.product_services (name, description, active)
    VALUES (
        'Training Session',
        'A staff training session. Specify the topic, materials, and outcome in the task details.',
        TRUE
    )
    ON CONFLICT (name) DO UPDATE
    SET description = EXCLUDED.description,
        active = TRUE
    RETURNING id
)
INSERT INTO public.product_product_services (product_id, product_service_id)
SELECT training_product.id, training_task.id
FROM training_product
CROSS JOIN training_task
ON CONFLICT (product_id, product_service_id) DO NOTHING;
