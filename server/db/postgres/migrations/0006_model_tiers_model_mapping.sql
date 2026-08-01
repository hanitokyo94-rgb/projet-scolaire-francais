-- Add primary and fallback model mapping to model_tiers
-- Allows admin to assign specific models from Model Registry to each tier
-- Example: lite tier = claude-opus-4 (primary) + claude-opus-3.7 (fallback)

ALTER TABLE model_tiers
ADD COLUMN primary_model_id TEXT,
ADD COLUMN fallback_model_id TEXT;

COMMENT ON COLUMN model_tiers.primary_model_id IS 'Primary model ID from ai_models table for this tier';
COMMENT ON COLUMN model_tiers.fallback_model_id IS 'Fallback model ID from ai_models table for this tier';
