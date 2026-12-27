-- Private feedback sent from /review.
-- Run once in Supabase Dashboard > SQL Editor.
-- Needs the existing is_halfway_admin() helper used by the other tables.

CREATE TABLE IF NOT EXISTS public.review_feedback (
  id         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  rating     smallint    NOT NULL CHECK (rating BETWEEN 1 AND 3),
  message    text        NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  contact    text        CHECK (char_length(contact) <= 200),
  handled    boolean     NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.review_feedback ENABLE ROW LEVEL SECURITY;

-- The website may only add messages, and only these three columns.
REVOKE ALL ON public.review_feedback FROM anon, authenticated;
GRANT INSERT (rating, message, contact) ON public.review_feedback TO anon;
GRANT SELECT, DELETE ON public.review_feedback TO authenticated;
GRANT UPDATE (handled) ON public.review_feedback TO authenticated;

CREATE POLICY "Website can add feedback"
  ON public.review_feedback FOR INSERT TO anon WITH CHECK (true);

-- Only Halfway admins can read, mark or delete messages.
CREATE POLICY "Halfway admins read feedback"
  ON public.review_feedback FOR SELECT TO authenticated USING (is_halfway_admin());
CREATE POLICY "Halfway admins update feedback"
  ON public.review_feedback FOR UPDATE TO authenticated
  USING (is_halfway_admin()) WITH CHECK (is_halfway_admin());
CREATE POLICY "Halfway admins delete feedback"
  ON public.review_feedback FOR DELETE TO authenticated USING (is_halfway_admin());
