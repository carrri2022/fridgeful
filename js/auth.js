import { initSupabase, supabase as initialSupabase } from './supabase-client.js';

let client;
export async function getAuthClient() {
  client ||= await initSupabase();
  return client;
}

export async function getSession() {
  client ||= await initSupabase();
  if (!client) return null;
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  return data.session;
}

export async function signUp(email, password, displayName) {
  client ||= await initSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName } }
  });
  if (error) throw error;
  return data;
}

export async function signIn(email, password) {
  client ||= await initSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

export async function resetPassword(email) {
  client ||= await initSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const redirectTo = `${location.origin}/`;
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

export async function signOut() {
  client ||= await initSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const { error } = await client.auth.signOut();
  if (error) throw error;
}

export async function updateProfile(displayName) {
  client ||= await initSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const session = await getSession();
  if (!session) throw new Error('Please sign in first.');
  const { error } = await client.from('profiles').update({
    display_name: displayName,
    updated_at: new Date().toISOString()
  }).eq('id', session.user.id);
  if (error) throw error;
  const { error: authError } = await client.auth.updateUser({
    data: { display_name: displayName }
  });
  if (authError) throw authError;
}

export async function deleteAccount() {
  client ||= await initSupabase();
  if (!client) throw new Error('Supabase is not configured.');
  const { error } = await client.rpc('delete_account');
  if (error) throw error;
}

export function onAuthStateChange(callback) {
  if (!client) return () => {};
  return client.auth.onAuthStateChange((_event, session) => callback(session));
}
