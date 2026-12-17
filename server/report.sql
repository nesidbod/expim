-- Итоги для карточек. Границы включены.
SELECT COALESCE(SUM(revenue),0) AS revenue,
       COALESCE(SUM(cost),0) AS cost,
       COALESCE(SUM(expenses),0) AS expenses,
       COALESCE(SUM(profit),0) AS profit
FROM results WHERE date BETWEEN ? AND ?;
