-- 002: guards. The app already checks these rules. The database checks the most
-- important ones again, so a bug in the app cannot quietly store bad data.

-- ---------------------------------------------------------------- totals must reconcile

-- A trigger runs a function whenever rows change. A normal trigger would complain
-- as soon as the bill is inserted, before its shares exist. DEFERRABLE INITIALLY
-- DEFERRED makes it wait until COMMIT, when the whole bill has been written.

CREATE FUNCTION check_bill_adds_up() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  changed uuid;
  bill    record;
BEGIN
  IF TG_TABLE_NAME = 'bills' THEN changed := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN changed := OLD.bill_id;
  ELSE changed := NEW.bill_id;
  END IF;

  SELECT b.total,
         (SELECT coalesce(sum(amount), 0) FROM bill_lines    WHERE bill_id = b.id) AS lines,
         (SELECT coalesce(sum(amount), 0) FROM bill_shares   WHERE bill_id = b.id) AS shares,
         (SELECT coalesce(sum(amount), 0) FROM bill_payments WHERE bill_id = b.id) AS payments,
         -- Items are optional, and some may have no price; then there is nothing to compare.
         (SELECT CASE WHEN count(*) = count(amount) THEN sum(amount) END
            FROM bill_items WHERE bill_id = b.id) AS items
    INTO bill
    FROM bills b WHERE b.id = changed;

  IF NOT FOUND THEN RETURN NULL; END IF;   -- the bill itself was deleted
  IF bill.lines <> bill.total OR bill.shares <> bill.total OR bill.payments <> bill.total
     OR bill.items <> bill.total THEN
    RAISE EXCEPTION 'bill % does not add up: total %, categories %, shares %, payments %, items %',
      changed, bill.total, bill.lines, bill.shares, bill.payments, bill.items
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER bill_adds_up AFTER INSERT OR UPDATE ON bills
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_bill_adds_up();
CREATE CONSTRAINT TRIGGER bill_adds_up AFTER INSERT OR UPDATE OR DELETE ON bill_lines
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_bill_adds_up();
CREATE CONSTRAINT TRIGGER bill_adds_up AFTER INSERT OR UPDATE OR DELETE ON bill_shares
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_bill_adds_up();
CREATE CONSTRAINT TRIGGER bill_adds_up AFTER INSERT OR UPDATE OR DELETE ON bill_payments
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_bill_adds_up();
CREATE CONSTRAINT TRIGGER bill_adds_up AFTER INSERT OR UPDATE OR DELETE ON bill_items
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_bill_adds_up();

-- ---------------------------------------------------------------- each user sees only their rows

-- ROW LEVEL SECURITY adds a hidden "WHERE user_id = me" to every query.
-- At the start of each request the server runs, inside a transaction:
--     SET LOCAL ROLE expense_app;
--     SELECT set_config('app.user_id', '<the signed-in user>', true);
-- If it forgets, the setting is empty and no rows are visible at all.
--
-- users and sessions are not covered: signing in has to read them before we know
-- who the user is. The app role gets no access to them.

DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'expense_app') THEN
    CREATE ROLE expense_app NOLOGIN;
  END IF;
  -- Lets the owner of these tables switch to that role.
  GRANT expense_app TO CURRENT_USER;
END $$;

CREATE FUNCTION current_user_id() RETURNS uuid LANGUAGE sql STABLE AS
  $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'accounts', 'people', 'categories', 'subcategories', 'tags', 'loans',
    'bills', 'bill_lines', 'bill_items', 'bill_shares', 'bill_payments', 'bill_companions', 'bill_tags',
    'treats_received', 'refunds', 'refund_shares', 'settlements', 'settlement_allocations',
    'offsets', 'offset_bills', 'forgiven_debts', 'money_in', 'transfers', 'savings_moves'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    -- USING filters the rows you can see; WITH CHECK filters the rows you can write.
    EXECUTE format(
      'CREATE POLICY own_rows ON %I USING (user_id = current_user_id()) WITH CHECK (user_id = current_user_id())', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO expense_app', t);
  END LOOP;
END $$;
