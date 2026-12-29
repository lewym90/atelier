import {render} from "preact"; import {Smuga} from "../src/grafika/smuga"; import {Lakier} from "../src/grafika/lakier"; import {KartaTwarzy} from "../src/grafika/karta"; import {LOOKI} from "../src/dane/looki";
const F:any=[["#6E1428","satin"],["#B0121F","matte"],["#D08C96","gloss"],["#8E5B52","puder"],["#F0D9C4","blask"],["#3F4A22","satin"],["#C46A6C","gloss"],["#D9A98C","satin"]];
render(<div style="display:flex;flex-wrap:wrap;gap:14px">{F.map(([k,f]:any)=><Smuga kolor={k} finisz={f} w={210} h={120}/>)}{LOOKI.map(l=><div style="width:210px"><KartaTwarzy look={l.look}/></div>)}<div class="lz"><Lakier/></div></div>,document.body);
setTimeout(()=>document.title="gotowe",2500);
