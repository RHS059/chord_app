import React from 'react'
import {Segmented} from './segmented'
const options=[{value:'light',label:'Light'},{value:'dark',label:'Dark'},{value:'system',label:'System'}];
export function ModePicker({mode,onChange,compact=false}){
 return <Segmented label="Color mode" value={mode} onChange={onChange} options={options} compact={compact} hideLabel={compact}/>
}
