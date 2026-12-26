grant usage on schema public to anon, authenticated;

grant select on public.recipes to anon, authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.ingredients,
  public.saved_recipes,
  public.shopping_lists,
  public.shopping_list_items,
  public.user_preferences,
  public.meal_plans,
  public.scan_history,
  public.inventory_changes
to authenticated;
