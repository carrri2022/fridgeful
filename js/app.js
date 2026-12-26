import { getAuthClient, getSession, signUp, signIn, resetPassword, signOut, updateProfile, deleteAccount, onAuthStateChange } from './auth.js?v=20261226-3';
import { loadIngredients, upsertIngredient, deleteIngredient, getShoppingList, addShoppingItem, updateShoppingItem, deleteShoppingItem } from './database.js?v=20261226-3';
import { migrateLocalStorageOnce } from './migration.js?v=20261226-3';
import { analyzeRecipe, categorizeRecipes, validateAiRecipe } from './recipe-engine.js?v=20261226-3';
import { normalizeIngredient } from './ingredients.js?v=20261226-3';
import { compressImage, recognizeIngredients } from './camera.js?v=20261226-3';
import { lookupProduct } from './barcode.js?v=20261226-3';

const $ = id => document.getElementById(id);
const KEY = 'fridgeful-v01';
const sample = [{name:'Eggs',quantity:6,unit:'pcs',location:'Fridge'},{name:'Cheddar cheese',quantity:200,unit:'g',location:'Fridge'},{name:'Tomatoes',quantity:3,unit:'pcs',location:'Fridge'},{name:'Rice',quantity:2,unit:'cups',location:'Pantry'},{name:'Onion',quantity:2,unit:'pcs',location:'Pantry'},{name:'Garlic',quantity:1,unit:'pcs',location:'Pantry'},{name:'Milk',quantity:1,unit:'L',location:'Fridge'}].map((x,i)=>({...x,id:'demo'+i,expiry:''}));
let state;
try { state = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
if (!state || !Array.isArray(state.items)) state = {items:sample,shopping:[],saved:[]};
state.shopping = Array.isArray(state.shopping) ? state.shopping : [];
state.saved = Array.isArray(state.saved) ? state.saved : [];
let filter='All', recipeFilter='all', selectedRecipe=null, session=null, cameraStream=null, scanResults=[];

const recipes=[{id:'omelet',name:'Tomato & Cheese Omelet',emoji:'🍳',time:15,ingredients:[{name:'eggs',quantity:2,unit:'pcs'},{name:'tomatoes',quantity:1,unit:'pcs'},{name:'cheddar cheese',quantity:30,unit:'g'}],steps:['Beat eggs in a bowl.','Chop tomato and grate cheese.','Cook eggs in a lightly oiled nonstick skillet over medium heat.','Add tomato and cheese, fold and cook until eggs are fully set.']},{id:'rice',name:'Garlic Egg Fried Rice',emoji:'🍚',time:20,ingredients:['rice','eggs','garlic','onion'],steps:['Cook rice according to package directions and cool slightly.','Chop onion and garlic. Sauté in a little oil until softened.','Add rice and stir-fry until hot.','Add beaten eggs and stir until fully cooked. Season to taste.']},{id:'soup',name:'Creamy Tomato Soup',emoji:'🍅',time:30,ingredients:['tomatoes','onion','garlic','milk'],steps:['Chop tomatoes, onion, and garlic.','Sauté onion and garlic in a pot with a little oil.','Add tomatoes and a splash of water; simmer until soft.','Blend carefully, add milk, reheat gently and season to taste.']},{id:'quesadilla',name:'Cheesy Quesadilla',emoji:'🧀',time:12,ingredients:['tortillas','cheddar cheese','tomatoes'],steps:['Place cheese and chopped tomato on a tortilla.','Top with another tortilla.','Cook in a skillet on both sides until golden and cheese is melted.']},{id:'pasta',name:'Garlic Tomato Pasta',emoji:'🍝',time:25,ingredients:['pasta','tomatoes','garlic','onion'],steps:['Cook pasta according to package directions.','Sauté chopped onion and garlic in olive oil.','Add chopped tomatoes and simmer into a sauce.','Toss with drained pasta and season.']}];

function save(){localStorage.setItem(KEY,JSON.stringify(state))}
function clean(s){return String(s).trim().toLowerCase()}
function existingNameForPrompt(item){return item?.name||'This ingredient'}
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(text,cls,fn){const b=el('button',cls,text);b.type='button';b.addEventListener('click',fn);return b}

function page(p){
  document.querySelectorAll('.page').forEach(x=>x.classList.toggle('hidden',x.id!==p));
  document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x.dataset.page===p));
  window.scrollTo(0,0);render();
}

function matches(r){return analyzeRecipe(r,state.items)}

