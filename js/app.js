import { getAuthClient, getSession, signUp, signIn, resetPassword, signOut, updateProfile, deleteAccount, onAuthStateChange } from './auth.js';
import { loadIngredients, upsertIngredient, deleteIngredient, getShoppingList, addShoppingItem, updateShoppingItem, deleteShoppingItem } from './database.js';
import { migrateLocalStorageOnce } from './migration.js';

const $ = id => document.getElementById(id);
const KEY = 'fridgeful-v01';
const sample = [{name:'Eggs',quantity:6,unit:'pcs',location:'Fridge'},{name:'Cheddar cheese',quantity:200,unit:'g',location:'Fridge'},{name:'Tomatoes',quantity:3,unit:'pcs',location:'Fridge'},{name:'Rice',quantity:2,unit:'cups',location:'Pantry'},{name:'Onion',quantity:2,unit:'pcs',location:'Pantry'},{name:'Garlic',quantity:1,unit:'pcs',location:'Pantry'},{name:'Milk',quantity:1,unit:'L',location:'Fridge'}].map((x,i)=>({...x,id:'demo'+i,expiry:''}));
let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
if (!state || !Array.isArray(state.items)) state = {items:sample,shopping:[],saved:[]};
state.shopping = Array.isArray(state.shopping) ? state.shopping : [];
state.saved = Array.isArray(state.saved) ? state.saved : [];
let filter='All', selectedRecipe=null, session=null;

const recipes=[{id:'omelet',name:'Tomato & Cheese Omelet',emoji:'🍳',time:15,ingredients:['eggs','tomatoes','cheddar cheese'],steps:['Beat eggs in a bowl.','Chop tomato and grate cheese.','Cook eggs in a lightly oiled nonstick skillet over medium heat.','Add tomato and cheese, fold and cook until eggs are fully set.']},{id:'rice',name:'Garlic Egg Fried Rice',emoji:'🍚',time:20,ingredients:['rice','eggs','garlic','onion'],steps:['Cook rice according to package directions and cool slightly.','Chop onion and garlic. Sauté in a little oil until softened.','Add rice and stir-fry until hot.','Add beaten eggs and stir until fully cooked. Season to taste.']},{id:'soup',name:'Creamy Tomato Soup',emoji:'🍅',time:30,ingredients:['tomatoes','onion','garlic','milk'],steps:['Chop tomatoes, onion, and garlic.','Sauté onion and garlic in a pot with a little oil.','Add tomatoes and a splash of water; simmer until soft.','Blend carefully, add milk, reheat gently and season to taste.']},{id:'quesadilla',name:'Cheesy Quesadilla',emoji:'🧀',time:12,ingredients:['tortillas','cheddar cheese','tomatoes'],steps:['Place cheese and chopped tomato on a tortilla.','Top with another tortilla.','Cook in a skillet on both sides until golden and cheese is melted.']},{id:'pasta',name:'Garlic Tomato Pasta',emoji:'🍝',time:25,ingredients:['pasta','tomatoes','garlic','onion'],steps:['Cook pasta according to package directions.','Sauté chopped onion and garlic in olive oil.','Add chopped tomatoes and simmer into a sauce.','Toss with drained pasta and season.']}];

function save(){localStorage.setItem(KEY,JSON.stringify(state))}
function clean(s){return String(s).trim().toLowerCase()}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(text,cls,fn){const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}

function page(p){
  document.querySelectorAll('.page').forEach(x=>x.classList.toggle('hidden',x.id!==p));
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.page===p));
  window.scrollTo(0,0);render();
}

function matches(r){const have=new Set(state.items.filter(i=>Number(i.quantity)>0).map(i=>clean(i.name)));const found=r.ingredients.filter(x=>have.has(x));return {found,missing:r.ingredients.filter(x=>!have.has(x)),percent:Math.round(found.length/r.ingredients.length*100)}}

function render(){
  const now=new Date();now.setHours(0,0,0,0);
  const soon=state.items.filter(i=>i.expiry&&((new Date(i.expiry+'T00:00:00')-now)/86400000)<=3).length;
  $('ingredientCount').textContent=state.items.length;$('expiringCount').textContent=soon;
  renderItems();renderRecipes('recipes',recipes);renderRecipes('homeRecipes',recipes.filter(r=>matches(r).missing.length===0).slice(0,2));renderRecipes('favorites',recipes.filter(r=>state.saved.includes(r.id)));renderShop();
}

