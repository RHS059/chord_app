import React from 'react'
import {httpsLink} from '../rich-thread'
export function OpeningBody({doc}){
 function render(node,key){
  const children=node.content?.map(render);
  switch(node.type){
   case 'doc':return <React.Fragment key={key}>{children}</React.Fragment>;
   case 'paragraph':return <p key={key}>{children}</p>;
   case 'heading':return node.attrs?.level===3?<h3 key={key}>{children}</h3>:<h2 key={key}>{children}</h2>;
   case 'blockquote':return <blockquote key={key}>{children}</blockquote>;
   case 'bulletList':return <ul key={key}>{children}</ul>;
   case 'orderedList':return <ol key={key} start={node.attrs?.start}>{children}</ol>;
   case 'listItem':return <li key={key}>{children}</li>;
   case 'codeBlock':return <pre key={key}><code>{children}</code></pre>;
   case 'horizontalRule':return <hr key={key}/>;
   case 'hardBreak':return <br key={key}/>;
   case 'image':return null;
   case 'text':{
    let text=node.text;
    for(const mark of node.marks||[]){
     if(mark.type==='bold')text=<strong>{text}</strong>;
     if(mark.type==='italic')text=<em>{text}</em>;
     if(mark.type==='underline')text=<u>{text}</u>;
     if(mark.type==='strike')text=<s>{text}</s>;
     if(mark.type==='code')text=<code>{text}</code>;
     if(mark.type==='link'&&httpsLink(mark.attrs?.href))text=<a href={httpsLink(mark.attrs.href)} target="_blank" rel="noopener noreferrer">{text}</a>;
    }
    return <React.Fragment key={key}>{text}</React.Fragment>;
   }
   default:return null;
  }
 }
 return <div className="copy opening-prose">{render(doc,0)}</div>
}