function render(){
  const now=new Date();now.setHours(0,0,0,0);
  const soon=state.items.filter(i=>i.expiry&&((new Date(i.expiry+'T00:00:00')-now)/86400000)<=3).length;
  $('ingredientCount').textContent=state.items.length;$('expiringCount').textContent=soon;
  const categories=categorizeRecipes(recipes,state.items);
  const discoverRecipes=recipeFilter==='ready'?categories.ready:recipeFilter==='almost'?categories.almost:recipeFilter==='soon'?categories.useSoon:recipes;
  renderItems();renderRecipes('recipes',discoverRecipes);renderRecipes('homeRecipes',categories.ready.slice(0,2));renderRecipes('favorites',recipes.filter(r=>state.saved.includes(r.id)));renderShop();
}

function renderItems(){
  const box=$('inventory');box.replaceChildren();
  const q=clean($('search').value);const sort=$('inventorySort')?.value||'name';
  const arr=state.items.filter(i=>(filter==='All'||i.location===filter)&&clean(i.name).includes(q)).slice().sort((a,b)=>{
    if(sort==='expiry')return (a.expiry||'9999').localeCompare(b.expiry||'9999');
    if(sort==='added')return String(b.id).localeCompare(String(a.id));
    return a.name.localeCompare(b.name);
  });
  if(!arr.length){box.append(el('div','empty','No ingredients found. Add something delicious!'));return}
  arr.forEach(i=>{
    const c=el('div','card item'),ic=el('div','icon','🥬'),info=el('div','item-main');
    info.append(el('strong','',i.name),el('small','',`${i.quantity} ${i.unit} · ${i.location}${i.expiry?' · Expires '+i.expiry:''}`));
    const controls=el('div','row');
    controls.append(
      button('✎','chip',()=>openForm(i)),
      button('Consumed','chip',()=>removeInventoryItem(i,'consumed')),
      button('Discarded','chip',()=>removeInventoryItem(i,'discarded')),
      button('×','chip',()=>removeInventoryItem(i,'deleted'))
    );
    c.append(ic,info,controls);box.append(c);
  });
}

