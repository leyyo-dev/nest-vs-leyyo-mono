-- Release 1: the bikes with a price and a colour.
CREATE TABLE bikes (
  id serial PRIMARY KEY,
  name text NOT NULL,
  price integer NOT NULL,
  color text
);
