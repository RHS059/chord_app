import {clearThreadImages} from './thread-images.js'
import {APPEARANCE} from './appearance.js'
import {withoutImages} from './rich-thread.js'
import {textExportWorkspace} from './private-safety.js'

export const DATA='dotcord.prototype.data.v1', THEME='dotcord.prototype.palette';
export function browserExportRecord(workspace,palette,appearance,now=new Date()){
 return {format:'chord-local-export',version:2,exportedAt:now.toISOString(),workspace:withoutImages(textExportWorkspace(workspace)),palette,appearance};
}
export async function exportBrowserData(workspace,palette,appearance){
 const body=browserExportRecord(workspace,palette,appearance);
 const url=URL.createObjectURL(new Blob([JSON.stringify(body)],{type:'application/json'}));
 const anchor=document.createElement('a');anchor.href=url;anchor.download='chord-browser-data.json';
 document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
export {clearThreadImages};
export async function eraseBrowserData(){
 await clearThreadImages();
 localStorage.removeItem(DATA);
 localStorage.removeItem(THEME);
 localStorage.removeItem(APPEARANCE);
 if(localStorage.getItem(DATA)!==null||localStorage.getItem(THEME)!==null||localStorage.getItem(APPEARANCE)!==null)throw new Error('Browser storage is still present.');
}
