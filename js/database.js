import { getAuthClient, getSession } from './auth.js';

export async function loadIngredients() {
  const client = await getAuthClient();
  if (!client) return null;
  const { data, error } = await client
    .from('ingredients')
    .select('*')
    .order('expiration_date', { ascending: true, nullsFirst: false });
  if (error) throw error;
  return data.map(item => ({
    id: item.id,
    name: item.name,
    quantity: Number(item.quantity),
    unit: item.measurement_unit,
    location: item.storage_location,
    expiry: item.expiration_date || ''
  }));
}

export async function upsertIngredient(item) {
  const client = await getAuthClient();
  const session = await getSession();
  if (!client || !session) throw new Error('Please sign in to save ingredients.');
  const payload = {
    user_id: session.user.id,
    name: item.name,
    normalized_name: item.name.trim().toLowerCase().replace(/s$/, ''),
    quantity: item.quantity,
    measurement_unit: item.unit,
    storage_location: item.location,
    expiration_date: item.expiry || null,
    last_updated: new Date().toISOString()
  };
  const isUuid = /^[0-9a-f-]{36}$/i.test(item.id);
  const query = isUuid
    ? client.from('ingredients').update(payload).eq('id', item.id)
    : client.from('ingredients').insert(payload);
  const { error } = await query;
  if (error) throw error;
}

export async function deleteIngredient(id) {
  const client = await getAuthClient();
  const { error } = await client.from('ingredients').delete().eq('id', id);
  if (error) throw error;
}

export async function getShoppingList() {
  const client = await getAuthClient();
  const session = await getSession();
  if (!client || !session) return null;
  const { data: list, error: listError } = await client
    .from('shopping_lists')
    .select('id')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle();
  if (listError) throw listError;
  if (!list) return [];
  const { data, error } = await client
    .from('shopping_list_items')
    .select('id,name,is_purchased')
    .eq('shopping_list_id', list.id)
    .order('created_at');
  if (error) throw error;
  return data.map(item => ({ id: item.id, name: item.name, done: item.is_purchased }));
}

export async function addShoppingItem(name) {
  const client = await getAuthClient();
  const session = await getSession();
  if (!client || !session) throw new Error('Please sign in to save your shopping list.');
  const { data: list, error: listError } = await client
    .from('shopping_lists')
    .select('id')
    .eq('user_id', session.user.id)
    .limit(1)
    .maybeSingle();
  if (listError) throw listError;
  if (!list) throw new Error('Shopping list is unavailable.');
  const { error } = await client.from('shopping_list_items').insert({
    shopping_list_id: list.id,
    user_id: session.user.id,
    name
  });
  if (error) throw error;
}

export async function updateShoppingItem(id, done) {
  const client = await getAuthClient();
  const { error } = await client
    .from('shopping_list_items')
    .update({ is_purchased: done })
    .eq('id', id);
  if (error) throw error;
}

export async function deleteShoppingItem(id) {
  const client = await getAuthClient();
  const { error } = await client
    .from('shopping_list_items')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
