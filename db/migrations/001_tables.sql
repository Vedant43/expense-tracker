-- 001: every table in the app.
--
-- Ideas used throughout, worth knowing before you read on:
--
-- 1. FACTS ONLY. We store what happened, never totals or balances. Totals are
--    calculated when needed, so they cannot disagree with the facts.
-- 2. PRIMARY KEYS ARE UUIDs MADE BY THE BROWSER. If a double tap sends the same
--    save twice, the second insert has the same id and the database refuses it.
-- 3. EVERY TABLE HAS user_id, and links between tables include it:
--        FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id)
--    So a row can never point at another user's account, even if the app has a bug.
-- 4. NO "ON DELETE CASCADE" FROM LISTS TO HISTORY. Deleting an account, person or
--    category that has been used fails. Archive it or reassign its entries first.
-- 5. person_id IS NULL MEANS "ME".
-- 6. AMOUNTS ARE bigint: whole rupees, exact. Never use float for money.
-- 7. happened_at IS timestamp WITHOUT time zone: the clock time where you were,
--    so an entry never jumps to another day or month when you travel.

-- ---------------------------------------------------------------- users

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  username      text NOT NULL CHECK (username = lower(btrim(username)) AND username <> ''),
  password_hash text NOT NULL,            -- never the password itself
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (username)
);

CREATE TABLE sessions (
  token_hash bytea PRIMARY KEY,           -- a stolen database does not reveal usable tokens
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

-- ---------------------------------------------------------------- lists the user manages

CREATE TABLE accounts (
  user_id    uuid NOT NULL REFERENCES users (id),
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL CHECK (btrim(name) <> ''),
  position   integer NOT NULL,            -- display order
  is_default boolean NOT NULL DEFAULT false,
  archived   boolean NOT NULL DEFAULT false,
  UNIQUE (user_id, id)                    -- lets other tables link to (user_id, id)
);
-- A partial index covers only some rows: here, at most one default per user.
CREATE UNIQUE INDEX one_default_account ON accounts (user_id) WHERE is_default;

CREATE TABLE people (
  user_id  uuid NOT NULL REFERENCES users (id),
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name     text NOT NULL CHECK (btrim(name) <> ''),
  archived boolean NOT NULL DEFAULT false,
  UNIQUE (user_id, id)
);

CREATE TYPE category_kind AS ENUM ('expense', 'money_in', 'savings');

CREATE TABLE categories (
  user_id  uuid NOT NULL REFERENCES users (id),
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind     category_kind NOT NULL,
  name     text NOT NULL CHECK (btrim(name) <> ''),
  icon     text,
  position integer NOT NULL,
  archived boolean NOT NULL DEFAULT false,
  UNIQUE (user_id, id, kind)
);

CREATE TABLE subcategories (
  user_id     uuid NOT NULL,
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL,
  kind        category_kind NOT NULL,     -- always the same as its category, see the key below
  name        text NOT NULL CHECK (btrim(name) <> ''),
  icon        text,
  position    integer NOT NULL,
  is_other    boolean NOT NULL DEFAULT false,
  archived    boolean NOT NULL DEFAULT false,
  CHECK (NOT (is_other AND archived)),    -- the Other fallback must stay available
  UNIQUE (user_id, id, kind),
  FOREIGN KEY (user_id, category_id, kind) REFERENCES categories (user_id, id, kind)
);
CREATE UNIQUE INDEX one_other_per_category ON subcategories (category_id) WHERE is_other;

CREATE TABLE tags (
  user_id uuid NOT NULL REFERENCES users (id),
  id      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name    text NOT NULL CHECK (btrim(name) <> ''),
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX tag_names ON tags (user_id, lower(name));   -- "Goa" and "goa" are one tag

CREATE TABLE loans (
  user_id                  uuid NOT NULL REFERENCES users (id),
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                     text NOT NULL CHECK (btrim(name) <> ''),
  reference_value          bigint CHECK (reference_value > 0),   -- information only, never spending
  total_installments       integer CHECK (total_installments > 0),
  installments_paid_before integer NOT NULL DEFAULT 0 CHECK (installments_paid_before >= 0),
  archived                 boolean NOT NULL DEFAULT false,
  UNIQUE (user_id, id)
);

-- ---------------------------------------------------------------- expenses

-- version goes up on every edit. Saving says "I edited version 3"; if another
-- device already saved version 4, nothing matches and the app shows a conflict.
CREATE TABLE bills (
  user_id     uuid NOT NULL REFERENCES users (id),
  id          uuid PRIMARY KEY,
  happened_at timestamp NOT NULL,
  total       bigint NOT NULL CHECK (total > 0),
  description text NOT NULL DEFAULT '',
  place       text NOT NULL DEFAULT '',
  notes       text NOT NULL DEFAULT '',
  loan_id     uuid,
  version     integer NOT NULL DEFAULT 1,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, loan_id) REFERENCES loans (user_id, id)
);
CREATE INDEX bills_by_date ON bills (user_id, happened_at DESC);

-- Usually one line. More than one when a purchase covers several categories.
CREATE TABLE bill_lines (
  user_id        uuid NOT NULL,
  id             uuid PRIMARY KEY,
  bill_id        uuid NOT NULL,
  position       integer NOT NULL,
  subcategory_id uuid NOT NULL,
  -- Fixed to 'expense', so the link below cannot reach a Money In subcategory.
  kind           category_kind NOT NULL DEFAULT 'expense' CHECK (kind = 'expense'),
  amount         bigint NOT NULL CHECK (amount > 0),
  my_amount      bigint CHECK (my_amount BETWEEN 0 AND amount),  -- only when I override the split
  UNIQUE (bill_id, position),
  UNIQUE (user_id, bill_id, id),
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, subcategory_id, kind) REFERENCES subcategories (user_id, id, kind)
);
CREATE INDEX bill_lines_by_subcategory ON bill_lines (subcategory_id);

