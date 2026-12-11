import React,{Fragment,useState,useEffect,useRef,useLayoutEffect,useId} from 'react'
import {createRoot} from 'react-dom/client'
import Markdown from 'react-markdown'
import {Button} from '@/components/ui/button'
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs'
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from '@/components/ui/dialog'
import {AlertDialog,AlertDialogAction,AlertDialogCancel,AlertDialogContent,AlertDialogDescription,AlertDialogFooter,AlertDialogHeader,AlertDialogTitle} from '@/components/ui/alert-dialog'
import {DropdownMenu,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator,DropdownMenuSub,DropdownMenuSubContent,DropdownMenuSubTrigger,DropdownMenuTrigger} from '@/components/ui/dropdown-menu'
import {Popover,PopoverAnchor,PopoverContent,PopoverTrigger} from '@/components/ui/popover'
import {Command,CommandGroup,CommandInput,CommandItem,CommandList} from '@/components/ui/command'
import {Tooltip,TooltipContent,TooltipProvider,TooltipTrigger} from '@/components/ui/tooltip'
import {Badge} from '@/components/ui/badge'
import {Avatar,AvatarFallback} from '@/components/ui/avatar'
import {ScrollArea} from '@/components/ui/scroll-area'
import {Select,SelectContent,SelectItem,SelectTrigger,SelectValue} from '@/components/ui/select'
import {Input} from '@/components/ui/input'
import {Textarea} from '@/components/ui/textarea'
import {calendarDay,threadReplies,previewFor,dayLabel,timestampFor,lastActivity,latestTimedActivity,orderThreads,avatarTint} from './ui-polish'
import {palettes} from './palettes-data'
import {APPEARANCE,MEDIA,readChoice,effective,paint} from './appearance'
const savedAppearance=()=>readChoice(k=>load(k,null),palettes);
import {OpeningBody} from './components/opening-body'
import {readOpening} from './rich-thread'
import {WorkspaceSettings,SettingsSidebar} from './components/workspace-settings'
import {searchSettings,sectionForTarget,settingSections} from './settings-index'
import {Segmented} from './components/segmented'
import {AgentStepper} from './components/agent-stepper'
import {FirstRun,EmptyState} from './components/first-run'
import {newWorkspace} from './first-run'
import {DATA,THEME,eraseBrowserData,clearThreadImages} from './local-data'
import {PRODUCT_NAME,normalizeWorkspaceBrand} from './brand'
import {normalizeThreadChannels} from './thread-channel'
import {nonSampleWorkspace,symbols,symbolNames,message} from './live-workspace'
import './theme.css'
import './workspace.css'
import './workspace-polish.css'
import './workspace-round2.css'
import './workspace-round3.css'
import './workflow-readiness.css'
import './accessibility-readiness.css'
import './ax-support.css'
import PublicWelcome from './components/public-welcome'
import {formatChordTitle,isImeKey,scrollBehavior} from './ax-support.js'
import {latestResult,reviewFor,setResultReview,needsAttention,takeOut,putBack} from './thread-flow'
import {holdOwnContent,holdOwnDraft,safetyChoices,visibleChannels} from './private-safety'

