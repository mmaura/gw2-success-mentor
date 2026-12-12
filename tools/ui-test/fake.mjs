// Faux compte : les gobeurs commencés (3 sur 23), deux objectifs de la chambre forte, 120 Acclamations. `localStorage.down` simule une panne.
export const FAKE = `const real=window.fetch.bind(window);window.calls=[];
const D={"/v2/createsubtoken":{subtoken:"s"},"/v2/tokeninfo":{permissions:["account","progression","characters","wallet","inventories"]},"/v2/account":{id:"acc"},
"/v2/account/achievements":[{id:8780,current:3,bits:[0,1,2]}],"/v2/account/masteries":[],"/v2/characters":["Alpha","Bêta Deux"],
"/v2/account/wizardsvault/daily":{meta_progress_current:1,meta_progress_complete:4,meta_reward_astral:20,meta_reward_claimed:false,objectives:[{id:1,progress_current:1,progress_complete:3,claimed:false},{id:10,progress_current:1,progress_complete:1,claimed:false}]},
"/v2/account/wizardsvault/weekly":{meta_progress_current:0,meta_progress_complete:8,meta_reward_claimed:false,objectives:[{id:3,progress_current:0,progress_complete:5,claimed:false}]},
"/v2/account/wizardsvault/special":{objectives:[]},"/v2/account/wizardsvault/listings":[{id:1,purchased:0,purchase_limit:1}],
"/v2/account/wallet":[{id:63,value:120}]};
window.fetch=(u,i)=>{u=new URL(u);if(u.host!=="api.guildwars2.com")return real(u,i);window.calls.push(u.pathname);
if(window.grown)D["/v2/account/achievements"][0].current=window.grown;
if(localStorage.down)return Promise.resolve(new Response("{}",{status:503}));
return Promise.resolve(new Response(JSON.stringify(u.pathname.endsWith("/quests")?[]:D[u.pathname])));}`;
export const KEY = "AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAAAAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA";