-- Optional receipt detail. Item prices describe the bill; they never add to it.
CREATE TABLE bill_items (
  user_id       uuid NOT NULL,
  bill_id       uuid NOT NULL,
  position      integer NOT NULL,
  name          text NOT NULL,
  amount        bigint,                               -- negative for a discount
  is_adjustment boolean NOT NULL DEFAULT false,       -- the "tax, tip or discount" line
  CHECK (is_adjustment OR amount >= 0),
  PRIMARY KEY (bill_id, position),
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id) ON DELETE CASCADE
);

-- Who is responsible for how much.
-- NULLS NOT DISTINCT makes "me" (NULL) count as one person, so I appear only once.
CREATE TABLE bill_shares (
  user_id   uuid NOT NULL,
  bill_id   uuid NOT NULL,
  person_id uuid,
  position  integer NOT NULL,
  amount    bigint NOT NULL CHECK (amount >= 0),      -- 0 when I treated them
  UNIQUE NULLS NOT DISTINCT (bill_id, person_id),
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, person_id) REFERENCES people (user_id, id)
);

-- Who actually paid. An account is needed exactly when it was me.
CREATE TABLE bill_payments (
  user_id    uuid NOT NULL,
  bill_id    uuid NOT NULL,
  position   integer NOT NULL,
  person_id  uuid,
  account_id uuid,
  amount     bigint NOT NULL CHECK (amount > 0),
  CHECK ((person_id IS NULL) = (account_id IS NOT NULL)),
  PRIMARY KEY (bill_id, position),
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, person_id) REFERENCES people (user_id, id),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id)
);

-- People who were there and paid for themselves. No amount, so no debt.
CREATE TABLE bill_companions (
  user_id   uuid NOT NULL,
  bill_id   uuid NOT NULL,
  person_id uuid NOT NULL,
  PRIMARY KEY (bill_id, person_id),
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, person_id) REFERENCES people (user_id, id)
);

CREATE TABLE bill_tags (
  user_id uuid NOT NULL,
  bill_id uuid NOT NULL,
  tag_id  uuid NOT NULL,
  PRIMARY KEY (bill_id, tag_id),
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, tag_id) REFERENCES tags (user_id, id) ON DELETE CASCADE
);

