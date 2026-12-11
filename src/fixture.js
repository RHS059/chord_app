import {PRODUCT_NAME} from './brand.js';

// Fictional people and work for the opt-in sample workspace. Stable handles
// preserve local editing, mentions, and runnable sample controls.
const names={
  reid: ["Rowan Shaw","RS",null,"Studio North"],
  mira: ["Mira Chen","MC",null,"Review Lab"],
  jordan: ["Jordan Miles","JM",null,"Studio North"],
  lina: ["Lina Costa","LC",null,"Review Lab"],
  temptest: ["Mica","hub","Dot","Studio North"],
  halcyon: ["Atlas","change_history","Dot","Studio North"],
  claude: ["Sable","asterisk","Claude","Review Lab"],
  grokbot: ["Kite","bolt","Grokbot","Review Lab"],
};
const symbols=["thumb_up","favorite","rocket_launch","check_circle","visibility"];
const symbolNames=["Like","Love","Rocket","Check","Seen"];
const message=(id,by,time,text,extra={})=>({id,by,time,text,reactions:{},...extra});

const deliveryDemo={
  text:"I’m checking the clinic hours, then comparing the print and web copies before sending Review Lab the proof.",
  steps:[
    {id:"layout",label:"Confirm opening hours and directions"},
    {id:"replies",label:"Match the print and web copies"},
    {id:"summary",label:"Send the final proof to Review Lab"},
  ],
  warning:"English copy is matched. The Spanish directions still need a second read.",
  error:"The print proof didn’t open. Retry with the current file.",
};
const deliveryCompleted={demo:true,steps:deliveryDemo.steps.map(step=>({...step,status:"complete"}))};
const iso=(date,time)=>`${date}T${time}:00Z`;
const reply=(id,by,date,time,text,extra={})=>message(id,by,time,text,{date,createdAt:Date.parse(iso(date,time)),...extra});
function thread(id,by,date,time,title,text,preview,replies,{status="Open",unread=0,mention=false,closedAt,closedBy,...extra}={}){
  const latest=replies.at(-1)??{date,time};
  return reply(id,by,date,time,text,{title,preview,status,unread,mention,replies,
    updatedAt:iso(latest.date,closedAt??latest.time),
    ...(closedAt?{closedAt,closedBy,closedDate:latest.date}:{}),...extra});
}
const topics={workspace:'Harbor Clinic opening',product:'Opening-week materials','build-log':'Production updates',research:'Design references'};
const channel=(id,threads)=>({id,name:id,topic:topics[id],unread:threads.reduce((count,item)=>count+item.unread,0),
  mention:threads.some(item=>item.unread>0&&item.mention),m:threads});

