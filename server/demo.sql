DELETE FROM sales;
DELETE FROM receipts;
INSERT OR IGNORE INTO products VALUES ('А','Товар А'),('Б','Товар Б');
INSERT OR IGNORE INTO listings VALUES
('Ozon','OZ-101','А'),('WB','WB-033','А'),('Ozon','OZ-102','Б'),('WB','WB-034','Б');
INSERT INTO receipts VALUES
(1,'2026-12-01','А',1,80000),(2,'2026-12-03','А',3,100000),(3,'2026-12-04','Б',5,60000);
INSERT INTO sales VALUES
(1,'2026-12-05','Ozon','А',2,150000),(2,'2026-12-06','WB','А',1,150000),(3,'2026-12-07','Ozon','Б',2,120000);
INSERT INTO fees VALUES
(1,30000,10000,15000),(2,15000,5000,10000),(3,24000,12000,8000);
