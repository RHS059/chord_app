import React from 'react'
import {semantic} from '../semantic'
import {Icon} from './icon'
export function SemanticBadge({state,children}){
 const item=semantic[state];
 return <span className="semantic-badge" data-semantic={state}><Icon name={item.icon}/>{children||item.label}</span>
}
