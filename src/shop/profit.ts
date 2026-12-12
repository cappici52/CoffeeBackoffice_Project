import type { Sql } from '../db.js';
type ProfitRow={gross_sales_satang:string;refunds_satang:string;cost_of_sales_satang:string;waste_satang:string;expenses_satang:string;estimated_cost_satang:string;estimated_cost_records:number;missing_cost_records:number;receivables_satang:string;receivable_orders:number;orders:{id:string;order_no:string;date:string;sales_satang:number;cost_satang:number;estimated_satang:number;estimated:boolean;incomplete:boolean}[]};

/** Delivery-date operating result. Cash is deliberately a separate reconciliation. */
export async function profitReport(sql:Sql,from:string,to:string){
 const values=[from,to];
 const result=await sql.query<ProfitRow>(`WITH net_alloc AS (
  SELECT m.ref_order_id,a.lot_id,sum(-a.qty) qty FROM stock_movements m
  JOIN lot_allocations a ON a.movement_id=m.id
  WHERE m.type IN ('sale','return') AND m.simulation_run_id IS NULL
  GROUP BY m.ref_order_id,a.lot_id HAVING sum(-a.qty)<>0
 ), material AS (
  SELECT n.ref_order_id,coalesce(sum(n.qty*l.unit_cost_satang),0) cost,
   coalesce(sum(n.qty*l.unit_cost_satang) FILTER(WHERE l.cost_estimated),0) estimated,
   count(*) FILTER(WHERE l.cost_estimated)::int estimated_records,
   count(*) FILTER(WHERE l.unit_cost_satang IS NULL)::int unknown
  FROM net_alloc n JOIN inventory_lots l ON l.id=n.lot_id GROUP BY n.ref_order_id
 ), missing_ingredient AS (
  SELECT m.ref_order_id,m.ingredient_id FROM stock_movements m
  WHERE m.type IN ('sale','return') AND m.simulation_run_id IS NULL
   AND NOT EXISTS(SELECT 1 FROM lot_allocations a WHERE a.movement_id=m.id)
  GROUP BY m.ref_order_id,m.ingredient_id HAVING sum(m.qty)<>0
 ), missing AS (
  SELECT ref_order_id,count(*) n FROM missing_ingredient GROUP BY ref_order_id
 ), sold AS (
  SELECT o.id,o.order_no,o.total_satang,o.completed_at,
   coalesce(m.cost,0) cost,coalesce(m.estimated,0) estimated,
   coalesce(m.estimated_records,0) estimated_records,
   (coalesce(m.unknown,0)>0 OR x.n IS NOT NULL OR NOT EXISTS(
    SELECT 1 FROM stock_movements s WHERE s.ref_order_id=o.id AND s.type='sale' AND s.simulation_run_id IS NULL)) incomplete
  FROM orders o LEFT JOIN material m ON m.ref_order_id=o.id LEFT JOIN missing x ON x.ref_order_id=o.id
  WHERE o.status='completed' AND o.simulation_run_id IS NULL
   AND (o.completed_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1::date AND $2::date
 ), refunds AS (
  SELECT coalesce(sum(p.amount_satang),0) amount FROM payments p JOIN orders o ON o.id=p.order_id
  WHERE p.status='refunded' AND o.status='completed' AND o.simulation_run_id IS NULL AND p.simulation_run_id IS NULL
   AND o.completed_at<=p.refunded_at
   AND (p.refunded_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1::date AND $2::date
 ), cancelled AS (
  SELECT coalesce(sum(m.cost),0) cost,coalesce(sum(m.estimated),0) estimated,
   coalesce(sum(m.estimated_records),0) estimated_records,
   count(*) FILTER(WHERE coalesce(m.unknown,0)>0 OR x.n IS NOT NULL)::int incomplete
  FROM orders o LEFT JOIN material m ON m.ref_order_id=o.id LEFT JOIN missing x ON x.ref_order_id=o.id
  WHERE o.status='cancelled' AND o.confirmed_at IS NOT NULL AND o.simulation_run_id IS NULL
   AND (o.cancelled_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1::date AND $2::date
 ), waste AS (
  SELECT coalesce(sum(-a.qty*l.unit_cost_satang),0) cost,
   coalesce(sum(-a.qty*l.unit_cost_satang) FILTER(WHERE l.cost_estimated),0) estimated,
   count(DISTINCT m.id) FILTER(WHERE l.cost_estimated)::int estimated_records,
   count(DISTINCT m.id) FILTER(WHERE l.unit_cost_satang IS NULL OR a.movement_id IS NULL)::int incomplete
  FROM stock_movements m LEFT JOIN lot_allocations a ON a.movement_id=m.id LEFT JOIN inventory_lots l ON l.id=a.lot_id
  WHERE (m.type='waste' OR (m.type='adjustment' AND m.qty<0)) AND m.simulation_run_id IS NULL
   AND (m.created_at AT TIME ZONE 'Asia/Bangkok')::date BETWEEN $1::date AND $2::date
 ), expense AS (
  SELECT coalesce(sum(amount_satang),0) amount FROM operating_expenses WHERE voided_at IS NULL AND date BETWEEN $1::date AND $2::date
 ), receivable AS (
  SELECT coalesce(sum(o.total_satang),0) amount,count(*)::int n FROM orders o LEFT JOIN payments p ON p.order_id=o.id AND p.simulation_run_id IS NULL
  WHERE o.status='completed' AND o.simulation_run_id IS NULL
   AND (o.completed_at AT TIME ZONE 'Asia/Bangkok')::date<=$2::date
   AND (p.order_id IS NULL OR (p.paid_at AT TIME ZONE 'Asia/Bangkok')::date>$2::date)
 )
 SELECT coalesce((SELECT sum(total_satang) FROM sold),0) gross_sales_satang,
  (SELECT amount FROM refunds) refunds_satang,
  coalesce((SELECT sum(cost) FROM sold),0) cost_of_sales_satang,
  (SELECT cost FROM cancelled)+(SELECT cost FROM waste) waste_satang,
  (SELECT amount FROM expense) expenses_satang,
  coalesce((SELECT sum(estimated) FROM sold),0)+(SELECT estimated FROM cancelled)+(SELECT estimated FROM waste) estimated_cost_satang,
  coalesce((SELECT sum(estimated_records) FROM sold),0)+(SELECT estimated_records FROM cancelled)+(SELECT estimated_records FROM waste) estimated_cost_records,
  (SELECT count(*) FROM sold WHERE incomplete)+(SELECT incomplete FROM cancelled)+(SELECT incomplete FROM waste) missing_cost_records,
  (SELECT amount FROM receivable) receivables_satang,(SELECT n FROM receivable) receivable_orders,
  coalesce((SELECT json_agg(json_build_object('id',id,'order_no',order_no,'date',completed_at,'sales_satang',total_satang,'cost_satang',cost,'estimated_satang',estimated,'estimated',estimated_records>0,'incomplete',incomplete) ORDER BY completed_at,id) FROM sold),'[]'::json) orders`,values);
 const row=result.rows[0]!;
 // Round each displayed subtotal to one satang before deriving profit so the
 // visible statement reconciles exactly (lot prices allow fractional satang).
 for(const key of ['gross_sales_satang','refunds_satang','cost_of_sales_satang','waste_satang','expenses_satang','estimated_cost_satang','receivables_satang'] as const){
  row[key]=String(Math.round(Number(row[key])));
 }
 const net=Number(row.gross_sales_satang)-Number(row.refunds_satang);
 const gross=net-Number(row.cost_of_sales_satang);
 return {...row,net_sales_satang:net,gross_profit_satang:gross,
  operating_profit_satang:gross-Number(row.waste_satang)-Number(row.expenses_satang),
  complete:Number(row.missing_cost_records)===0,estimated:Number(row.estimated_cost_records)>0,
  basis:'delivery-date',expenses_basis:'recorded expenses only'};
}
