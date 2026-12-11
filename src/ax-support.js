// View metadata and defensive keyboard behavior shared by real and sample views.
export function formatChordTitle({setup=false,settings=null,channel='',product='Chord'}={}) {
 const section=[setup?'Setup':settings?'Settings: '+settings:channel?'#'+channel:'Workspace',product];
 return section.join(' | ');
}

// Some IMEs do not set isComposing on the keydown that commits a candidate.
// Use tracked composition and a legacy 229 fallback; ordinary subsequent Enter is unchanged.
export function isImeKey(event,active=false) {
 return Boolean(active||event?.isComposing||event?.key==='Process'||event?.keyCode===229);
}

export function scrollBehavior(reducedMotion) {
 return reducedMotion?'instant':'smooth';
}
