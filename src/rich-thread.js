const blocks=new Set(['paragraph','heading','blockquote','bulletList','orderedList','listItem','codeBlock','horizontalRule','hardBreak','text']);
const marks=new Set(['bold','italic','underline','strike','code','link']);
// Remove deprecated image nodes from browser snapshots without loading the stored media.
export function withoutImages(value) {
 if(Array.isArray(value))return value.filter(node=>node?.type!=='image').map(withoutImages);
 if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).filter(([key])=>key!=='images').map(([key,node])=>[key,withoutImages(node)]));
 return value;
}

export function httpsLink(value){
 try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
}

export function plainOpening(text=''){
 return {type:'doc',content:text.split('\n').map(line=>({type:'paragraph',...(line?{content:[{type:'text',text:line}]}:{})}))};
}

export function readOpening(raw){
 if(!raw||raw.length>180000)return {error:'The opening post is too large.'};
 let input;
 try{input=JSON.parse(raw)}catch{return {error:'The opening post could not be read.'}}
 if(input?.type!=='doc'||!Array.isArray(input.content))return {error:'Add an opening post.'};
 let text='';
 const links=new Set();
 function clean(node,depth){
  if(!node||typeof node!=='object'||depth>24||!blocks.has(node.type))return null;
  if(node.type==='text'){
   if(typeof node.text!=='string'||!node.text)return null;
   text+=node.text;
   const seen=new Set(),safe=[];
   for(const m of Array.isArray(node.marks)?node.marks:[]){
    if(!marks.has(m?.type)||seen.has(m.type))continue;
    if(m.type==='link'){
     const href=httpsLink(m.attrs?.href);
     if(!href)continue;
     links.add(href);safe.push({type:'link',attrs:{href}});
    }else safe.push({type:m.type});
    seen.add(m.type);
   }
   return {type:'text',text:node.text,...(safe.length?{marks:safe}:{})};
  }
  if(node.type==='hardBreak')text+='\n';
  const content=(Array.isArray(node.content)?node.content:[]).map(n=>clean(n,depth+1)).filter(Boolean);
  if(['paragraph','heading','listItem','codeBlock'].includes(node.type))text+='\n';
  const attrs=node.type==='heading'?{level:Math.max(2,Math.min(3,Number(node.attrs?.level)||2))}:node.type==='orderedList'?{start:Math.max(1,Math.min(9999,Number(node.attrs?.start)||1))}:undefined;
  return {type:node.type,...(attrs?{attrs}:{}),...(content.length?{content}:{})};
 }
 const content=input.content.map(n=>clean(n,0)).filter(Boolean);
 if(text.trim().length>4000)return {error:'Keep the opening post to 4,000 characters.'};
 if(!text.trim())return {error:'Add text to start the thread. Chord does not accept attachments.'};
 return {doc:{type:'doc',content},text:text.trim(),links:[...links].map(url=>({url}))};
}
