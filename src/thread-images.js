let database;
function openImages(){
 if(!database)database=new Promise((resolve,reject)=>{
  const request=indexedDB.open('dotcord-prototype-images',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('images');
  request.onsuccess=()=>resolve(request.result);
  request.onerror=()=>reject(request.error);
 }).catch(error=>{database=null;throw error});
 return database;
}
export async function clearThreadImages(){
 if(!globalThis.indexedDB)return;
 const db=await openImages();
 await new Promise((resolve,reject)=>{
  const tx=db.transaction('images','readwrite');
  tx.oncomplete=resolve;
  tx.onabort=()=>reject(tx.error||new Error('Image removal was interrupted.'));
  tx.onerror=()=>reject(tx.error||new Error('Image removal failed.'));
  tx.objectStore('images').clear();
 });
}
