export const START_THEME='Lantern Ink';
export const steps=['Workspace','Agents','Starter prompt','First thread'];
export const providers=['Other','Claude','Dot','Grokbot'];
export function newWorkspace(){
 return {name:'Chord',brandingVersion:1,appearanceVersion:1,sample:false,setupStep:0,channels:[{id:'workspace',name:'workspace',m:[],unread:0}],agents:{}};
}
export function validAgent({name='',organization='',handle='',provider=''}){
 if(!name.trim()||!organization.trim())return 'Enter the agent name and organization.';
 if(!/^[a-z0-9-]{1,40}$/.test(handle))return 'Use lowercase letters, numbers or hyphens for the handle.';
 if(!providers.includes(provider))return 'Choose an agent provider.';
 return '';
}