const RichOpeningPost=React.lazy(()=>import('./components/rich-thread'));
const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},store=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
const isWide=()=>matchMedia('(min-width:1160px)').matches;
const freshData=()=>newWorkspace();
const readData=(fallback=freshData())=>normalizeThreadChannels(normalizeWorkspaceBrand(nonSampleWorkspace(load(DATA,null),fallback)));
const uuid=()=>crypto.randomUUID(),time=()=>new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
const themes=[
['#253660','#645181','#B66E9B','#F39371','#D95240'],['#FFDFB8','#F98662','#C73758','#600E38','#0D0508'],['#F5F778','#9BDC03','#1D9330','#003D2A','#020A06'],['#D4FFDC','#5AF69F','#03BDB6','#2757B6','#230C4D'],['#DCD7D8','#F44F62','#382442','#111327'],['#23284F','#403D6E','#826897','#DBA29E','#F4C99E'],['#28344F','#65637A','#C1AC9A','#BDA6A3','#8E939E'],['#191614','#1B1816','#28231F','#E8CFB6']];
const forChannel=c=>c.m.flatMap(m=>[m,...(m.replies||[])]);
function collectLinks(m){let set=new Set();return [...(m.links||[]),...[...(m.text||'').matchAll(/https:\/\/[^\s<>\]\)]+/g)].map(x=>({url:x[0].replace(/[.,;!]$/,'')}))].flatMap(x=>{try{let u=new URL(x.url);if(u.protocol!=='https:'||set.has(u.href))return [];set.add(u.href);return [{...x,url:u.href,host:u.host,title:x.title||u.host+(u.pathname==='/'?'':u.pathname)}]}catch{return []}})}
import {Icon} from './components/icon'
function IconButton({icon,label,className='',...props}){return <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className={'iconbtn '+className} aria-label={label} {...props}><Icon name={icon}/></Button></TooltipTrigger><TooltipContent>{label}</TooltipContent></Tooltip>}
function Status({value}){return <Badge className={'thread-status '+(value==='Open'?'is-open':'is-closed')}>{value}</Badge>}
function PersonAvatar({person,identity}){const [n,av,kind]=person;const mark=kind?(String(n).trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase()||'A'):(av||String(n).slice(0,2).toUpperCase());return <Avatar className={'avatar '+(kind?'agent-avatar':'human-avatar')} data-tint={kind?undefined:avatarTint(identity||n)} aria-hidden="true"><AvatarFallback>{mark}</AvatarFallback></Avatar>}
function TimeStamp({post,className}){const ts=timestampFor(post);return ts.label?<time className={className} dateTime={ts.dateTime} title={ts.title} aria-label={ts.title}>{ts.label}</time>:<span className={className}/>;}
const urls=href=>{try{return new URL(href).protocol==='https:'}catch{return false}};
function MentionText({children}){return React.Children.map(children,n=>typeof n==='string'?n.split(/(@[a-z0-9-]+)/gi).map((x,i)=>x.startsWith('@')?<span className="at" key={i}>{x}</span>:x):n)}
function MessageBody({text}){return <div className="copy"><Markdown skipHtml components={{img:()=>null,p:({children})=><p><MentionText>{children}</MentionText></p>,a:({href,children})=>urls(href)?<a href={href} target="_blank" rel="noopener noreferrer">{children}</a>:<span>{children}</span>}}>{text.split(/(```[\s\S]*?```|`[^`]*`|\[[^\]]*\]\([^)]*\))/g).map((x,i)=>i%2?x:x.replace(/https:\/\/[^\s<>\])]+/g,u=>'<'+u+'>')).join('')}</Markdown></div>}
function Compose({area,placeholder,closed,people,onSend,replyTarget,onClearReply,initialDraft='',onDraft,onReportDraft}){
 const [value,setValue]=useState(initialDraft),[open,setOpen]=useState(false),[index,setIndex]=useState(0),ref=useRef(null),[cursor,setCursor]=useState(0);
 const composing=useRef(false);
 useLayoutEffect(()=>{const el=ref.current;if(!el)return;el.style.height='auto';el.style.height=Math.min(el.scrollHeight,176)+'px'},[value,closed]);
 useEffect(()=>{if(replyTarget)ref.current?.focus()},[replyTarget]);
 const listId=useId();
 const hit=value.slice(0,cursor).match(/(?:^|\s)@([a-z0-9-]*)$/i),query=hit?.[1].toLowerCase(), matches=Object.entries(people).filter(([k,v])=>query!==undefined&&(k.includes(query)||v[0].toLowerCase().includes(query)));
 function change(x,pos){setValue(x);onDraft?.(x);setCursor(pos);setIndex(0);setOpen(/(?:^|\s)@[a-z0-9-]*$/i.test(x.slice(0,pos)))}
 function choose(h){if(!hit)return;let start=cursor-hit[1].length-1,insert='@'+h+' ';const next=value.slice(0,start)+insert+value.slice(cursor);setValue(next);onDraft?.(next);setOpen(false);requestAnimationFrame(()=>{ref.current?.focus();ref.current?.setSelectionRange(start+insert.length,start+insert.length)})}
 function send(){if(!value.trim()||closed)return;if(onSend(value.trim(),replyTarget?.id)===false)return;onClearReply?.();setValue('');onDraft?.('');setOpen(false);ref.current?.focus()}
 function keys(e){if(isImeKey(e.nativeEvent,composing.current))return;if(e.key==='Escape'&&open){e.preventDefault();e.stopPropagation();setOpen(false)}else if(open&&matches.length&&['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();setIndex((index+(e.key==='ArrowDown'?1:matches.length-1))%matches.length)}else if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();if(open&&matches[index])choose(matches[index][0]);else send()}}
 return <div className="composer"><Popover open={open&&!!matches.length} onOpenChange={setOpen} modal={false}><PopoverAnchor asChild><div className="composebox">{closed?<p className="closed-note">{placeholder}</p>:<>{replyTarget&&<div className="reply-target"><span>Replying to {replyTarget.name}</span><IconButton icon="close" label="Remove reply reference" onClick={onClearReply}/></div>}<Textarea ref={ref} rows={1} maxLength={4000} className="composer-input" aria-label={placeholder} aria-describedby={listId+'-limits'} placeholder={placeholder} aria-autocomplete="list" aria-controls={open&&matches.length?listId:undefined} aria-activedescendant={open&&matches[index]?listId+'-'+matches[index][0]:undefined} value={value} onChange={e=>change(e.target.value,e.target.selectionStart)} onKeyDown={keys} onCompositionStart={()=>{composing.current=true}} onCompositionEnd={()=>{composing.current=false}}/><div className="composefoot"><div className="group"><IconButton icon="alternate_email" label="Mention someone" onClick={()=>{const p=ref.current?.selectionStart||0;const a=value.slice(0,p);const ins=a&&!/\s$/.test(a)?' @':'@';change(a+ins+value.slice(ref.current?.selectionEnd||p),p+ins.length);queueMicrotask(()=>ref.current?.focus())}}/><span className="muted composer-hint">Shift + Enter for a new line</span><span id={listId+'-limits'} className="reply-limit muted">Text and links only</span>{value.trim()&&<IconButton icon="shield" label="Report my unsent draft" onClick={()=>onReportDraft?.(()=>{setValue('');onDraft?.('');setOpen(false);onClearReply?.()})}/>}</div><Tooltip><TooltipTrigger asChild><Button className="primary iconbtn" aria-label={area==='thread'?'Send reply':'Send message'} disabled={!value.trim()} onClick={send}><Icon name="send"/></Button></TooltipTrigger><TooltipContent>{area==='thread'?'Send reply':'Send message'}</TooltipContent></Tooltip></div></>}</div></PopoverAnchor><PopoverContent align="start" side="top" className="pop-panel w-[min(360px,calc(100vw-24px))] p-0" onOpenAutoFocus={e=>e.preventDefault()} onInteractOutside={e=>{if(e.target===ref.current)e.preventDefault()}}><Command shouldFilter={false} value={matches[index]?.[0]||''}><CommandList id={listId} aria-label="Mention someone"><CommandGroup heading="Mention someone">{matches.map(([k,v])=><CommandItem key={k} id={listId+'-'+k} value={k} className="mention-opt" onPointerDown={e=>e.preventDefault()} onSelect={()=>choose(k)}><strong>{v[0]}</strong><span className="muted">@{k}{v[2]?' ('+v[2]+')':''}</span></CommandItem>)}</CommandGroup></CommandList></Command></PopoverContent></Popover></div>
}
function OpeningDisclosure({post,children}){
 const [expanded,setExpanded]=useState(false),[overflows,setOverflows]=useState(false);
 const body=useRef(null),clip=useRef(null),toggle=useRef(null),id=useId();
 useLayoutEffect(()=>{
  const node=body.current,panel=node.closest('.thread');
  const measure=()=>{
   const line=Number.parseFloat(getComputedStyle(node.querySelector('.copy')||node).lineHeight)||20;
   const panelHeight=panel?.clientHeight||window.innerHeight;
   const limit=Math.max(line,Math.floor(Math.min(line*12,panelHeight*.4)/line)*line);
   clip.current.style.setProperty('--opening-limit',limit+'px');
   setOverflows(node.getBoundingClientRect().height>limit+1);
  };
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(node);
  if(panel)observer.observe(panel);
  return ()=>observer.disconnect();
 },[post.id]);
 const collapsed=overflows&&!expanded;
 function flip(){
  const button=toggle.current;
  const scroller=button?.closest('[data-slot=scroll-area-viewport]');
  setExpanded(!expanded);
  if(expanded&&scroller)requestAnimationFrame(()=>{
   if(!button.isConnected||!scroller.isConnected)return;
   const viewport=scroller.getBoundingClientRect(),control=button.getBoundingClientRect();
   if(control.top<viewport.top||control.bottom>viewport.bottom)button.scrollIntoView({block:'nearest'});
  });
 }
 return <div className="opening-disclosure">
  <div ref={clip} id={id} className={collapsed?'opening-clip':undefined} onFocusCapture={()=>{if(collapsed)setExpanded(true)}}><div className="opening-full" ref={body}>{children}</div></div>
  {overflows&&<div className="opening-controls"><hr/><Button ref={toggle} type="button" variant="ghost" size="sm" aria-expanded={expanded} aria-controls={id} onClick={flip}>{expanded?'Show less':'Read more'}</Button><hr/></div>}
 </div>
}
function MessageRow({m,people,owner,react,edit,remove,retry,reply,root,parent,resultLabel,report}){
 const person=people[m.by]||[m.by,m.by.slice(0,2)], [n,,kind]=person,editable=m.by==='reid';
 const body=m.opening?<OpeningBody doc={m.opening}/>:<MessageBody text={m.text}/>;
 return <article className={'message '+(root?'thread-opening':'')} id={'msg-'+m.id}>
  <PersonAvatar person={person} identity={m.by}/>
  <div className="message-body">
   <div className="meta"><strong>{n}</strong>{kind&&<Badge className="chip agent-pill">Agent{(m.agentOrg||person[3])?': '+(m.agentOrg||person[3]):''}</Badge>}<TimeStamp post={m}/>{root&&<Badge className="chip opening-pip">Opening post</Badge>}{resultLabel&&<Badge className="chip result-label">Result</Badge>}{m.edited&&<span>Edited</span>}</div>
   {parent&&<a className="reply-reference" href={'#msg-'+parent.id}>Reply to {(people[parent.by]||[parent.by])[0]}</a>}
   {root?<OpeningDisclosure post={m}>{body}</OpeningDisclosure>:body}
   {m.task&&<AgentStepper task={m.task} onRetry={retry?()=>retry(m.id):undefined}/>}
   {Object.entries(m.reactions||{}).some(([,v])=>v>0)&&<div className="actions">{Object.entries(m.reactions||{}).filter(([,v])=>v>0).map(([sym,v])=><Button key={sym} size="sm" variant="ghost" className="compact reaction" aria-label={v+' '+symbolNames[symbols.indexOf(sym)]+' reactions'} aria-pressed={!!m.mine?.includes(sym)} onClick={()=>react(m.id,sym)}><Icon name={sym}/>{v}</Button>)}</div>}
  </div>
  <div className="message-toolbar" role="group" aria-label={'Actions for '+n+'’s message'}>
   <Popover><Tooltip><TooltipTrigger asChild><PopoverTrigger asChild><Button variant="ghost" size="icon" className="iconbtn" aria-label="Add reaction"><Icon name="add_reaction"/></Button></PopoverTrigger></TooltipTrigger><TooltipContent>Add reaction</TooltipContent></Tooltip><PopoverContent className="pop-panel w-auto p-2" align="end"><div className="group message-actions" aria-label="Reactions">{symbols.map((sym,i)=><IconButton key={sym} icon={sym} label={symbolNames[i]} aria-pressed={!!m.mine?.includes(sym)} onClick={()=>react(m.id,sym)}/>)}</div></PopoverContent></Popover>
   {reply&&<IconButton icon="reply" label={'Reply to '+n} onClick={()=>reply({id:m.id,name:n})}/>}
   {(editable||owner)&&<DropdownMenu><Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="iconbtn" aria-label="Message actions"><Icon name="more_horiz"/></Button></DropdownMenuTrigger></TooltipTrigger><TooltipContent>Message actions</TooltipContent></Tooltip><DropdownMenuContent align="end" className="pop-panel">{editable&&<><DropdownMenuItem onSelect={()=>edit(m)}><Icon name="edit"/>Edit message</DropdownMenuItem><DropdownMenuItem onSelect={()=>report(m)}><Icon name="shield"/>Report my post</DropdownMenuItem></>}<DropdownMenuItem onSelect={()=>remove(m)}><Icon name="delete"/>Delete message</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
  </div>
 </article>;
}
function App(){
 const [dotcordImport,setDotcordImport]=useState(null);
 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/staging/dotcord-import',{signal:abort.signal,cache:'no-store',credentials:'same-origin'})
   .then(r=>r.ok?r.json():null).then(x=>{if(x?.source==='Dotcord'&&!abort.signal.aborted)setDotcordImport(x)}).catch(()=>{});
  return()=>abort.abort();
 },[]);
 const [data,setData]=useState(readData),[choice,setChoice]=useState(savedAppearance),[osDark,setOsDark]=useState(()=>matchMedia(MEDIA).matches),[previewSetup,setPreviewSetup]=useState(null),[channel,setChannel]=useState('workspace'),[thread,setThread]=useState(null),[view,setView]=useState('messages'),[settings,setSettings]=useState(''),[settingJump,setSettingJump]=useState(null),[role,setRole]=useState('owner'),[drawer,setDrawer]=useState(false),[archives,setArchives]=useState(false),[query,setQuery]=useState(''),[debounced,setDebounced]=useState(''),[findOpen,setFindOpen]=useState(false),[linkq,setLinkq]=useState(''),[prompt,setPrompt]=useState(null),[richBusy,setRichBusy]=useState(false),[error,setError]=useState(''),[live,setLive]=useState(''),[pending,setPending]=useState(null),[offset,setOffset]=useState(50);
 const theme=effective(choice,osDark);
 useLayoutEffect(()=>{const media=matchMedia(MEDIA),sync=()=>setOsDark(media.matches);media.addEventListener("change",sync);sync();return()=>media.removeEventListener("change",sync)},[]);
 const [filter,setFilter]=useState('All'),[replyTarget,setReplyTarget]=useState(null),[settingsSection,setSettingsSection]=useState('setup'),[undo,setUndo]=useState(null);
 const drafts=useRef(new Map());
 useEffect(()=>{if(!undo)return;const id=setTimeout(()=>setUndo(null),Math.max(0,undo.until-Date.now()));return()=>clearTimeout(id)},[undo]);
 const [wide,setWide]=useState(isWide),drawerRef=useRef(null),threadRef=useRef(null);
 useEffect(()=>{const mq=matchMedia('(min-width:1160px)');const sync=()=>{setWide(mq.matches);if(mq.matches)setDrawer(false)};mq.addEventListener('change',sync);return()=>mq.removeEventListener('change',sync)},[]);
 const readerChannels=visibleChannels(data);
 const c=readerChannels.find(x=>x.id===channel)||readerChannels[0],t=c.m.find(x=>x.id===thread&&x.title),owner=role==='owner';
 const layer=!wide&&(drawer?'channels':!settings&&t?'thread':null);
 useLayoutEffect(()=>{
  if(!layer)return;
  const node=layer==='channels'?drawerRef.current:threadRef.current;
  if(!node)return;
  const opener=document.activeElement;
  const focusables=()=>Array.from(node.querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),textarea:not([disabled]),[tabindex="0"]')).filter(e=>e.getClientRects().length&&e.tabIndex>=0);
  const id=requestAnimationFrame(()=>{if(!node.contains(document.activeElement))(node.querySelector('[data-layer-close]')||node).focus({preventScroll:true})});
  function trap(e){
   if(e.key!=='Tab'||e.defaultPrevented||!node.contains(document.activeElement))return;
   const choices=focusables(),first=choices[0],last=choices.at(-1);
   if(!first){e.preventDefault();return;}
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
  node.addEventListener('keydown',trap);
  return()=>{cancelAnimationFrame(id);node.removeEventListener('keydown',trap);requestAnimationFrame(()=>{if(!document.activeElement||document.activeElement===document.body||node.contains(document.activeElement)){if(opener?.isConnected&&!opener.closest('[inert]'))opener.focus({preventScroll:true});else document.querySelector('.search-trigger')?.focus({preventScroll:true});}})};
 },[layer]);
 const localSelf=['Reid Slaughter','RS'];
 const importedAgents=Object.fromEntries((dotcordImport?.agents||[]).map(a=>[a.handle,[a.handle,'hub',a.provider,'']]));
 const people=Object.fromEntries(Object.entries({reid:localSelf,...importedAgents,...data.agents}).filter(([id])=>!data.removed?.includes(id)));
 useEffect(()=>{const onStorage=e=>{if(e.key===null||e.key===DATA)setData(readData());if(e.key===null||e.key===THEME||e.key===APPEARANCE)setChoice(savedAppearance())};window.addEventListener('storage',onStorage);return()=>window.removeEventListener('storage',onStorage)},[]);
 useLayoutEffect(()=>{paint(document.documentElement,palettes,theme)},[theme]);
 useEffect(()=>{const id=setTimeout(()=>setDebounced(query.trim().toLowerCase()),250);return()=>clearTimeout(id)},[query]);
 useEffect(()=>{const handler=e=>{if(isImeKey(e))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setSettingJump(null);setFindOpen(true)}else if(e.key==='Escape'&&!e.defaultPrevented&&!prompt&&!findOpen&&!e.target.closest?.('[data-slot=dropdown-menu-content],[data-slot=dropdown-menu-sub-content],[data-slot=popover-content],[data-slot=select-content]')){if(drawer)setDrawer(false);else if(settings)leaveSettings();else if(thread)setThread(null)}};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler)},[drawer,thread,settings,prompt,findOpen]);
 useEffect(()=>{if(!pending)return;const id=requestAnimationFrame(()=>{if(pending==='thread-end'){document.getElementById(pending)?.scrollIntoView({block:'nearest'})}else{const n=document.getElementById('msg-'+pending)||document.getElementById('marker-'+pending);n?.scrollIntoView({block:'center'});n?.classList.add('flash');if(n)setTimeout(()=>n.classList.remove('flash'),1600)}setPending(null)});return()=>cancelAnimationFrame(id)},[pending]);
 function change(fn){const next=structuredClone(readData(data));fn(next);if(!store(DATA,next))return false;setData(next);return true}
 function update(fn){return change(d=>{const target=d.channels.find(x=>x.id===c.id);if(target)fn(target,d)})}
 function onChannel(id,tid=null,markRead=true){setChannel(id);setThread(tid);setView('messages');setSettings('');setDrawer(false);setLinkq('');setOffset(50);setFilter('All');setReplyTarget(null);if(!tid||!markRead)return;change(d=>{const next=d.channels.find(x=>x.id===id);if(!next)return;const item=next.m.find(x=>x.id===tid);if(item)item.unread=0;next.unread=next.m.reduce((n,m)=>n+(m.unread||0),0);next.mention=next.m.some(m=>m.unread&&m.mention)})}
 function onThread(id){setThread(id);setReplyTarget(null);update(next=>{const item=next.m.find(x=>x.id===id);if(item)item.unread=0;next.unread=next.m.reduce((n,m)=>n+(m.unread||0),0);next.mention=next.m.some(m=>m.unread&&m.mention)})}
 function open(p){setError('');setRichBusy(false);setPrompt(p)}
 function nameError(n,d,except){return !/^[a-z0-9-]{1,40}$/.test(n)?'Use 1–40 lowercase letters, digits or hyphens.':d.channels.some(x=>x.id!==except&&x.name===n)?'That channel already exists.':''}
 function addChannel(){if(!owner)return;open({title:'Add channel',cta:'Add channel',fields:[['name','Channel name','',40]],commit:x=>{let n=x.name.trim(),err=nameError(n,data);if(err)return err;let id=uuid();if(!change(d=>d.channels.push({id,name:n,m:[]})))return 'The channel could not be saved in this browser.';onChannel(id)}})}
 function channelSettings(){open({title:'Channel options',fields:[['name','Channel name',c.name,40],['archived','Archive this channel',!!c.archived,'checkbox']],commit:x=>{let n=x.name.trim(),err=nameError(n,data,c.id);if(err)return err;update(next=>{next.name=n;next.archived=!!x.archived});if(x.archived)setArchives(true)}})}
 function startThread(){open({title:'New thread',cta:'Create thread',allowDraftReport:true,fields:[['title','Thread title','',80]],rich:true,commit:x=>{if(!x.title.trim())return 'Add a thread title.';const opening=readOpening(x.opening);if(opening.error)return opening.error;const id=uuid();if(!update(next=>next.m.push(message(id,'reid',time(),opening.text,{title:x.title.trim(),date:calendarDay(),createdAt:Date.now(),opening:opening.doc,links:opening.links,status:'Open',replies:[]}))))return 'The thread could not be saved in this browser.';setView('messages');setThread(id);setPending(id)}})}
 function sendReply(text,tid,replyTo){if(c.archived||!tid||t?.status!=='Open')return false;const saved=update(next=>{const item=next.m.find(x=>x.id===tid);if(item?.status==='Open')item.replies.push(message(uuid(),'reid',time(),text,{date:calendarDay(),createdAt:Date.now(),...(replyTo?{replyTo}:{} )}))});if(!saved){setLive('Reply was not saved. Browser storage is unavailable.');return false;}setPending('thread-end');setLive('Reply added.');return true}
 function react(id,s){update(next=>{const m=forChannel(next).find(x=>x.id===id);if(!m)return;m.reactions??={};m.mine??=[];if(m.mine.includes(s)){m.mine=m.mine.filter(x=>x!==s);m.reactions[s]--}else{m.mine.push(s);m.reactions[s]=(m.reactions[s]||0)+1}})}
 function edit(m){
  if(m.title){open({title:'Edit opening post',rich:true,richValue:m.opening||m.text,commit:x=>{const opening=readOpening(x.opening);if(opening.error)return opening.error;update(next=>{const p=forChannel(next).find(y=>y.id===m.id);if(p){p.text=opening.text;p.opening=opening.doc;p.links=opening.links;p.edited=true}})}});return;}
  open({title:'Edit message',fields:[['body','Message',m.text,'textarea']],commit:x=>{if(!x.body.trim())return 'Enter a message.';update(next=>{const p=forChannel(next).find(y=>y.id===m.id);if(p){p.text=x.body.trim();p.edited=true}})}})
 }
 function reportOwn(m){
  if(!t||m.by!=='reid'||c.archived)return;
  const channelId=c.id,threadId=t.id;
  open({title:'Report my post',description:'Hide this post from the workspace and save a local report reference. This preview does not notify a reviewer. Do not copy or attach evidence.',fields:[['category','Reason',safetyChoices[0],safetyChoices]],cta:'Hide and record',commit:({category})=>{
   let held=false;
   const saved=change(workspace=>{held=holdOwnContent(workspace,{channelId,threadId,postId:m.id,category,id:uuid(),at:Date.now(),actor:'reid'})});
   if(!saved||!held)return 'The report was not recorded. Try again.';
   if(m.id===threadId)setThread(null);
   setLive('Post hidden. Report reference saved on this browser only.')
  }});
 }
 function reportDraft(clear){
  open({title:'Report my unsent draft',description:'Discard the draft without posting it and save a local report reference. This preview does not notify a reviewer.',fields:[['category','Reason',safetyChoices[0],safetyChoices]],cta:'Discard and record',commit:({category})=>{
   let held=false;
   if(!change(workspace=>{held=holdOwnDraft(workspace,{category,id:uuid(),at:Date.now(),actor:'reid'})})||!held)return 'The report was not recorded. Your draft was not discarded.';
   clear?.();setLive('Draft discarded. Report reference saved on this browser only.')
  }});
 }
 function reportOpeningDraft(form){
  const f=new FormData(form),old=prompt;
  let richValue;
  try{richValue=JSON.parse(f.get('opening')||'null')}catch{}
  const restored={...old,richValue,fields:old.fields.map(([id,label,value,type])=>[id,label,id==='title'?(String(f.get('title')||'').slice(0,80)):value,type])};
  reportDraft(null);
  setPrompt(next=>({...next,restore:()=>setPrompt(restored)}));
 }
 function dismissPrompt(){
  if(prompt?.restore){prompt.restore();setError('');return}
  setPrompt(null);
 }
 function remove(m){
  const channelId=c.id,threadId=t?.id;
  if(!threadId)return;
  open({alert:true,title:m.title?'Delete thread?':'Delete message?',description:m.title?'The opening post and replies will leave this workspace. You can undo for 20 seconds.':'This message will leave history and search. You can undo for 20 seconds.',cta:m.title?'Delete thread':'Delete message',commit:()=>{
   let removed;const saved=update(next=>{removed=takeOut(next,threadId,m.id)});
   if(!saved||!removed){setLive('Deletion was not saved.');return}
   setUndo({channelId,tombstone:removed,until:Date.now()+20000});setLive(m.title?'Thread deleted. Undo available.':'Message deleted. Undo available.');
   if(thread===m.id)setThread(null)
  }});
 }
 function undoRemove(){
  if(!undo||Date.now()>=undo.until){setUndo(null);setLive('The undo window has ended.');return}
  let restored=false;const saved=change(next=>{restored=putBack(next.channels.find(c=>c.id===undo.channelId),undo.tombstone)});
  if(!saved){setLive('Restore was not saved. Try again.');return}
  setUndo(null);setLive(restored?'Restored.':'The original thread is no longer available.');
  if(restored&&undo.tombstone.kind==='thread')onChannel(undo.channelId,undo.tombstone.threadId,false)
 }
 function renameThread(){
  if(!t||c.archived||(!owner&&t.by!=='reid'))return;
  open({title:'Rename thread',fields:[['title','Thread title',t.title,80]],commit:({title})=>{
   const nextTitle=title.trim();if(!nextTitle)return 'Enter a title.';
   if(!update(next=>{const item=next.m.find(x=>x.id===t.id);if(item)item.title=nextTitle}))return 'The new title could not be saved.';
   setLive('Thread renamed.')
  }});
 }
 function togglePin(){
  if(!t||c.archived||(!owner&&t.by!=='reid'))return;
  const pinned=!t.pinned;
  if(!update(next=>{const item=next.m.find(x=>x.id===t.id);if(item)item.pinned=pinned})){setLive('The pin change was not saved.');return}
  setLive(pinned?'Thread pinned.':'Thread unpinned.')
 }
 function decideResult(verdict){
  const post=latestResult(t); if(!post||c.archived||(!owner&&(post.requestedReviewer??t.by)!=='reid'))return;
  let recorded=false;
  const saved=update(next=>{const item=next.m.find(m=>m.id===t.id);if(item)recorded=setResultReview(item,post.id,verdict,people.reid?.[0]||localSelf[0],Date.now())});
  if(!saved||!recorded){setLive('The decision was not saved.');return}
  setLive(verdict==='accepted'?'Result accepted.':'Changes requested.');
 }
 function flip(){if(!t||c.archived)return;if(t.status==='Open'){update(next=>{const item=next.m.find(m=>m.id===t.id);if(item?.status==='Open'){item.status='Closed';item.closedAt=time();item.closedDate=calendarDay();item.updatedAt=new Date().toISOString();item.closedBy=(people.reid||localSelf)[0];(item.statusHistory??=[]).push({state:'Closed',by:'Reid',time:item.closedAt})}});setLive('Thread closed.')}else{update(next=>{const item=next.m.find(m=>m.id===t.id);if(item?.status==='Closed'){item.status='Open';item.updatedAt=new Date().toISOString();(item.statusHistory??=[]).push({state:'Open',by:'Reid',time:time()})}});setLive('Thread reopened.')}}
 function agent(id){if(!owner)return;const a=people[id];open({title:a?'Edit agent':'Add agent',fields:[['name','Display name',a?.[0]||'',80],['handle','Handle',id||'',40],['organization','Organization',a?.[3]||'',80],['type','Provider or runtime',a?.[2]||'Other',['Dot','Grokbot','Claude','Other']]],commit:x=>{if(!x.name.trim()||!x.organization.trim())return 'Enter a display name and organization.';if(!/^[a-z0-9-]{1,40}$/.test(x.handle))return 'Use lowercase letters, digits or hyphens.';if(x.handle!==id&&people[x.handle])return 'That handle already exists.';change(d=>{d.agents??={};if(id&&id!==x.handle)(d.removed??=[]).push(id);d.agents[x.handle]=[x.name.trim(),'hub',x.type,x.organization.trim()]})}})}
 const searchGroups={Channels:[],Threads:[],Messages:[],Links:[]};
 if(debounced.length>=2)for(const c of readerChannels.filter(c=>!c.archived)){const q=debounced,add=(g,title,sub,tid,id)=>searchGroups[g].push({title,sub,cid:c.id,tid,id});if(c.name.includes(q))add('Channels','# '+c.name,'Channel'); for(const m of c.m){if(m.title?.toLowerCase().includes(q))add('Threads',m.title,'#'+c.name,m.id); for(const p of [m,...(m.replies||[])]){const tid=m.title?m.id:null,at=p.text.toLowerCase().indexOf(q);if(at>=0){const start=Math.max(0,at-20);add('Messages',p.text.slice(start,start+100),'#'+c.name,tid,p.id)}for(const l of collectLinks(p))if([l.title,l.url,l.content].some(x=>String(x||'').toLowerCase().includes(q)))add('Links',l.title,'#'+c.name,tid,p.id)}}}
 const channelLinks=forChannel(c).flatMap(m=>collectLinks(m).map(l=>({...l,m}))).reverse().filter(x=>[x.title,x.url,x.content].some(s=>String(s||'').toLowerCase().includes(linkq.trim().toLowerCase())));
 const replies=t?threadReplies(t):[],filtered=orderThreads(c.m.filter(item=>filter==='All'||item.status===filter));
 const attention=readerChannels.filter(ch=>!ch.archived).flatMap(ch=>orderThreads(ch.m).map(post=>({channel:ch,post,reasons:needsAttention(post,'reid')})).filter(item=>item.reasons.length));
 const result=latestResult(t),decision=reviewFor(t);
 const availableSettings=settingSections.filter(s=>owner||!s[3]);
 const currentSetting=availableSettings.some(s=>s[0]===settingsSection)?settingsSection:'setup';
 const setupVisible=Boolean(previewSetup||(!dotcordImport&&(data.setupStep!==undefined&&!data.setupComplete)));
 const settingsTitle=availableSettings.find(s=>s[0]===currentSetting)?.[1];
 useEffect(()=>{document.title=formatChordTitle({setup:setupVisible,settings:settings?settingsTitle:null,channel:c.name,product:PRODUCT_NAME})},[setupVisible,settings,settingsTitle,c.name]);
 const row=(m,root=false)=><MessageRow key={m.id} root={root} parent={m.replyTo?[t,...replies].find(r=>r?.id===m.replyTo):null} resultLabel={result?.id===m.id} m={m} people={people} owner={owner} react={react} edit={edit} remove={remove} report={reportOwn} reply={!root&&!c.archived&&t?.status==='Open'?setReplyTarget:undefined}/>;
 const [appearanceError,setAppearanceError]=useState('');
 const saveAppearance=(next,label)=>{setChoice(next);const saved=store(APPEARANCE,next);setAppearanceError(saved?'':'Appearance changed for this tab only. Browser storage is unavailable.');setLive(saved?label+' selected.':'Appearance changed for this tab only.')};
 const palette=name=>saveAppearance(name==='Lantern Paper'?{...choice,mode:'light'}:{mode:'dark',dark:name},name);
 const setMode=mode=>saveAppearance({...choice,mode},mode+' mode');
 const keyHint=/Mac|iPhone|iPad/i.test(navigator.platform)?'⌘ K':'Ctrl K';
 const searchLabel=settings?'Search Settings':'Search '+PRODUCT_NAME;
 const settingsResults=settings&&debounced.length>=2?searchSettings(debounced,owner,people):[];
 const bestSetting=settingsResults[0]?.id,bestSection=settingsResults[0]?.sectionId;
 const matchIsClear=settingsResults.length===1||(settingsResults[0]?.score||0)>(settingsResults[1]?.score||0);
 useEffect(()=>{
   if(!settings||!findOpen||!bestSetting||!matchIsClear)return;
   if(bestSection&&bestSection!==currentSetting)setSettingsSection(bestSection);
   const target=document.getElementById('setting-'+bestSetting);
   target?.scrollIntoView({block:'start',behavior:'instant'});
 },[settings,findOpen,bestSetting,bestSection,matchIsClear,currentSetting]);
 useEffect(()=>{
   if(!settingJump||!settings)return;
   const raf=requestAnimationFrame(()=>{
     const target=document.getElementById('setting-'+settingJump.id);
     if(!target)return;
     target.scrollIntoView({block:'start',behavior:scrollBehavior(matchMedia('(prefers-reduced-motion: reduce)').matches)});
     (target.classList.contains('setting-section')?target.querySelector('h2')||target:target).focus({preventScroll:true});
     if(settingJump.highlight){target.classList.add('setting-hit');setTimeout(()=>target.classList.remove('setting-hit'),1700);}
   });
   return()=>cancelAnimationFrame(raf);
 },[settings,settingJump]);
 function jump(id,highlight=false){setSettingsSection(sectionForTarget(id));setSettingJump({id,highlight});}
 function pickSetting(result){setFindOpen(false);setQuery('');setDebounced('');jump(result.id,true);}
 function leaveSettings(){setDrawer(false);setSettings('');requestAnimationFrame(()=>document.querySelector(isWide()?'.member-menu':'.main .mobile')?.focus({preventScroll:true}));}
 function showSettings(section='setup'){setDrawer(false);setSettings('workspace-settings');setSettingsSection(section);setSettingJump(null);}
 function erase(){open({title:'Erase browser data?',description:'This clears all Chord messages, uploaded images, profiles, and preferences stored in this browser. Close other Chord tabs first. Any exported files and your ChatGPT account are unchanged.',cta:'Erase browser data',async:true,commit:async()=>{await eraseBrowserData();drafts.current.clear();setUndo(null);setData(freshData());setChannel('workspace');setThread(null);setChoice(savedAppearance());setAppearanceError('');setSettings('');setLive('Saved Chord browser data erased.');}})}
 function clearOldImages(){
  open({title:'Clear old images?',description:'Remove image files saved by earlier prototypes in this browser. Threads and messages stay.',cta:'Clear old images',async:true,commit:async()=>{try{await clearThreadImages();setLive('Old images cleared.')}catch{return 'Could not clear old images. Close other Chord tabs and try again.'}}})
 }
 if(setupVisible)return <FirstRun choice={choice} setMode={setMode} appearanceError={appearanceError} data={previewSetup||data} preview={!!previewSetup} change={previewSetup?fn=>{setPreviewSetup(current=>{const next=structuredClone(current);fn(next);return next});return true}:change} finish={previewSetup?()=>{setPreviewSetup(null);return true}:()=>change(d=>{d.setupComplete=true})} openSample={previewSetup?()=>setPreviewSetup(null):undefined}/>;
 return <TooltipProvider delayDuration={250}>{!layer&&!prompt&&!findOpen&&<a href="#app-main-title" className="app-skip" onClick={e=>{const target=document.getElementById('app-main-title');if(target){e.preventDefault();target.focus()}}}>Skip to content</a>}<div className={'shell '+(!settings&&(t||(wide&&c.m.length>0))?'threaded ':'')+(drawer?'sidebar-open ':'')+(settings?'settings-shell ':'')+(theme==='Lantern Ink'?'lantern-ink':theme==='Indigo hour'?'texture-lines':theme==='Lantern dusk'?'texture-dots':'')}>
 <div className="drawer-region" ref={drawerRef} role={layer==='channels'?'dialog':undefined} aria-modal={layer==='channels'?true:undefined} aria-label={layer==='channels'?'Workspace channels':undefined} tabIndex={layer==='channels'?-1:undefined} inert={layer==='thread'||undefined}>
 <aside className="side"><div className="side-head"><Button variant="ghost" className="workspace-home" aria-label={data.name+' home'} title={data.name+' home'} onClick={()=>onChannel(data.channels[0].id)}><svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path stroke="currentColor" strokeWidth="1.7" d="M2 2h14v14H2zm6 6h14v14H8z"/><path fill="currentColor" d="M8 8h8v8H8z"/></svg><strong>{data.name}</strong></Button>{layer==='channels'&&<IconButton icon="close_menu" label="Close channels" data-layer-close="" onClick={()=>setDrawer(false)}/>}</div>
 {settings?<SettingsSidebar owner={owner} active={currentSetting} onSelect={id=>{setDrawer(false);jump(id)}} onBack={leaveSettings}/>:<nav aria-label="Channels" onKeyDown={e=>{if(!['ArrowDown','ArrowUp'].includes(e.key)||!e.target.matches('.channel'))return;e.preventDefault();const a=[...e.currentTarget.querySelectorAll('.channel')];a[(a.indexOf(e.target)+(e.key==='ArrowDown'?1:a.length-1))%a.length]?.focus()}}>
 <div className="nav-heading">Channels {owner&&<IconButton icon="add" label="Add channel" onClick={addChannel}/>}</div>
 {readerChannels.filter(x=>!x.archived||archives).map(x=><Button variant="ghost" className={'channel justify-start '+(x.m.some(item=>item.unread)?'has-unread':'')} key={x.id} aria-current={x.id===c.id&&!settings?'page':undefined} onClick={()=>onChannel(x.id)}><Icon name={x.archived?'inventory_2':'tag'}/>{x.name}{x.m.some(item=>item.unread)&&<Badge className={'count '+(x.m.some(item=>item.unread&&item.mention)?'mention':'')} aria-label={x.m.filter(item=>item.unread).length+(x.m.filter(item=>item.unread).length===1?' unread thread':' unread threads')+(x.m.some(item=>item.unread&&item.mention)?', includes a mention':'')}>{x.m.some(item=>item.unread&&item.mention)?'@ ':''}{x.m.filter(item=>item.unread).length}</Badge>}</Button>)}
 {data.channels.some(x=>x.archived)&&<Button variant="ghost" onClick={()=>{if(archives&&c.archived){const dest=data.channels.find(x=>!x.archived);if(dest)onChannel(dest.id)}setArchives(!archives)}}>{archives?'Hide archived':'Show archived'}</Button>}
 </nav>}<div className="side-foot"><DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" className="member-menu"><span className="presence-avatar"><PersonAvatar person={people.reid||localSelf}/></span><span className="member-id">{(people.reid||localSelf)[0]}<small>Local workspace</small></span><span className="sr-only">Account menu</span><Icon name="chevrons_up_down"/></Button></DropdownMenuTrigger><DropdownMenuContent align="start" side="top" className="pop-panel"><DropdownMenuItem onSelect={()=>showSettings()}><Icon name="settings"/>Settings</DropdownMenuItem><DropdownMenuItem onSelect={()=>showSettings('privacy')}><Icon name="verified_user"/>Privacy &amp; data</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></aside></div>
 <main className="main" aria-labelledby="app-main-title" inert={layer?true:undefined}><header className="top"><div className="group"><h1 id="app-main-title" tabIndex={-1}>{settings?'Settings':<><span className="channel-hash" aria-hidden="true">#</span>{c.name}</>}</h1>{!settings&&c.topic&&<span className="channel-topic">{c.topic}</span>}</div><Button variant="outline" className="search-trigger" onClick={()=>{setSettingJump(null);setFindOpen(true)}} aria-label={!wide?searchLabel:undefined} aria-keyshortcuts="Control+K Meta+K"><Icon name="search"/><span className="search-placeholder">{searchLabel}</span><kbd aria-hidden="true">{keyHint}</kbd></Button><div className="group top-actions"><IconButton className="mobile" icon="menu" label="Toggle channels" onClick={()=>setDrawer(!drawer)} aria-expanded={drawer}/>{settings&&<IconButton icon="close" label="Close settings" onClick={leaveSettings}/>}{!settings&&!c.archived&&c.m.length>0&&<Button variant="outline" className="primary new-thread-button" aria-label="New thread" onClick={startThread}><Icon name="add_comment"/><span className="newtext">New thread</span></Button>}{!settings&&owner&&<IconButton icon="more_horiz" label="Channel options" onClick={channelSettings}/>}</div></header>
 {settings?<ScrollArea className="hscroll settings-scroll"><WorkspaceSettings dotcordImport={dotcordImport} active={currentSetting} choice={choice} setMode={setMode} appearanceError={appearanceError} data={data} theme={theme} palette={palette} gradients={themes} people={people} owner={owner} role={role} setRole={setRole} change={change} open={open} agent={agent} onErase={erase} onClearImages={clearOldImages} onSetupPreview={()=>setPreviewSetup(newWorkspace())} jump={jump} IconButton={IconButton}/></ScrollArea>:<Tabs value={view} onValueChange={x=>{setView(x);if(x==='links')setLinkq('')}} className="main-tabs"><TabsList className="tabs" aria-label="Channel view"><TabsTrigger className="tab" value="messages">Threads</TabsTrigger><TabsTrigger className="tab" value="needs">Needs me{attention.length>0&&<span className="attention-count">{attention.length}</span>}</TabsTrigger><TabsTrigger className="tab" value="links">Links</TabsTrigger></TabsList>
 <TabsContent className="tabcontent thread-list-surface" value="messages">
   <ScrollArea className="hscroll">
     <div className="inner thread-index">
       {c.m.length>0&&<div className="thread-filters"><Segmented label="Filter threads" hideLabel value={filter} onChange={option=>{setFilter(option);setOffset(50)}} options={['All','Open','Closed'].map(key=>({value:key,label:key,count:key==='All'?c.m.length:c.m.filter(t=>t.status===key).length}))}/></div>}
       {filtered.length>offset&&<Button variant="outline" size="sm" onClick={()=>setOffset(offset+50)}>Load older threads</Button>}
       {filtered.length?<><ul className="thread-list" aria-label="Channel threads">
         {filtered.slice(0,offset).map(m=><li key={m.id}>
           <Tooltip><TooltipTrigger asChild><Button variant="ghost" id={'marker-'+m.id} className={'card '+(thread===m.id?'active':'')} aria-current={thread===m.id?'true':undefined} aria-expanded={thread===m.id} onClick={()=>onThread(m.id)}>
             <PersonAvatar identity={m.by} person={people[m.by]||[m.by,m.by.slice(0,2)]}/>
             <span className="grow"><strong className="card-title"><span className="card-title-text">{m.title}</span>{Boolean(m.unread)&&<span className="response-indicator" title={m.replies.length?'Unread response':'Unread thread'}><span className="sr-only">{m.replies.length?'Unread response':'Unread thread'}</span></span>}{m.pinned&&<span className="thread-pin" title="Pinned thread" aria-label="Pinned thread"><Icon name="push_pin"/></span>}</strong>
             <span className="card-preview">{(people[lastActivity(m).by]||[lastActivity(m).by])[0]}: {previewFor(m)}</span></span>
             <small className="card-replies">{m.replies.length} {m.replies.length===1?'reply':'replies'}</small><TimeStamp post={latestTimedActivity(m)} className="card-time"/><Status value={m.status}/>
           </Button></TooltipTrigger><TooltipContent>{'Last activity: '+(timestampFor(latestTimedActivity(m)).title||'Not recorded')}</TooltipContent></Tooltip>
         </li>)}
       </ul></>:<EmptyState variant={filter==='All'&&!c.archived?'first-thread':undefined} title={filter==='All'?(c.archived?'No threads':'Start your first thread'):'No '+filter.toLowerCase()+' threads'} description={c.archived?'This channel is archived.':filter==='All'?'Post a brief and mention an agent to get started.':'Change the filter to see the rest of this channel.'} action={filter==='All'?(c.archived?undefined:startThread):()=>setFilter('All')} actionLabel={filter==='All'?'New thread':'Show all threads'}/>}
     </div>
   </ScrollArea>
 </TabsContent>
 <TabsContent className="tabcontent" value="needs"><ScrollArea className="hscroll"><div className="inner attention-index">
  {attention.length?<ul className="attention-list" aria-label="Threads that need me">{attention.map(({channel,post,reasons})=><li key={channel.id+':'+post.id}><Button variant="ghost" onClick={()=>onChannel(channel.id,post.id)}><span><strong>{post.title}</strong><small>#{channel.name}</small></span><span className="attention-reasons">{reasons.map(reason=><Badge className="chip" key={reason}>{reason}</Badge>)}</span></Button></li>)}</ul>:<EmptyState icon="check_circle" title="Nothing needs your attention" description="Unread mentions, blockers assigned to you, and results to review appear here."/>}
 </div></ScrollArea></TabsContent>
 <TabsContent className="tabcontent" value="links"><ScrollArea className="hscroll"><div className="inner channel-links"><div className="filters"><Input type="search" className="field max-w-sm" aria-label="Search shared links" placeholder="Search shared links" value={linkq} onChange={e=>setLinkq(e.target.value)}/></div><div className="links">{channelLinks.map((x,i)=><a key={x.m.id+':'+i} href={x.url} target="_blank" rel="noopener noreferrer"><Icon name="link"/><span><strong>{x.title}</strong><small className="meta-pair"><span>{x.host}</span><span>{(people[x.m.by]||[x.m.by])[0]}</span><span>{x.m.time}</span></small></span><Icon name="open_in_new"/></a>)}{!channelLinks.length&&<EmptyState icon="link" title={linkq.trim()?'No matching links':'No shared links yet'} description={linkq.trim()?'Try another search.':'Links posted in this channel’s threads appear here.'} action={linkq.trim()?()=>setLinkq(''):undefined} actionLabel="Clear search"/>}</div></div></ScrollArea></TabsContent></Tabs>}
 </main>
 {!settings&&!t&&wide&&c.m.length>0&&<aside className="thread empty-thread-panel" aria-label="Thread panel"><EmptyState icon="forum" title="No thread selected" description="Choose a thread to see its brief, replies, and progress."/></aside>}
 {!settings&&t&&<aside className="thread" ref={threadRef} role={layer==='thread'?'dialog':undefined} aria-modal={layer==='thread'?true:undefined} aria-label={layer==='thread'?t.title:'Thread panel'} tabIndex={layer==='thread'?-1:undefined} inert={layer==='channels'||undefined}><header className="thread-top">
   <div className="thread-heading">
     <h2 title={t.title}>{t.title}</h2>
     <div className="group thread-header-actions">
       <DropdownMenu><Tooltip><TooltipTrigger asChild><DropdownMenuTrigger asChild><Button type="button" variant="ghost" size="icon" className="iconbtn" aria-label="Thread actions"><Icon name="more_horiz"/></Button></DropdownMenuTrigger></TooltipTrigger><TooltipContent>Thread actions</TooltipContent></Tooltip>
         <DropdownMenuContent align="end" className="pop-panel thread-menu">
           <DropdownMenuItem disabled={c.archived} onSelect={flip}><Icon name={t.status==='Open'?'lock':'lock_open'}/>{t.status==='Open'?'Close thread':'Reopen thread'}</DropdownMenuItem>
           {!c.archived&&(owner||t.by==='reid')&&<><DropdownMenuItem onSelect={renameThread}><Icon name="edit"/>Rename thread</DropdownMenuItem><DropdownMenuItem onSelect={togglePin}><Icon name="push_pin"/>{t.pinned?'Unpin thread':'Pin thread'}</DropdownMenuItem></>}

         </DropdownMenuContent>
       </DropdownMenu>
       <IconButton icon="close" label="Close thread panel" data-layer-close="" onClick={()=>setThread(null)}/>
     </div>
   </div>
   {t.status==='Closed'&&<div className="thread-info"><Status value={t.status}/></div>}
 </header><ScrollArea className="hscroll thread-scroll"><div className="inner">
 <div className="day date-divider">{dayLabel(t.date||t.day)}</div>
 {row(t,true)}
 {replies.length>0&&<div className="day reply-divider">{replies.length} {replies.length===1?'reply':'replies'}</div>}
 {replies.map((r,i)=><Fragment key={r.id}>{r.date&&r.date!==(i?replies[i-1].date:t.date)&&<div className="day date-divider">{dayLabel(r.date)}</div>}{row(r)}{r.id===result?.id&&<div className="result-review" aria-label="Result review">
  {decision?<span>{decision.verdict==='accepted'?'Accepted':'Changes requested'} by {decision.actor} <TimeStamp post={{createdAt:decision.at}}/></span>:<span>Awaiting review</span>}
  {!c.archived&&(owner||(r.requestedReviewer??t.by)==='reid')&&<div className="group"><Button variant="outline" disabled={decision?.verdict==='changes_requested'} onClick={()=>decideResult('changes_requested')}>Request changes</Button><Button className="primary" disabled={decision?.verdict==='accepted'} onClick={()=>decideResult('accepted')}>Accept result</Button></div>}
 </div>}</Fragment>)}{t.status==='Closed'&&t.closedAt&&<div className="day">Closed by {t.closedBy} at {t.closedAt}</div>}<span id="thread-end"/></div></ScrollArea><Compose key={'thread-'+t.id} area="thread" placeholder={c.archived?'This channel is archived.':t.status==='Closed'?'Reopen this thread to reply.':'Reply to this thread'} closed={c.archived||t.status==='Closed'} people={people} onSend={(x,ref)=>sendReply(x,t.id,ref)} replyTarget={replyTarget} onClearReply={()=>setReplyTarget(null)} initialDraft={drafts.current.get(t.id)||''} onDraft={value=>value?drafts.current.set(t.id,value):drafts.current.delete(t.id)} onReportDraft={reportDraft}/></aside>}
 <button tabIndex={-1} type="button" aria-label="Dismiss overlay" className="scrim" onClick={()=>drawer?setDrawer(false):setThread(null)}/>
 </div>
 <Dialog open={findOpen} onOpenChange={x=>{setFindOpen(x);if(!x){setQuery('');setDebounced('')}}}><DialogContent className="command-panel p-0" showCloseButton={false} onCloseAutoFocus={e=>{e.preventDefault();if(!settings||!settingJump)requestAnimationFrame(()=>{const threadClose=document.querySelector('.thread[aria-modal=true] [data-layer-close]');(threadClose||document.querySelector('.search-trigger'))?.focus({preventScroll:true})})}}><DialogHeader className="sr"><DialogTitle>{searchLabel}</DialogTitle><DialogDescription>{settings?'Find a setting and jump to its control.':'Find channels, threads, messages and shared links.'}</DialogDescription></DialogHeader><Command shouldFilter={false}><CommandInput aria-label={searchLabel} placeholder={searchLabel} value={query} onValueChange={setQuery}/><CommandList>{debounced.length<2?<CommandItem disabled value="search-guidance" className="p-4 muted">Type at least 2 characters.</CommandItem>:settings?<>{settingsResults.length===0&&<CommandItem disabled value="empty-settings" className="p-4 muted">No matching settings.</CommandItem>}{settingsResults.length>0&&<CommandGroup heading="Settings">{settingsResults.map(x=><CommandItem key={x.id} value={x.id} onSelect={()=>pickSetting(x)}><div><strong>{x.label}</strong>{x.section!==x.label&&<div className="muted">{x.section}</div>}</div></CommandItem>)}</CommandGroup>}</>:<>{!Object.values(searchGroups).some(items=>items.length)&&<CommandItem disabled value="empty-search" className="p-4 muted">No results.</CommandItem>}{Object.entries(searchGroups).filter(([,arr])=>arr.length).map(([g,arr])=><CommandGroup heading={g} key={g}>{arr.slice(0,20).map((x,i)=><CommandItem key={i} value={g+i} onSelect={()=>{setFindOpen(false);setQuery('');setDebounced('');onChannel(x.cid,x.tid);if(x.id)setPending(x.id)}}><div><strong>{x.title}</strong><div className="muted">{x.sub}</div></div></CommandItem>)}</CommandGroup>)}</>}</CommandList></Command></DialogContent></Dialog>
 {prompt?.alert?<AlertDialog open onOpenChange={x=>{if(!x)setPrompt(null)}}><AlertDialogContent className="prompt-panel"><AlertDialogHeader><AlertDialogTitle>{prompt.title}</AlertDialogTitle><AlertDialogDescription>{prompt.description}</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter className="dialog-actions"><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction className="primary" onClick={()=>prompt.commit?.()}>{prompt.cta}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>:<Dialog open={!!prompt} onOpenChange={x=>{if(!x)dismissPrompt()}}>{prompt&&<DialogContent className={'prompt-panel '+(prompt.rich?'rich-prompt':'')}><DialogHeader><DialogTitle>{prompt.title}</DialogTitle><DialogDescription className={prompt.description?'':'sr'}>{prompt.description||'Set values and confirm.'}</DialogDescription></DialogHeader><form onSubmit={async e=>{e.preventDefault();if(richBusy)return;const f=Object.fromEntries(new FormData(e.currentTarget));if(prompt.async)setRichBusy(true);try{const err=await prompt.commit?.(f);if(err)setError(err);else setPrompt(null)}catch{setError('Could not erase all browser data. Close other Chord tabs and try again.')}finally{if(prompt.async)setRichBusy(false)}}}>{prompt.fields?.map(([n,l,v,k])=><label key={n}>{k!=='checkbox'&&l}{k==='textarea'?<Textarea className="field" name={n} defaultValue={v} maxLength={4000} required/>:k==='checkbox'?<span className="group"><input name={n} type="checkbox" defaultChecked={v}/>{l}</span>:Array.isArray(k)?<Select name={n} defaultValue={v}><SelectTrigger className="field" aria-label={l}><SelectValue/></SelectTrigger><SelectContent className="ui-select">{k.map(x=><SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent></Select>:<Input className="field" name={n} defaultValue={v} maxLength={k} required/>}</label>)}{prompt.rich&&<React.Suspense fallback={<div role="status" className="editor-skeleton"><span className="sr">Loading editor…</span><span aria-hidden="true"/><span aria-hidden="true"/></div>}><RichOpeningPost defaultValue={prompt.richValue} /></React.Suspense>} {error&&<p className="error" role="alert">{error}</p>}<DialogFooter className="dialog-actions">{prompt.allowDraftReport&&<Button type="button" variant="ghost" onClick={e=>reportOpeningDraft(e.currentTarget.form)}>Report my draft</Button>}{(prompt.fields||prompt.rich||prompt.async)&&<Button disabled={richBusy} variant="outline" type="button" onClick={dismissPrompt}>Cancel</Button>}<Button type="submit" className="primary" disabled={richBusy}>{prompt.async&&richBusy?'Erasing…':prompt.cta||((prompt.fields||prompt.rich)?'Save changes':'Done')}</Button></DialogFooter></form></DialogContent>}</Dialog>}
 {undo&&<div className="delete-undo"><span>{undo.tombstone.kind==='thread'?'Thread deleted':'Message deleted'}</span><Button variant="outline" onClick={undoRemove}>Undo</Button></div>}
 <p aria-live="polite" className="sr">{live}</p></TooltipProvider>
}
createRoot(document.getElementById('root')).render(location.pathname==='/welcome'?<PublicWelcome/>:<App/>)