-- Somebody treated me.
CREATE TABLE treats_received (
  user_id        uuid NOT NULL REFERENCES users (id),
  id             uuid PRIMARY KEY,
  happened_at    timestamp NOT NULL,
  giver_id       uuid NOT NULL,
  subcategory_id uuid NOT NULL,
  kind           category_kind NOT NULL DEFAULT 'expense' CHECK (kind = 'expense'),
  value          bigint CHECK (value >= 0),           -- NULL means unknown, which is not 0
  description    text NOT NULL DEFAULT '',
  place          text NOT NULL DEFAULT '',
  notes          text NOT NULL DEFAULT '',
  version        integer NOT NULL DEFAULT 1,
  FOREIGN KEY (user_id, giver_id) REFERENCES people (user_id, id),
  FOREIGN KEY (user_id, subcategory_id, kind) REFERENCES subcategories (user_id, id, kind)
);

-- ---------------------------------------------------------------- after the bill

-- Refunds block deletion of their bill (no CASCADE): the app must ask first.
CREATE TABLE refunds (
  user_id     uuid NOT NULL REFERENCES users (id),
  id          uuid PRIMARY KEY,
  bill_id     uuid NOT NULL,
  line_id     uuid,                                   -- set when it is for one category
  happened_at timestamp NOT NULL,
  received_by uuid,
  account_id  uuid,
  amount      bigint NOT NULL CHECK (amount > 0),
  version     integer NOT NULL DEFAULT 1,
  CHECK ((received_by IS NULL) = (account_id IS NOT NULL)),
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id),
  FOREIGN KEY (user_id, bill_id, line_id) REFERENCES bill_lines (user_id, bill_id, id),
  FOREIGN KEY (user_id, received_by) REFERENCES people (user_id, id),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id)
);
CREATE INDEX refunds_by_bill ON refunds (bill_id);

CREATE TABLE refund_shares (
  user_id   uuid NOT NULL,
  refund_id uuid NOT NULL,
  person_id uuid,
  amount    bigint NOT NULL CHECK (amount >= 0),
  UNIQUE NULLS NOT DISTINCT (refund_id, person_id),
  FOREIGN KEY (user_id, refund_id) REFERENCES refunds (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, person_id) REFERENCES people (user_id, id)
);

CREATE TABLE settlements (
  user_id     uuid NOT NULL REFERENCES users (id),
  id          uuid PRIMARY KEY,
  happened_at timestamp NOT NULL,
  person_id   uuid NOT NULL,
  direction   text NOT NULL CHECK (direction IN ('received', 'paid')),
  account_id  uuid NOT NULL,
  amount      bigint NOT NULL CHECK (amount > 0),
  notes       text NOT NULL DEFAULT '',
  version     integer NOT NULL DEFAULT 1,
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, person_id) REFERENCES people (user_id, id),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id)
);

-- What each repayment covers: a bill, or credit left over from an earlier
-- repayment. Any part not covered here is credit still owed back.
CREATE TABLE settlement_allocations (
  user_id              uuid NOT NULL,
  settlement_id        uuid NOT NULL,
  position             integer NOT NULL,
  bill_id              uuid,
  credit_settlement_id uuid,
  amount               bigint NOT NULL CHECK (amount > 0),
  CHECK (num_nonnulls(bill_id, credit_settlement_id) = 1),   -- exactly one of the two
  PRIMARY KEY (settlement_id, position),
  FOREIGN KEY (user_id, settlement_id) REFERENCES settlements (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id),
  FOREIGN KEY (user_id, credit_settlement_id) REFERENCES settlements (user_id, id)
);
CREATE INDEX allocations_by_bill ON settlement_allocations (bill_id);

CREATE TABLE offsets (
  user_id     uuid NOT NULL REFERENCES users (id),
  id          uuid PRIMARY KEY,
  happened_at timestamp NOT NULL,
  person_id   uuid NOT NULL,
  version     integer NOT NULL DEFAULT 1,
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, person_id) REFERENCES people (user_id, id)
);