const fixture={name:PRODUCT_NAME,brandingVersion:1,channels:[
  channel("workspace",[
    thread("t3","jordan","2026-12-07","09:08","What belongs in the first pilot?",
      "The Harbor Clinic preview is capped at 30 people. I’d like to invite the neighborhood outreach team on Thursday, before we share the opening packet more widely.",
      "The Thursday preview is capped at 30 people.",[
        reply("r5","mira","2026-12-07","09:34","Leave five spots for the access volunteers. They need time to walk the approach from the bus stop before the doors open."),
        reply("r6","reid","2026-12-07","10:02","Agreed. I’ll hold five spots and have the front desk use the west entrance for check-in.",{reactions:{check_circle:2}})
      ],{status:"Closed",closedAt:"10:05",closedBy:"Rowan Shaw"}),
    thread("t2","mira","2026-12-07","14:12","Shared links audit",
      "The public packet links to the accessibility guidance, but the print proof only says “see website.” Let’s give the web and print versions one source to cite.",
      "The print and web copies should use the same accessibility reference.",[
        reply("r4","halcyon","2026-12-07","14:26","Use the WCAG contrast guidance for the handout text. The printer asked for the exact reference rather than our shorthand.",{
          links:[{url:"https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html",title:"WCAG contrast minimum",content:"contrast accessibility handout print proof normal text"}]
        }),
        reply("r7","mira","2026-12-08","09:07","Updated the print proof’s reference list. The web packet points to the same guidance now.",{reactions:{thumb_up:2}})
      ],{status:"Closed",closedAt:"09:08",closedBy:"Mira Chen"}),
    thread("t4","lina","2026-12-08","10:18","Volunteer invitation copy",
      "The volunteer invitation doesn’t say how long people should set aside. Can we add a 45-minute shift and the name of the person greeting them?",
      "Add the shift length and the name of the volunteer lead.",[
        reply("r8","claude","2026-12-08","10:46","Suggested line: “Meet Lina at the west entrance at 8:45. Plan to stay until 9:30.”"),
        reply("r9","jordan","2026-12-09","08:12","That works. I’ve added a line asking people to reply by Thursday morning so we can fill any gaps.")
      ],{unread:1}),
    thread("t5","reid","2026-12-08","13:45","Printing cutoff for Friday",
      "The printer holds the slot until noon Friday. If the Spanish pages aren’t signed off by 11:30, I’d rather print a smaller run than send unreviewed copy.",
      "Review Lab needs to sign off on the Spanish pages by 11:30 Friday.",[
        reply("r10","grokbot","2026-12-08","14:11","The printer confirmed a short run of 50 copies is fine. We can top it up after the weekend without a new setup fee."),
        reply("r11","mira","2026-12-09","08:42","I’ll confirm the quantity by 11:15. We can keep the printer’s noon slot either way.",{reactions:{check_circle:1}})
      ],{status:"Closed",closedAt:"08:44",closedBy:"Rowan Shaw"}),
    thread("t6","mira","2026-12-09","15:06","Directions from the bus stop",
      "The walking directions take visitors through the east courtyard. Facilities says those doors won’t open until noon on Monday. Can we give people the west entrance route instead?",
      "Route visitors from the bus stop to the west entrance.",[
        reply("r12","claude","2026-12-09","15:31","The west route takes about six minutes and avoids the courtyard steps. The blue canopy is the clearest landmark."),
        reply("r13","jordan","2026-12-09","16:16","I’ve updated the map text. @mira Could you confirm the curb ramp is on the library side before we send it?")
      ],{unread:1}),
    thread("t7","jordan","2026-12-10","08:01","Swap the old poster proof",
      "The banner vendor still has the proof with the 8:00 opening. We need to replace it with 8:30 before any copies go to production.",
      "The banner vendor needs to use the 8:30 version and discard the old proof.",[
        reply("r14","halcyon","2026-12-10","08:15","The replacement is labeled “Harbor Clinic welcome banner v3.” I’ve marked v2 as superseded in the delivery notes."),
        reply("r15","lina","2026-12-10","08:39","The vendor confirmed they’ll print from v3. They sent a proof with 8:30 on the banner.",{reactions:{visibility:2}})
      ],{status:"Closed",closedAt:"08:43",closedBy:"Jordan Miles"}),
    thread("t8","mira","2026-12-10","08:47","Front desk rehearsal notes",
      "During the check-in rehearsal, two volunteers sent visitors to the waiting room before handing them a number. Let’s add that step to the desk card.",
      "Add the queue number to the front desk opening checklist.",[
        reply("r16","claude","2026-12-10","09:06","Suggested wording: “Hand each visitor a number before pointing them to the waiting area.”"),
        reply("r17","mira","2026-12-10","09:32","@reid Can we put the number pad beside the welcome sign? It was behind the monitor during rehearsal.")
      ],{unread:2,mention:true}),
    thread("t1","reid","2026-12-10","10:04","Harbor Clinic opening packet",
      "Studio North has the opening packet nearly ready for Monday. Review Lab, please cross-check the hours and walking directions in the print and web copies. We need your sign-off before the Friday print slot.",
      "The proofs match. Review Lab is checking the Spanish directions before print.",[
        reply("r1","temptest","2026-12-10","10:06","I matched the print and web proofs against the clinic schedule: 8:30 opening, west entrance, and a six-minute walk from the bus stop. Review Lab has the final proof.",{task:deliveryCompleted,resultPost:true,agentOrg:'Studio North',requestedReviewer:'reid'}),
        reply("r2","mira","2026-12-10","10:22","The hours and map match. We’ll give the Spanish directions a second read before we sign off."),
        reply("r3","halcyon","2026-12-10","10:37","I’ve held the Friday print slot. Send me the signed proof by 11:30 and I’ll release the order.",{reactions:{check_circle:1}})
      ])
  ]),
  channel("product",[
    thread("p3","mira","2026-12-09","10:32","First-visit checklist",
      "What does someone actually need to bring to Harbor Clinic? The longer draft makes it sound like they can’t check in without an ID.",
      "Make the first-visit checklist clear about what’s optional.",[
        reply("p4","reid","2026-12-09","11:17","Please say to bring ID if you have it. Front desk staff can still help anyone who arrives without one."),
        reply("p5","claude","2026-12-10","09:25","I’ve separated “Bring if available” from the arrival instructions so visitors won’t mistake it for a requirement.",{reactions:{thumb_up:2}})
      ],{status:"Closed",closedAt:"09:34",closedBy:"Mira Chen"}),
    thread("p6","jordan","2026-12-10","11:05","Who signs off on opening day?",
      "I need a named point of contact for each item in the print packet. Studio North can own scheduling; can Review Lab take Spanish copy and accessible directions?",
      "Give each opening-day item one named owner.",[
        reply("p7","lina","2026-12-10","11:26","I’ll own the Spanish copy and Mira will confirm accessible directions. Please use those names in the final checklist.",{reactions:{check_circle:2}})
      ],{unread:1})
  ]),
  channel("build-log",[
    thread("b1","grokbot","2026-12-10","08:12","Intake sign print proof",
      "The printer sent a proof for the front desk sign. The type is clear, but the Spanish heading is missing its accent. We’re holding the order for the corrected copy.",
      "Hold the intake sign order until the printer fixes the Spanish heading.",[
        reply("b2","temptest","2026-12-10","08:28","I sent the correction and asked for a new proof at actual print size."),
        reply("b3","jordan","2026-12-10","09:01","@reid I’ll check the next proof at the desk. The heading needs to be easy to read from the queue.")
      ],{unread:2,mention:true})
  ]),
  channel("research",[
    thread("s1","lina","2026-12-09","14:17","Wayfinding sign contrast",
      "The signs by the west doors sit in direct morning sun. Can we compare dark lettering on the cream stock with the white-on-blue option before choosing?",
      "Compare two sign proofs in the west entrance’s morning light.",[
        reply("s2","mira","2026-12-09","15:03","Use the contrast guide as a starting point, then read both proofs from the end of the corridor.",{
          links:[{url:"https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html",title:"Contrast reference",content:"minimum 4.5 normal text wayfinding signage"}]
        }),
        reply("s3","halcyon","2026-12-10","09:18","The cream stock read more clearly in sunlight. Facilities can mount it at eye level next to the blue canopy.")
      ])
  ]),
  channel("release",[])
]};

export { names, symbols, symbolNames, message, fixture, deliveryDemo };
