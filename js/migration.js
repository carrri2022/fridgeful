import { getAuthClient, getSession } from './auth.js';

const MIGRATION_KEY = 'fridgeful-supabase-migration-v1';

export async function migrateLocalStorageOnce(localState) {
  const client = await getAuthClient();
  const session = await getSession();
  if (!client || !session) return { migrated: false, reason: 'not-authenticated' };
  if (localStorage.getItem(MIGRATION_KEY) === session.user.id) {
    return { migrated: false, reason: 'already-migrated' };
  }

  const normalize = name => name.trim().toLowerCase().replace(/s$/, '');
  const { data: existingIngredients, error: existingError } = await client
    .from('ingredients')
    .select('normalized_name')
    .eq('user_id', session.user.id);
  if (existingError) throw existingError;
  const existingNames = new Set((existingIngredients || []).map(item => item.normalized_name));
  const ingredientRows = (localState.items || [])
    .filter(item => {
      const normalized = normalize(item.name);
      if (existingNames.has(normalized)) return false;
      existingNames.add(normalized);
      return true;
    })
    .map(item => ({
      user_id: session.user.id,
      name: item.name,
      normalized_name: normalize(item.name),
      quantity: item.quantity,
      measurement_unit: item.unit,
      storage_location: item.location,
      expiration_date: item.expiry || null
    }));

  if (ingredientRows.length) {
    const { error } = await client.from('ingredients').upsert(ingredientRows, {
      onConflict: 'id',
      ignoreDuplicates: false
    });
    if (error) throw error;
  }

  const { data: list, error: listError } = await client
    .from('shopping_lists')
    .select('id')
    .eq('user_id', session.user.id)
    .limit(1)
    .maybeSingle();
  if (listError) throw listError;

  if (list && localState.shopping?.length) {
    const { data: existingItems, error: existingItemsError } = await client
      .from('shopping_list_items')
      .select('name')
      .eq('shopping_list_id', list.id);
    if (existingItemsError) throw existingItemsError;
    const existingShoppingNames = new Set(
      (existingItems || []).map(item => item.name.trim().toLowerCase())
    );
    const shoppingRows = localState.shopping
      .filter(item => {
        const normalized = item.name.trim().toLowerCase();
        if (existingShoppingNames.has(normalized)) return false;
        existingShoppingNames.add(normalized);
        return true;
      })
      .map(item => ({
      shopping_list_id: list.id,
      user_id: session.user.id,
      name: item.name,
      is_purchased: !!item.done
      }));
    if (shoppingRows.length) {
      const { error } = await client.from('shopping_list_items').insert(shoppingRows);
      if (error) throw error;
    }
  }

  localStorage.setItem(MIGRATION_KEY, session.user.id);
  return { migrated: true };
}