CREATE TABLE offset_bills (
  user_id   uuid NOT NULL,
  offset_id uuid NOT NULL,
  bill_id   uuid NOT NULL,
  side      text NOT NULL CHECK (side IN ('they_owe_me', 'i_owe_them')),
  amount    bigint NOT NULL CHECK (amount > 0),
  PRIMARY KEY (offset_id, bill_id),
  FOREIGN KEY (user_id, offset_id) REFERENCES offsets (user_id, id) ON DELETE CASCADE,
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id)
);

CREATE TABLE forgiven_debts (
  user_id     uuid NOT NULL REFERENCES users (id),
  id          uuid PRIMARY KEY,
  happened_at timestamp NOT NULL,
  bill_id     uuid NOT NULL,
  person_id   uuid NOT NULL,
  amount      bigint NOT NULL CHECK (amount > 0),
  version     integer NOT NULL DEFAULT 1,
  FOREIGN KEY (user_id, bill_id) REFERENCES bills (user_id, id),
  FOREIGN KEY (user_id, person_id) REFERENCES people (user_id, id)
);

-- ---------------------------------------------------------------- other money

CREATE TABLE money_in (
  user_id        uuid NOT NULL REFERENCES users (id),
  id             uuid PRIMARY KEY,
  happened_at    timestamp NOT NULL,
  subcategory_id uuid NOT NULL,
  kind           category_kind NOT NULL DEFAULT 'money_in' CHECK (kind = 'money_in'),
  account_id     uuid NOT NULL,
  amount         bigint NOT NULL CHECK (amount > 0),
  received_from  text NOT NULL DEFAULT '',
  description    text NOT NULL DEFAULT '',
  notes          text NOT NULL DEFAULT '',
  version        integer NOT NULL DEFAULT 1,
  FOREIGN KEY (user_id, subcategory_id, kind) REFERENCES subcategories (user_id, id, kind),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id)
);
CREATE INDEX money_in_by_date ON money_in (user_id, happened_at DESC);

CREATE TABLE transfers (
  user_id         uuid NOT NULL REFERENCES users (id),
  id              uuid PRIMARY KEY,
  happened_at     timestamp NOT NULL,
  from_account_id uuid NOT NULL,
  to_account_id   uuid NOT NULL,
  amount          bigint NOT NULL CHECK (amount > 0),
  description     text NOT NULL DEFAULT '',
  version         integer NOT NULL DEFAULT 1,
  CHECK (from_account_id <> to_account_id),
  FOREIGN KEY (user_id, from_account_id) REFERENCES accounts (user_id, id),
  FOREIGN KEY (user_id, to_account_id) REFERENCES accounts (user_id, id)
);

-- in_place: earmarked, no cash moves. across: into another of my accounts.
-- external: really left, or came back to, my accounts.
CREATE TABLE savings_moves (
  user_id        uuid NOT NULL REFERENCES users (id),
  id             uuid PRIMARY KEY,
  happened_at    timestamp NOT NULL,
  direction      text NOT NULL CHECK (direction IN ('add', 'withdraw')),
  how            text NOT NULL CHECK (how IN ('in_place', 'across', 'external')),
  subcategory_id uuid NOT NULL,
  kind           category_kind NOT NULL DEFAULT 'savings' CHECK (kind = 'savings'),
  account_id     uuid NOT NULL,
  to_account_id  uuid,
  amount         bigint NOT NULL CHECK (amount > 0),
  description    text NOT NULL DEFAULT '',
  version        integer NOT NULL DEFAULT 1,
  CHECK ((how = 'across') = (to_account_id IS NOT NULL)),
  CHECK (to_account_id <> account_id),
  FOREIGN KEY (user_id, subcategory_id, kind) REFERENCES subcategories (user_id, id, kind),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id),
  FOREIGN KEY (user_id, to_account_id) REFERENCES accounts (user_id, id)
);
