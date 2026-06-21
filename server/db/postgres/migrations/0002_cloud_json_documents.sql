CREATE TABLE IF NOT EXISTS "cloud_json_documents" (
  "namespace" text NOT NULL,
  "key" text NOT NULL,
  "data" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "updated_at" timestamp with time zone DEFAULT now(),
  CONSTRAINT "cloud_json_documents_namespace_key_pk" PRIMARY KEY("namespace","key")
);

CREATE INDEX IF NOT EXISTS "cloud_json_documents_namespace_index" ON "cloud_json_documents" ("namespace");
