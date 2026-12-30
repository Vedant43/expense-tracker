-- 003: the starting lists from PRODUCT.md, in display order.
--
-- Run once for each new user:   SELECT create_default_lists('<user id>');
-- "Other" is added to every category automatically, always last.

CREATE FUNCTION create_default_lists(new_user uuid, account_names text[] DEFAULT ARRAY['SBI', 'PNB', 'Cash'])
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
  entry        record;
  new_category uuid;
BEGIN
  -- unnest turns an array into rows; WITH ORDINALITY numbers them.
  INSERT INTO accounts (user_id, name, position, is_default)
  SELECT new_user, name, n, n = 1
    FROM unnest(account_names) WITH ORDINALITY AS a (name, n);

  FOR entry IN
    SELECT * FROM (VALUES
      ('expense'::category_kind, 1, 'Food & Drinks',          ARRAY['Dinner', 'Quick Bites', 'Coffee', 'Pantry Snacks']),
      ('expense',  2, 'Entertainment',          ARRAY['Movies', 'Events']),
      ('expense',  3, 'Learning & Exploration', ARRAY['Books', 'Courses', 'Software', 'Workshops', 'Learning Communities', 'Exhibitions']),
      ('expense',  4, 'Utilities',              ARRAY['Rent', 'Electricity', 'Internet']),
      ('expense',  5, 'Social',                 ARRAY['Treating Friends', 'Treating Family', 'Gifts', 'Celebrations']),
      ('expense',  6, 'Transport',              ARRAY['Petrol', 'Parking', 'Maintenance', 'Auto / Cab']),
      ('expense',  7, 'Shopping',               ARRAY['Clothing', 'Footwear', 'Accessories', 'Personal Care']),
      ('expense',  8, 'Financial Expenses',     ARRAY['Education Loan', 'EMI', 'Bank Charges']),
      ('expense',  9, 'Health & Fitness',       ARRAY['Medicine', 'Gym']),
      ('expense', 10, 'Miscellaneous',          ARRAY[]::text[]),
      ('money_in', 1, 'Employment',             ARRAY['Salary', 'Bonus', 'Incentive']),
      ('money_in', 2, 'Family Support',         ARRAY['Financial Support']),
      ('money_in', 3, 'Gifts & Occasions',      ARRAY['Birthday', 'Festivals', 'Functions', 'Gifts']),
      ('money_in', 4, 'Additional Earnings',    ARRAY['Freelancing', 'Side Projects']),
      ('money_in', 5, 'Miscellaneous',          ARRAY[]::text[]),
      ('savings',  1, 'Savings',                ARRAY['General Savings', 'Emergency Fund', 'Fixed Deposit', 'Recurring Deposit', 'Goal-based Savings']),
      ('savings',  2, 'Investments',            ARRAY['Mutual Funds', 'Stocks', 'Gold', 'Bonds'])
    ) AS defaults (kind, position, name, children)
  LOOP
    INSERT INTO categories (user_id, kind, name, position)
    VALUES (new_user, entry.kind, entry.name, entry.position)
    RETURNING id INTO new_category;

    INSERT INTO subcategories (user_id, category_id, kind, name, position, is_other)
    SELECT new_user, new_category, entry.kind, child.name, child.n, child.n = cardinality(entry.children) + 1
      FROM unnest(entry.children || 'Other'::text) WITH ORDINALITY AS child (name, n);
  END LOOP;
END $$;
