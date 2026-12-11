import React,{useState} from 'react'
import {EditorContent,useEditor,useEditorState} from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {Button} from '@/components/ui/button'
import {Input} from '@/components/ui/input'
import {Popover,PopoverContent,PopoverTrigger} from '@/components/ui/popover'
import {Tooltip,TooltipContent,TooltipTrigger} from '@/components/ui/tooltip'
import {httpsLink,plainOpening,withoutImages} from '../rich-thread'

import {Icon} from './icon'
const EditorKit=StarterKit.configure({
 heading:{levels:[2,3]},
 link:{openOnClick:false,autolink:false,linkOnPaste:true,defaultProtocol:'https',isAllowedUri:value=>!!httpsLink(value)},
});
const extensions=[EditorKit];
const formatters=[
 ['format_bold','Bold','bold','toggleBold'],
 ['format_italic','Italic','italic','toggleItalic'],
 ['format_underlined','Underline','underline','toggleUnderline'],
 ['title','Heading','heading','toggleHeading',{level:2}],
 ['format_list_bulleted','Bulleted list','bulletList','toggleBulletList'],
 ['format_list_numbered','Numbered list','orderedList','toggleOrderedList'],
 ['format_quote','Quote','blockquote','toggleBlockquote'],
 ['code','Code','code','toggleCode'],
];
export default function RichOpeningPost({defaultValue}){
 const initial=typeof defaultValue==='string'?plainOpening(defaultValue):withoutImages(defaultValue)||plainOpening();
 const [doc,setDoc]=useState(initial),[error,setError]=useState(''),[linkOpen,setLinkOpen]=useState(false),[link,setLink]=useState(''),[linkError,setLinkError]=useState('');
 function blockFiles(evt){
   const data=evt.clipboardData||evt.dataTransfer;
   if(!data?.files?.length&&!Array.from(data?.types||[]).includes('Files'))return false;
   evt.preventDefault();setError('Chord is text-only. Attachments are not accepted.');return true;
 }
 const editor=useEditor({
  extensions,content:initial,onUpdate:({editor})=>setDoc(editor.getJSON()),
  editorProps:{
   attributes:{class:'opening-prose copy',role:'textbox','aria-label':'Opening post','aria-multiline':'true','aria-describedby':'opening-image-help'},
   handlePaste:(_view,event)=>blockFiles(event),
   handleDrop:(_view,event)=>blockFiles(event),
   transformPastedHTML:html=>{
    const pasted=document.createElement('template');
    pasted.innerHTML=html;
    pasted.content.querySelectorAll('img,svg,video,audio,picture,source,iframe,object,embed,link,style').forEach(e=>e.remove());
    return pasted.innerHTML;
   },
  },
 });
 const styles=useEditorState({editor,selector:({editor})=>Object.fromEntries(formatters.map(x=>[x[2],!!editor?.isActive(x[2])]))})||{};
 function setHref(){
  const href=httpsLink(link.trim());
  if(!href){setLinkError('Use a valid HTTPS link.');return}
  let c=editor.chain().focus().extendMarkRange('link');
  if(editor.state.selection.empty&&!editor.isActive('link'))c=c.insertContent({type:'text',text:href,marks:[{type:'link',attrs:{href}}]});
  else c=c.setLink({href});
  c.run();setLinkOpen(false);setLinkError('');
 }
 return <div className="opening-field">
  <div className="opening-label">Opening post</div>
  <div className="opening-editor">
   <div className="opening-toolbar" role="group" aria-label="Opening post formatting">
    {formatters.map(([icon,label,active,cmd,attrs])=><Tooltip key={cmd}><TooltipTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label={label} aria-pressed={!!styles[active]} disabled={!editor} onMouseDown={e=>e.preventDefault()} onClick={()=>editor.chain().focus()[cmd](attrs).run()}><Icon name={icon}/></Button></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>)}
    <Popover open={linkOpen} onOpenChange={open=>{setLinkOpen(open);if(open){setLink(editor?.getAttributes('link').href||'');setLinkError('')}}}><PopoverTrigger asChild><Button type="button" variant="ghost" size="icon" aria-label="Insert link" title="Insert link" disabled={!editor}><Icon name="link"/></Button></PopoverTrigger><PopoverContent className="pop-panel link-popover"><label>Link address<Input type="url" placeholder="https://" value={link} onChange={e=>setLink(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();setHref()}}}/></label>{linkError&&<p role="alert">{linkError}</p>}<div className="group"><Button type="button" size="sm" onClick={setHref}>Apply link</Button>{editor?.isActive('link')&&<Button type="button" variant="ghost" size="sm" onClick={()=>{editor.chain().focus().extendMarkRange('link').unsetLink().run();setLinkOpen(false)}}>Remove link</Button>}</div></PopoverContent></Popover>
   </div>
   <EditorContent editor={editor}/>
  </div>
  <input type="hidden" name="opening" value={JSON.stringify(doc)}/>
  <p id="opening-image-help" className="muted opening-help">Text and links only. Chord does not save images or files.</p>
  {error&&<p role="alert" className="opening-error">{error}</p>}
 </div>
}
