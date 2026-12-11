import React,{useId} from 'react'
export function Segmented({label,value,options,onChange,compact=false,hideLabel=false}){
 const name=useId();
 return <fieldset className={'segmented '+(compact?'segmented-compact':'')}><legend className={hideLabel?'sr':undefined}>{label}</legend><div className="segment-options">{options.map(({value:key,label:text,count})=><label key={key}><input type="radio" name={name} value={key} aria-label={count===undefined?text:text+' '+count} checked={key===value} onChange={()=>onChange(key)}/><span>{text}{count!==undefined&&<span className="segment-count">{count}</span>}</span></label>)}</div></fieldset>
}