function renderRecipes(target,arr){
  const box=$(target);box.replaceChildren();
  if(!arr.length){box.append(el('div','empty',target==='favorites'?'Save recipes from Discover to see them here.':'No complete matches yet. Check Discover for more ideas.'));return}
  arr.slice().sort((a,b)=>matches(b).percent-matches(a).percent).forEach(r=>{
    const m=matches(r),c=el('div','card recipe'),top=el('div','top'),title=el('div');
    title.append(el('h3','',r.emoji+' '+r.name),el('p','',`⏱ ${r.time} min · ${m.score}% match`));
    const heart=button(state.saved.includes(r.id)?'♥':'♡','heart',()=>{state.saved=state.saved.includes(r.id)?state.saved.filter(x=>x!==r.id):[...state.saved,r.id];save();render()});heart.setAttribute('aria-label',state.saved.includes(r.id)?'Unsave recipe':'Save recipe');
    const missingNames=m.missing.map(item=>typeof item==='string'?item:item.name);
    top.append(title,heart);c.append(top,el('div','pill',missingNames.length?'Missing: '+missingNames.join(', '):'✓ Ready to cook'));c.append(button('View recipe →','btn secondary',()=>showRecipe(r)));box.append(c);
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

async function removeInventoryItem(item, changeType){
  const label=changeType==='deleted'?'Remove':changeType==='consumed'?'Mark consumed':'Mark discarded';
  if(!confirm(`${label}: ${item.name}?`))return;
  state.items=state.items.filter(existing=>existing.id!==item.id);save();
  if(session){
    try{
      await deleteIngredient(item.id);
      const client=await getAuthClient();
      await client.from('inventory_changes').insert({
        user_id:session.user.id,
        ingredient_id:null,
        ingredient_name:item.name,
        change_type:changeType,
        quantity:item.quantity,
        measurement_unit:item.unit,
        storage_location:item.location
      });
    }catch(error){showAuthError(error)}
  }
  render();
}

function showRecipe(r){selectedRecipe=r;const m=matches(r);$('recipeTitle').textContent=r.emoji+' '+r.name;$('recipeMeta').textContent=`${r.time} min · ${m.score}% ingredient match`;$('recipeIngredients').replaceChildren(...r.ingredients.map(i=>{const name=typeof i==='string'?i:i.name;return el('li','',`${m.found.includes(name)?'✓':'○'} ${name}${typeof i==='object'&&i.quantity?' — '+i.quantity+' '+(i.unit||''):''}`)}));$('recipeSteps').replaceChildren(...r.steps.map(s=>el('li','',s)));$('addMissing').disabled=!m.missing.length;$('recipeModal').classList.remove('hidden')}
function addShop(name){if(!state.shopping.some(s=>clean(s.name)===clean(name)))state.shopping.push({name,done:false})}
function openScan(location='Fridge'){
  $('scanTitle').textContent=`Scan ${location}`;
  $('scanStatus').textContent='';
  $('scanReview').replaceChildren();
  $('confirmScan').classList.add('hidden');
  scanResults=[];
  $('scanModal').classList.remove('hidden');
  return location;
}
function closeScan(){
  if(cameraStream){cameraStream.getTracks().forEach(track=>track.stop());cameraStream=null}
  $('cameraPreview').classList.add('hidden');$('capturePhoto').classList.add('hidden');
  $('scanModal').classList.add('hidden');
}

async function processScanBlob(blob, location){
  $('scanStatus').textContent='Processing image…';
  $('confirmScan').classList.add('hidden');
  try{
    const compressed=await compressImage(blob);
    $('scanStatus').textContent='Analyzing ingredients…';
    scanResults=await recognizeIngredients(compressed,location);
    renderScanReview();
  }catch(error){$('scanStatus').textContent=error.message||'Recognition failed.'}
}

function renderScanReview(){
  const box=$('scanReview');box.replaceChildren();
  if(!scanResults.length){$('scanStatus').textContent='No ingredients were detected. Try another photo or add items manually.';return}
  scanResults.forEach((item,index)=>{
    const card=el('div','card');
    const name=el('input','');name.value=item.name;name.maxLength=80;
    name.addEventListener('input',()=>scanResults[index].name=name.value);
    const grid=el('div','grid2');
    const quantity=el('input','');quantity.type='number';quantity.min='0.01';quantity.step='any';quantity.value=item.quantity||'';quantity.placeholder='Quantity';
    quantity.addEventListener('input',()=>scanResults[index].quantity=Number(quantity.value)||null);
    const unit=el('select','');['pcs','g','kg','oz','lb','cups','ml','L','pack'].forEach(value=>unit.append(new Option(value,value)));unit.value=item.unit;
    unit.addEventListener('change',()=>scanResults[index].unit=unit.value);
    grid.append(quantity,unit);
    const location=el('select','');['Fridge','Freezer','Pantry'].forEach(value=>location.append(new Option(value,value)));location.value=item.location;
    location.addEventListener('change',()=>scanResults[index].location=location.value);
    const remove=button('Remove','chip',()=>{scanResults.splice(index,1);renderScanReview()});
    card.append(el('strong','',item.uncertain?'Uncertain detection':'Detected ingredient'),name,grid,location,el('div','confidence',item.confidence?`Confidence: ${Math.round(item.confidence*100)}%`:'Confirm values manually'),remove);
    box.append(card);
  });
  $('scanStatus').textContent=`${scanResults.length} detected ingredient(s). Review before adding.`;
  $('confirmScan').classList.remove('hidden');
}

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
  if(session){
    $('accountEmail').textContent=session.user.email||'';
    $('displayName').value=session.user.user_metadata?.display_name||'';
    $('avatarBtn').textContent='✓ Signed in';
    $('avatarBtn').setAttribute('aria-label',`Signed in as ${session.user.email||'your account'}`);
  } else {
    $('avatarBtn').textContent='Account';
    $('avatarBtn').setAttribute('aria-label','Sign in or create account');
  }
}

document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>page(b.dataset.page)));
['addHome','addKitchen'].forEach(id=>$(id).addEventListener('click',()=>openForm()));
['cameraBtn','cameraKitchen'].forEach(id=>$(id).addEventListener('click',()=>openScan(id==='cameraKitchen'?'Pantry':'Fridge')));
['barcodeBtn','barcodeKitchen'].forEach(id=>$(id).addEventListener('click',()=>{$('barcodeStatus').textContent='';$('barcodeReview').classList.add('hidden');$('barcodeModal').classList.remove('hidden')}));
$('closeModal').onclick=()=> $('modal').classList.add('hidden');$('closeRecipe').onclick=()=> $('recipeModal').classList.add('hidden');
 $('closeScan').onclick=closeScan;$('closeBarcode').onclick=()=>$('barcodeModal').classList.add('hidden');