function renderItems(){
  const box=$('inventory');box.replaceChildren();
  const q=clean($('search').value);const arr=state.items.filter(i=>(filter==='All'||i.location===filter)&&clean(i.name).includes(q));
  if(!arr.length){box.append(el('div','empty','No ingredients found. Add something delicious!'));return}
  arr.forEach(i=>{
    const c=el('div','card item'),ic=el('div','icon','🥬'),info=el('div','item-main');
    info.append(el('strong','',i.name),el('small','',`${i.quantity} ${i.unit} · ${i.location}${i.expiry?' · Expires '+i.expiry:''}`));
    const controls=el('div','row');
    controls.append(button('✎','chip',()=>openForm(i)),button('×','chip',async()=>{if(confirm('Remove '+i.name+'?')){state.items=state.items.filter(x=>x.id!==i.id);save();if(session){try{await deleteIngredient(i.id)}catch(error){showAuthError(error)}}render()}}));
    c.append(ic,info,controls);box.append(c);
  });
}

function renderRecipes(target,arr){
  const box=$(target);box.replaceChildren();
  if(!arr.length){box.append(el('div','empty',target==='favorites'?'Save recipes from Discover to see them here.':'No complete matches yet. Check Discover for more ideas.'));return}
  arr.slice().sort((a,b)=>matches(b).percent-matches(a).percent).forEach(r=>{
    const m=matches(r),c=el('div','card recipe'),top=el('div','top'),title=el('div');
    title.append(el('h3','',r.emoji+' '+r.name),el('p','',`⏱ ${r.time} min · ${m.percent}% match`));
    const heart=button(state.saved.includes(r.id)?'♥':'♡','heart',()=>{state.saved=state.saved.includes(r.id)?state.saved.filter(x=>x!==r.id):[...state.saved,r.id];save();render()});heart.setAttribute('aria-label',state.saved.includes(r.id)?'Unsave recipe':'Save recipe');
    top.append(title,heart);c.append(top,el('div','pill',m.missing.length?'Missing: '+m.missing.join(', '):'✓ Ready to cook'));c.append(button('View recipe →','btn secondary',()=>showRecipe(r)));box.append(c);
  });
}

function renderShop(){
  const box=$('shopList');box.replaceChildren();
  if(!state.shopping.length){box.append(el('div','empty','Your shopping list is empty.'));return}
  state.shopping.forEach((s,i)=>{
    const c=el('div','card item'),label=el('label','item-main row'),check=el('input','check');check.type='checkbox';check.checked=!!s.done;
    check.addEventListener('change',async()=>{s.done=check.checked;save();if(session&&s.id){try{await updateShoppingItem(s.id,s.done)}catch(error){showAuthError(error)}}renderShop()});
    const text=el('span','',s.name);if(s.done)text.style.textDecoration='line-through';label.append(check,text);
    c.append(label,button('×','chip',async()=>{state.shopping.splice(i,1);save();if(session&&s.id){try{await deleteShoppingItem(s.id)}catch(error){showAuthError(error)}}renderShop()}));box.append(c);
  });
}

function openForm(item){
  $('ingredientForm').reset();$('editId').value=item?.id||'';$('modalTitle').textContent=item?'Edit ingredient':'Add ingredient';
  if(item){for(const k of ['name','quantity','unit','location','expiry'])$(k).value=item[k]??''}
  $('modal').classList.remove('hidden');$('name').focus();
}

function showRecipe(r){selectedRecipe=r;const m=matches(r);$('recipeTitle').textContent=r.emoji+' '+r.name;$('recipeMeta').textContent=`${r.time} min · ${m.percent}% ingredient match`;$('recipeIngredients').replaceChildren(...r.ingredients.map(i=>el('li','',`${m.found.includes(i)?'✓':'○'} ${i}`)));$('recipeSteps').replaceChildren(...r.steps.map(s=>el('li','',s)));$('addMissing').disabled=!m.missing.length;$('recipeModal').classList.remove('hidden')}
function addShop(name){if(!state.shopping.some(s=>clean(s.name)===clean(name)))state.shopping.push({name,done:false})}
function scanNotice(type){alert(type+' scanning is planned for a future version. For now, add ingredients manually.')}

function showAuthError(error){$('authMessage').textContent=error?.message||String(error)}
async function syncFromSupabase(){
  if(!session)return;
  try{
    const [items,shopping]=await Promise.all([loadIngredients(),getShoppingList()]);
    if(items)state.items=items;
    if(shopping)state.shopping=shopping;
    save();render();
  }catch(error){showAuthError(error)}
}

