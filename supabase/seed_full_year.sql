-- =============================================================================
-- Seed Sample Employees & Full-Year Production Data (All 14 Lines)
-- Run in Supabase SQL Editor AFTER creating auth users & running schema.sql
-- =============================================================================

insert into public.employees (line_no, card_no, name, doj, grade, section, optn_code, machine, operation, sam)
values
  (1, '61100109', 'KAKDU JITESH VASANT', '12-Jan', 'A', 'Front', 'MF16WMG-4368-01', 'SNLS', 'Front Pocket Attach', 0.45),
  (1, '61100139', 'AMRUT LAKHAMA DHODI', '04-Feb', 'A', 'Front', 'MF16WMG-4368-02', '5T OL', 'Front Rise Overlock', 0.32),
  (2, '61200101', 'PRIYA ANIL DESAI', '10-Feb', 'A', 'Front', 'SP24JKT-3666-01', 'SNLS', 'Front Placket Stitch', 0.52),
  (3, '61300101', 'SURESH RAM PATIL', '15-Mar', 'A', 'Assembly', 'MF16WMG-4368-10', 'FOA', 'Inseam Feed Off Arm', 0.48),
  (4, '61400101', 'MEENA KUMARI', '02-Apr', 'B', 'Back', 'MF16WMG-4368-05', 'SNLS', 'Back Yoke Attach', 0.50),
  (5, '61500101', 'RAJU BHAI SHAH', '18-May', 'A', 'Finishing', 'MF16WMG-4368-15', 'BARTACK', 'Belt Loop Bartack', 0.40),
  (6, '61600101', 'ANITA DEVI', '09-Jun', 'A', 'Front', 'SP24JKT-3666-01', 'SNLS', 'Front Placket Stitch', 0.52),
  (7, '61700101', 'KIRAN JADHAV', '21-Jul', 'B', 'Assembly', 'MF16WMG-4368-11', '5T OL', 'Side Seam Join', 0.55),
  (8, '61800101', 'POOJA VERMA', '11-Aug', 'A', 'Preparatory', 'MF16WMG-4368-03', 'SNLS', 'Zipper Fly Prepare', 0.38),
  (9, '61900101', 'MANOJ CHAUHAN', '05-Sep', 'A', 'Finishing', 'MF16WMG-4368-16', 'SNLS', 'Bottom Hemming', 0.42),
  (10, '62000101', 'REKHA MORE', '14-Oct', 'B', 'Back', 'MF16WMG-4368-06', 'DNLS', 'Back Pocket Hem & Attach', 0.62),
  (11, '62100101', 'DEEPAK RATHOD', '22-Nov', 'A', 'Assembly', 'MF16WMG-4368-12', 'WB', 'Waistband Attach', 0.65),
  (12, '62200101', 'SUNITA SOLANKI', '03-Dec', 'A', 'Preparatory', 'MF16WMG-4368-04', 'KANSAI', 'Belt Loop Making', 0.28),
  (13, '62300101', 'ROHIT SHARMA', '19-Jan', 'A', 'Front', 'WN26DNM-4451-01', 'SNLS', 'Coin Pocket Attach', 0.36),
  (14, '62400101', 'VIKRAM NAIR', '07-Feb', 'A', 'Assembly', 'WN26DNM-4451-09', 'FOA', 'Back Rise Feed Off Arm', 0.58)
on conflict (card_no) do nothing;
