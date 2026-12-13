const TAB_ORDERS='Orders', TAB_MEMBERS='Members', TAB_PRODUCTS='Products';
const START_PRODUCTS=[['Original Cookie',0,'Classic chocolate chip',true],["S'more Cookie",0,'Chocolate & marshmallow',true],['Nutella Cookie',0,'Chocolate hazelnut',true],['Matcha Cookie',0,'Matcha & white chocolate',true]];
function setupStore(){
  const props=PropertiesService.getScriptProperties();
  let id=props.getProperty('SPUTIP_DB_ID'),ss=id?SpreadsheetApp.openById(id):SpreadsheetApp.create('SPUTIP BAKERY CLUB DATABASE');
  props.setProperty('SPUTIP_DB_ID',ss.getId());
  const folder=props.getProperty('SPUTIP_SLIP_FOLDER_ID')?DriveApp.getFolderById(props.getProperty('SPUTIP_SLIP_FOLDER_ID')):DriveApp.createFolder('SPUTIP Payment Slips');
  props.setProperty('SPUTIP_SLIP_FOLDER_ID',folder.getId());
  sheet_(ss,TAB_ORDERS,['Order ID','Created','Name','Phone','Instagram','Items JSON','Area','Pickup','Address','Receive Date','Note','Payment','Subtotal','Total','Slip URL','Status','Member ID','Points Awarded']);
  sheet_(ss,TAB_MEMBERS,['Member ID','Name','Instagram','Phone','Lifetime Spend','Points','Redeemed','Created']);
  const ps=sheet_(ss,TAB_PRODUCTS,['Name','Price','Description','Active']);if(ps.getLastRow()<2)START_PRODUCTS.forEach(r=>ps.appendRow(r));
  return 'Database ready: '+ss.getUrl();
}
function sheet_(ss,n,h){let s=ss.getSheetByName(n)||ss.insertSheet(n);if(!s.getLastRow())s.appendRow(h);return s;}
function db_(){const id=PropertiesService.getScriptProperties().getProperty('SPUTIP_DB_ID');if(!id)throw new Error('Run setupStore first');return SpreadsheetApp.openById(id);}
function out_(data){return ContentService.createTextOutput(JSON.stringify({ok:true,data})).setMimeType(ContentService.MimeType.JSON);}
function fail_(e){return ContentService.createTextOutput(JSON.stringify({ok:false,error:e.message||String(e)})).setMimeType(ContentService.MimeType.JSON);}
function doGet(){return out_({service:'SPUTIP API',status:'online'});}
function doPost(e){try{const q=JSON.parse(e.postData.contents||'{}');let d;
 switch(q.action){
 case 'getProducts':d=getProducts_();break;
 case 'createOrder':d=createOrder_(q);break;
 case 'lookupMember':d=lookupMember_(q.instagram,q.phone);break;
 default:throw new Error('Unknown action');
 }return out_(d);}catch(err){return fail_(err);}}
function getProducts_(){return db_().getSheetByName(TAB_PRODUCTS).getDataRange().getValues().slice(1).filter(r=>r[0]&&String(r[3]).toLowerCase()!=='false').map(r=>({name:String(r[0]),price:Number(r[1])||0,description:String(r[2]||'')}));}
function phone_(p){return String(p||'').replace(/\D/g,'');}
function memberRow_(s,ig,ph){const rows=s.getDataRange().getValues();for(let i=1;i<rows.length;i++)if(String(rows[i][2]).toLowerCase()===String(ig).toLowerCase()&&phone_(rows[i][3])===phone_(ph))return i+1;return 0;}
function member_(name,ig,ph){const s=db_().getSheetByName(TAB_MEMBERS);let r=memberRow_(s,ig,ph);if(!r){const id='SP-'+Utilities.getUuid().slice(0,8).toUpperCase();s.appendRow([id,name,ig,ph,0,0,0,new Date()]);r=s.getLastRow();}const v=s.getRange(r,1,1,8).getValues()[0];return {row:r,id:v[0],points:Number(v[5])||0};}
function createOrder_(q){
 if(!q.name||!q.phone||!q.instagram)throw new Error('กรอกชื่อ เบอร์ และ Instagram ให้ครบ');
 const dt=new Date(q.desiredDate+'T00:00:00'),min=new Date();min.setHours(0,0,0,0);min.setDate(min.getDate()+3);if(isNaN(dt)||dt<min)throw new Error('ต้องสั่งล่วงหน้าอย่างน้อย 3 วัน');
 if(!['สุพรรณบุรี','ต่างจังหวัด'].includes(q.area))throw new Error('เลือกพื้นที่รับสินค้า');
 if(q.area==='สุพรรณบุรี'&&!q.pickup)throw new Error('เลือกจุดรับสินค้า');if(q.area==='ต่างจังหวัด'&&!q.address)throw new Error('กรอกที่อยู่จัดส่ง');
 if(!['โอนเงิน','เงินสด'].includes(q.payment))throw new Error('เลือกวิธีชำระเงิน');
 const catalog=getProducts_();if(!Array.isArray(q.items)||!q.items.length)throw new Error('ไม่มีสินค้าในออเดอร์');
 let subtotal=0;const items=q.items.map(i=>{const p=catalog.find(x=>x.name===i.name),qty=Math.max(1,Math.min(99,Math.floor(Number(i.qty)||0)));if(!p||p.price<=0)throw new Error('ยังไม่ได้ตั้งราคาสินค้า '+i.name);subtotal+=p.price*qty;return {name:p.name,qty,price:p.price};});
 let slipUrl='';if(q.slipData&&q.payment==='โอนเงิน'){const m=String(q.slipData).match(/^data:image\/(png|jpeg|webp);base64,(.+)$/);if(!m)throw new Error('ไฟล์สลิปไม่ถูกต้อง');const bytes=Utilities.base64Decode(m[2]);if(bytes.length>5*1024*1024)throw new Error('สลิปใหญ่เกิน 5MB');const folder=DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('SPUTIP_SLIP_FOLDER_ID'));const file=folder.createFile(Utilities.newBlob(bytes,'image/'+m[1],'slip-'+Date.now()));slipUrl=file.getUrl();}
 const mem=member_(q.name,q.instagram,q.phone),id='ST'+Utilities.getUuid().replace(/-/g,'').slice(0,8).toUpperCase();
 db_().getSheetByName(TAB_ORDERS).appendRow([id,new Date(),q.name,q.phone,q.instagram,JSON.stringify(items),q.area,q.pickup||'',q.address||'',q.desiredDate,q.note||'',q.payment,subtotal,subtotal,slipUrl,'รอตรวจสอบ',mem.id,0]);
 return {id,total:subtotal,memberId:mem.id,status:'รอตรวจสอบ'};
}
function lookupMember_(ig,ph){const s=db_().getSheetByName(TAB_MEMBERS),r=memberRow_(s,ig,ph);if(!r)throw new Error('ไม่พบสมาชิก');const v=s.getRange(r,1,1,8).getValues()[0],p=Number(v[5])||0;return {id:v[0],instagram:v[2],points:p,needed:Math.max(0,15-p),canRedeem:p>=15};}