async function initAuth(){
  await getAuthClient();
  session=await getSession();
  if(session){
    try{await migrateLocalStorageOnce(state);await syncFromSupabase()}catch(error){showAuthError(error)}
  }
  updateAccountView();
  onAuthStateChange(async nextSession=>{
    session=nextSession;updateAccountView();
    if(session){try{await migrateLocalStorageOnce(state);await syncFromSupabase()}catch(error){showAuthError(error)}}
  });
}

function updateAccountView(){
  $('signedOutView').classList.toggle('hidden',!!session);$('signedInView').classList.toggle('hidden',!session);
  if(session){$('accountEmail').textContent=session.user.email||'';$('displayName').value=session.user.user_metadata?.display_name||'';$('avatarBtn').textContent='✓'}
  else $('avatarBtn').textContent='🌿';
}

document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>page(b.dataset.page)));
['addHome','addKitchen'].forEach(id=>$(id).addEventListener('click',()=>openForm()));
['cameraBtn','cameraKitchen'].forEach(id=>$(id).addEventListener('click',()=>scanNotice('AI camera')));
['barcodeBtn','barcodeKitchen'].forEach(id=>$(id).addEventListener('click',()=>scanNotice('Barcode')));
$('closeModal').onclick=()=> $('modal').classList.add('hidden');$('closeRecipe').onclick=()=> $('recipeModal').classList.add('hidden');
$('closeAccount').onclick=()=> $('accountModal').classList.add('hidden');$('avatarBtn').onclick=()=>{$('authMessage').textContent='';$('accountModal').classList.remove('hidden')};
$('search').addEventListener('input',renderItems);
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;renderItems()}));
$('ingredientForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const quantity=Number($('quantity').value),name=$('name').value.trim();
  if(!name||!Number.isFinite(quantity)||quantity<=0||quantity>99999)return;
  const id=$('editId').value;
  const item={id:id||((globalThis.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random()),name,quantity,unit:$('unit').value,location:$('location').value,expiry:$('expiry').value};
  if(id){const idx=state.items.findIndex(i=>i.id===id);if(idx>=0)state.items[idx]=item;else state.items.push(item)}else state.items.push(item);
  save();$('modal').classList.add('hidden');
  if(session){try{await upsertIngredient(item)}catch(error){showAuthError(error)}await syncFromSupabase()}render();
});
$('shopForm').addEventListener('submit',async e=>{e.preventDefault();const n=$('shopInput').value.trim();if(n){addShop(n);$('shopInput').value='';save();if(session){try{await addShoppingItem(n);await syncFromSupabase()}catch(error){showAuthError(error)}}renderShop()}});
$('addMissing').onclick=async()=>{if(!selectedRecipe)return;for(const name of matches(selectedRecipe).missing){addShop(name);if(session){try{await addShoppingItem(name)}catch(error){showAuthError(error)}}}save();if(session){await syncFromSupabase()}$('recipeModal').classList.add('hidden');page('shopping')};

$('signInBtn').onclick=async()=>{try{$('authMessage').textContent='Signing in…';await signIn($('authEmail').value.trim(),$('authPassword').value);$('accountModal').classList.add('hidden')}catch(error){showAuthError(error)}};
$('signUpBtn').onclick=async()=>{try{$('authMessage').textContent='Creating account…';await signUp($('authEmail').value.trim(),$('authPassword').value,$('authName').value.trim());$('authMessage').textContent='Check your email to confirm your account.'}catch(error){showAuthError(error)}};
$('resetBtn').onclick=async()=>{try{await resetPassword($('authEmail').value.trim());$('authMessage').textContent='Password reset email sent.'}catch(error){showAuthError(error)}};
$('signOutBtn').onclick=async()=>{try{await signOut();$('accountModal').classList.add('hidden')}catch(error){showAuthError(error)}};
$('saveProfileBtn').onclick=async()=>{try{await updateProfile($('displayName').value.trim());$('authMessage').textContent='Profile saved.'}catch(error){showAuthError(error)}};
$('deleteAccountBtn').onclick=async()=>{if(!confirm('Delete your account and all Fridgeful data? This cannot be undone.'))return;try{await deleteAccount();$('authMessage').textContent='Account deleted.';await signOut();$('accountModal').classList.add('hidden')}catch(error){showAuthError(error)}};

render();initAuth();
