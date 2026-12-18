-- Applied to the hosted project as grant_server_read_for_investments_and_packaging.
grant select (id, name, initial_investment, ownership_percentage, profit_sharing_percentage, loss_sharing_percentage, responsibility_units)
  on public.shareholders to service_role;
grant select (id, name, unit_cost, current_stock, is_active)
  on public.packaging_materials to service_role;
