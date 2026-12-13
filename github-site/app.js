// SPUTIP GitHub Pages frontend. Configure API_URL in config.js.
const CONFIG={pointsPerBaht:20,rewardPoints:15,minAdvanceDays:3,shippingFee:0};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const cart={}; let PRODUCTS=[];
const money=n=>'฿'+Number(n||0).toLocaleString('th-TH');
const API=()=>window.SPUTIP_CONFIG?.API_URL||'';
async function api(action,payload={}){
  const url=API();
  if(!url||url.includes('PASTE_YOUR')) throw new Error('ยังไม่ได้ตั้งค่า API_URL ใน config.js');
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,...payload})});
  const result=await response.json();
  if(!result.ok) throw new Error(result.error||'เกิดข้อผิดพลาดจากระบบ');
  return result.data;
}
const minD=new Date();minD.setHours(0,0,0,0);minD.setDate(minD.getDate()+3);$('#desiredDate').min=minD.toISOString().slice(0,10);
$('#year').textContent=new Date().getFullYear();
$('#menuToggle').addEventListener('click',()=>$('#mainNav').classList.toggle('open'));
$$('#mainNav a').forEach(a=>a.addEventListener('click',()=>$('#mainNav').classList.remove('open')));
function renderProducts(){
 const grid=$('#productGrid');grid.innerHTML='';
 PRODUCTS.forEach((p,i)=>{const icons=['🍪','🍫','🤎','🍵'];const el=document.createElement('article');el.className='product-card panel';
 el.innerHTML=`<div class="product-art">${icons[i%4]}</div><span class="product-tag">BAKED WITH LOVE</span><h3></h3><p></p><div class="product-bottom"><strong>${p.price>0?money(p.price):'สอบถามราคา'}</strong><button class="add-button" type="button">ADD +</button></div>`;
 el.querySelector('h3').textContent=p.name;el.querySelector('p').textContent=p.description||'';const b=el.querySelector('button');b.disabled=p.price<=0;b.addEventListener('click',()=>{cart[p.name]=(cart[p.name]||0)+1;renderCart();});grid.append(el);});
}
function renderCart(){
 const entries=Object.entries(cart).filter(x=>x[1]>0);$('#cartCount').textContent=entries.reduce((s,x)=>s+x[1],0);
 $('#orderItems').innerHTML='';if(!entries.length)$('#orderItems').innerHTML='<p class="muted">ยังไม่มีสินค้า กรุณาเลือกจากเมนูด้านบน</p>';
 entries.forEach(([name,qty])=>{const row=document.createElement('div');row.className='order-row';row.innerHTML='<b></b><input type="number" min="0" max="99">';row.querySelector('b').textContent=name;const inp=row.querySelector('input');inp.value=qty;inp.addEventListener('change',()=>{const q=Math.max(0,Math.min(99,Number(inp.value)||0));if(q)cart[name]=q;else delete cart[name];renderCart();});$('#orderItems').append(row);});
 const subtotal=entries.reduce((s,[n,q])=>s+PRODUCTS.find(p=>p.name===n).price*q,0);
 $('#summaryLines').innerHTML='';entries.forEach(([n,q])=>{const d=document.createElement('div');d.className='summary-line';d.textContent=`${n} × ${q} — ${money(PRODUCTS.find(p=>p.name===n).price*q)}`;$('#summaryLines').append(d);});
 $('#subtotal').textContent=money(subtotal);$('#shippingFee').textContent=money(entries.length?CONFIG.shippingFee:0);$('#grandTotal').textContent=money(subtotal+(entries.length?CONFIG.shippingFee:0));return {entries,subtotal};
}
function toggleLocation(){const a=$('#areaSelect').value;$('#suphanFields').classList.toggle('hidden',a!=='สุพรรณบุรี');$('#shippingFields').classList.toggle('hidden',a!=='ต่างจังหวัด');$('#pickupPoint').required=a==='สุพรรณบุรี';$('#shippingAddress').required=a==='ต่างจังหวัด';toggleOther();}
function toggleOther(){const yes=$('#pickupPoint').value==='อื่นๆ';$('#otherPlaceWrap').classList.toggle('hidden',!yes);$('#otherPlace').required=yes;}
$('#areaSelect').addEventListener('change',toggleLocation);$('#pickupPoint').addEventListener('change',toggleOther);
$$('input[name="payment"]').forEach(r=>r.addEventListener('change',()=>$('#transferFields').classList.toggle('hidden',r.value!=='โอนเงิน'||!r.checked)));
$('#slip').addEventListener('change',e=>{const f=e.target.files[0];$('#slipPreview').innerHTML='';if(f){const im=document.createElement('img');im.src=URL.createObjectURL(f);im.alt='สลิป';$('#slipPreview').append(im);}});
function readFile(f){return new Promise((resolve,reject)=>{if(!f)return resolve('');if(f.size>5*1024*1024)return reject(new Error('สลิปต้องไม่เกิน 5 MB'));const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(f);});}
$('#orderForm').addEventListener('submit',async e=>{
 e.preventDefault();const {entries}=renderCart();if(!entries.length)return alert('กรุณาเลือกสินค้า');const fd=new FormData(e.currentTarget),area=fd.get('area');
 if(!fd.get('desiredDate')||fd.get('desiredDate')<$('#desiredDate').min)return alert('ต้องสั่งล่วงหน้าอย่างน้อย 3 วัน');
 try{const slipData=await readFile($('#slip').files[0]);const data=await api('createOrder',{name:fd.get('customerName'),phone:fd.get('phone'),instagram:fd.get('instagram'),items:entries.map(([name,qty])=>({name,qty})),area,pickup:area==='สุพรรณบุรี'?($('#pickupPoint').value==='อื่นๆ'?$('#otherPlace').value:$('#pickupPoint').value):'',address:area==='ต่างจังหวัด'?fd.get('shippingAddress'):'',desiredDate:fd.get('desiredDate'),note:fd.get('note'),payment:fd.get('payment'),slipData});
 $('#orderSuccess').classList.remove('hidden');$('#orderSuccess').innerHTML=`<h3>♡ THANK YOU! ♡</h3><p>เลขออเดอร์ <b>${data.id}</b></p><p>ยอดรวม ${money(data.total)}</p><p>Member ID: ${data.memberId}</p>`;Object.keys(cart).forEach(k=>delete cart[k]);renderCart();e.target.reset();$('#slipPreview').innerHTML='';toggleLocation();
 }catch(err){alert(err.message);}
});
$('#lookupMember').addEventListener('click',async()=>{try{const m=await api('lookupMember',{instagram:$('#memberInstagram').value,phone:$('#memberPhone').value});$('#memberDisplayName').textContent=m.instagram;$('#memberIdDisplay').textContent=m.id;$('#pointsValue').textContent=m.points;$('#pointsProgress').style.width=Math.min(100,m.points/15*100)+'%';$('#pointsMessage').textContent=m.canRedeem?'แลก Original Cookie ฟรีได้แล้ว!':'อีก '+m.needed+' แต้มจะแลกคุกกี้ฟรีได้';}catch(e){alert(e.message);}});
(async()=>{try{PRODUCTS=await api('getProducts');renderProducts();renderCart();}catch(e){console.error(e);$('#productGrid').innerHTML='<p class="hint">เชื่อมต่อระบบสินค้าไม่สำเร็จ กรุณาตั้งค่า API_URL และ Deploy Apps Script</p>';}})();