$('closeAccount').onclick=()=> $('accountModal').classList.add('hidden');$('avatarBtn').onclick=()=>{$('authMessage').textContent='';$('accountModal').classList.remove('hidden')};
$('search').addEventListener('input',renderItems);
$('inventorySort').addEventListener('change',renderItems);
document.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;renderItems()}));
document.querySelectorAll('[data-recipe-filter]').forEach(b=>b.addEventListener('click',()=>{recipeFilter=b.dataset.recipeFilter;document.querySelectorAll('[data-recipe-filter]').forEach(x=>x.classList.toggle('active',x===b));render()}));
$('ingredientForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const quantity=Number($('quantity').value),name=$('name').value.trim();
  if(!name||!Number.isFinite(quantity)||quantity<=0||quantity>99999)return;
  const id=$('editId').value;
  const item={id:id||((globalThis.crypto&&crypto.randomUUID)?crypto.randomUUID():String(Date.now())+Math.random()),name,quantity,unit:$('unit').value,location:$('location').value,expiry:$('expiry').value};
  if(!id){
    const duplicate=state.items.find(existing=>normalizeIngredient(existing.name)===normalizeIngredient(name));
    if(duplicate){
      const choice=prompt(`"${existingNameForPrompt(duplicate)}" is already in your kitchen. Type 1 to increase, 2 to create separately, or 3 to cancel.`,`1`);
      if(choice==='3'||choice===null)return;
      if(choice==='1'){
        duplicate.quantity=Number(duplicate.quantity)+quantity;
        if($('expiry').value&&!duplicate.expiry)duplicate.expiry=$('expiry').value;
        save();$('modal').classList.add('hidden');
        if(session){try{await upsertIngredient(duplicate)}catch(error){showAuthError(error)}await syncFromSupabase()}render();return;
      }
    }
  }
  if(id){const idx=state.items.findIndex(i=>i.id===id);if(idx>=0)state.items[idx]=item;else state.items.push(item)}else state.items.push(item);
  save();$('modal').classList.add('hidden');
  if(session){try{await upsertIngredient(item)}catch(error){showAuthError(error)}await syncFromSupabase()}render();
});
$('shopForm').addEventListener('submit',async e=>{e.preventDefault();const n=$('shopInput').value.trim();if(n){addShop(n);$('shopInput').value='';save();if(session){try{await addShoppingItem(n);await syncFromSupabase()}catch(error){showAuthError(error)}}renderShop()}});
$('addMissing').onclick=async()=>{if(!selectedRecipe)return;for(const missing of matches(selectedRecipe).missing){const name=typeof missing==='string'?missing:missing.name;addShop(name);if(session){try{await addShoppingItem(name)}catch(error){showAuthError(error)}}}save();if(session){await syncFromSupabase()}$('recipeModal').classList.add('hidden');page('shopping')};

$('openCamera').onclick=async()=>{
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('Live camera is not supported here. Choose a photo instead.');
    cameraStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});
    $('cameraPreview').srcObject=cameraStream;$('cameraPreview').classList.remove('hidden');$('capturePhoto').classList.remove('hidden');
  }catch(error){$('scanStatus').textContent=error.message||'Camera permission was denied.'}
};
$('scanFile').onchange=async e=>{
  const file=e.target.files?.[0];if(file)await processScanBlob(file,$('scanTitle').textContent.includes('Pantry')?'Pantry':'Fridge');
};
$('capturePhoto').onclick=()=>{
  const video=$('cameraPreview'),canvas=$('captureCanvas');
  canvas.width=video.videoWidth;canvas.height=video.videoHeight;
  canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
  canvas.toBlob(blob=>blob&&processScanBlob(blob,$('scanTitle').textContent.includes('Pantry')?'Pantry':'Fridge'),'image/jpeg',0.9);
};
$('confirmScan').onclick=async()=>{
  for(const item of scanResults){
    if(!item.name?.trim())continue;
    const quantity=item.quantity||1;
    const result={id:globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random(),name:item.name.trim(),quantity,unit:item.unit||'pcs',location:item.location||'Fridge',expiry:''};
    state.items.push(result);save();
    if(session){try{await upsertIngredient(result)}catch(error){showAuthError(error)}}
  }
  if(session)await syncFromSupabase();
  closeScan();render();
};

