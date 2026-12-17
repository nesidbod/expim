PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS products (
  code TEXT PRIMARY KEY, name TEXT NOT NULL
) STRICT;
CREATE TABLE IF NOT EXISTS listings (
  market TEXT NOT NULL, external_id TEXT NOT NULL,
  product TEXT NOT NULL REFERENCES products(code),
  PRIMARY KEY(market, external_id), UNIQUE(market, product)
) STRICT;
CREATE TABLE IF NOT EXISTS receipts (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL,
  product TEXT NOT NULL REFERENCES products(code),
  qty INTEGER NOT NULL CHECK(qty>0), price INTEGER NOT NULL CHECK(price>0)
) STRICT;
CREATE TABLE IF NOT EXISTS sales (
  id INTEGER PRIMARY KEY, date TEXT NOT NULL,
  market TEXT NOT NULL, product TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK(qty>0), price INTEGER NOT NULL CHECK(price>0),
  FOREIGN KEY(market,product) REFERENCES listings(market,product)
) STRICT;
CREATE TABLE IF NOT EXISTS fees (
  sale INTEGER PRIMARY KEY REFERENCES sales(id) ON DELETE CASCADE,
  commission INTEGER NOT NULL CHECK(commission>=0),
  logistics INTEGER NOT NULL CHECK(logistics>=0),
  ads INTEGER NOT NULL CHECK(ads>=0)
) STRICT;
CREATE TABLE IF NOT EXISTS allocations (
  sale INTEGER NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
  receipt INTEGER NOT NULL REFERENCES receipts(id),
  qty INTEGER NOT NULL CHECK(qty>0),
  PRIMARY KEY(sale,receipt)
) STRICT;
CREATE INDEX IF NOT EXISTS sales_date ON sales(date);
CREATE VIEW IF NOT EXISTS results AS
WITH costs AS (
  SELECT a.sale, SUM(a.qty*r.price) AS cost
  FROM allocations a JOIN receipts r ON r.id=a.receipt GROUP BY a.sale
)
SELECT s.*, f.commission,f.logistics,f.ads,c.cost,
       s.qty*s.price AS revenue, f.commission+f.logistics+f.ads AS expenses,
       s.qty*s.price-c.cost-f.commission-f.logistics-f.ads AS profit
FROM sales s JOIN fees f ON s.id=f.sale JOIN costs c ON s.id=c.sale;