$('lookupBarcode').onclick=async()=>{
  $('barcodeStatus').textContent='Looking up product…';
  try{
    const product=await lookupProduct($('barcodeInput').value);
    if(!product.found){$('barcodeStatus').textContent='No product found. Enter the details manually.';$('barcodeReview').classList.remove('hidden');$('barcodeName').value='';$('barcodeBrand').value='';return}
    $('barcodeStatus').textContent='Product found. Review and confirm.';
    $('barcodeName').value=product.name;$('barcodeBrand').value=product.brand;
    $('barcodeReview').classList.remove('hidden');
  }catch(error){$('barcodeStatus').textContent=error.message||'Barcode lookup failed.'}
};
$('startBarcodeCamera').onclick=async()=>{
  if(!window.Html5Qrcode){$('barcodeStatus').textContent='Barcode scanner library could not load.';return}
  $('barcodeReader').classList.remove('hidden');
  const scanner=new Html5Qrcode('barcodeReader');
  try{
    await scanner.start({facingMode:'environment'}, {fps:10,qrbox:{width:250,height:150}}, async code=>{
      $('barcodeInput').value=code;$('barcodeStatus').textContent='Barcode detected.';
      await scanner.stop().catch(()=>{});$('barcodeReader').classList.add('hidden');
      $('lookupBarcode').click();
    });
  }catch(error){$('barcodeStatus').textContent=error.message||'Camera permission was denied.'}
};
$('barcodeReview').onsubmit=async e=>{
  e.preventDefault();const name=$('barcodeName').value.trim();if(!name)return;
  const item={id:globalThis.crypto?.randomUUID?.()||String(Date.now())+Math.random(),name,quantity:Number($('barcodeQuantity').value),unit:$('barcodeUnit').value,location:$('barcodeLocation').value,expiry:''};
  state.items.push(item);save();
  if(session){try{await upsertIngredient(item)}catch(error){showAuthError(error)}await syncFromSupabase()}
  $('barcodeModal').classList.add('hidden');render();page('kitchen');
};

$('assistantForm').onsubmit=async e=>{
  e.preventDefault();
  const question=$('assistantInput').value.trim();if(!question)return;
  $('assistantStatus').textContent='Thinking…';$('assistantResults').replaceChildren();
  try{
    const response=await fetch('/.netlify/functions/kitchen-assistant',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({question,inventory:state.items,preferences:state.preferences||{}})
    });
    const payload=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(payload.error||'The kitchen assistant is unavailable.');
    if(!Array.isArray(payload.recipes))throw new Error('The assistant returned an invalid response.');
    $('assistantStatus').textContent=`${payload.aiGenerated===false?'Starter suggestions':'AI suggestions'}: ${payload.recipes.length}`;
    payload.recipes.forEach(recipe=>{
      const validated=validateAiRecipe(recipe);if(!validated)return;
      const card=el('div','card recipe');
      card.append(el('h3','',validated.title),el('p','',validated.description),el('p','',`⏱ ${validated.time||'Not specified'} · AI-generated`),button('View recipe →','btn secondary',()=>showRecipe({...validated,id:'ai-'+normalizeIngredient(validated.title),emoji:'✨',time:Number(validated.time)||30})));
      $('assistantResults').append(card);
    });
  }catch(error){$('assistantStatus').textContent=error.message||'The assistant could not answer.'}
};

$('signInBtn').onclick=async()=>{try{$('authMessage').textContent='Signing in…';await signIn($('authEmail').value.trim(),$('authPassword').value);$('accountModal').classList.add('hidden')}catch(error){showAuthError(error)}};
$('signUpBtn').onclick=async()=>{try{$('authMessage').textContent='Creating account…';await signUp($('authEmail').value.trim(),$('authPassword').value,$('authName').value.trim());$('authMessage').textContent='Check your email to confirm your account.'}catch(error){showAuthError(error)}};
$('resetBtn').onclick=async()=>{try{await resetPassword($('authEmail').value.trim());$('authMessage').textContent='Password reset email sent.'}catch(error){showAuthError(error)}};
$('signOutBtn').onclick=async()=>{try{await signOut();$('accountModal').classList.add('hidden')}catch(error){showAuthError(error)}};
$('saveProfileBtn').onclick=async()=>{try{await updateProfile($('displayName').value.trim());$('authMessage').textContent='Profile saved.'}catch(error){showAuthError(error)}};
$('deleteAccountBtn').onclick=async()=>{if(!confirm('Delete your account and all Fridgeful data? This cannot be undone.'))return;try{await deleteAccount();$('authMessage').textContent='Account deleted.';await signOut();$('accountModal').classList.add('hidden')}catch(error){showAuthError(error)}};

render();initAuth();
