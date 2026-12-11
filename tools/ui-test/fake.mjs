// Faux compte : les gobeurs commencés (3 sur 23), rien d'autre. `localStorage.down` simule une panne.
export const FAKE = `const real=window.fetch.bind(window);window.calls=[];
const D={"/v2/createsubtoken":{subtoken:"s"},"/v2/tokeninfo":{permissions:["account","progression","characters","wallet"]},"/v2/account":{id:"acc"},
"/v2/account/achievements":[{id:8780,current:3,bits:[0,1,2]}],"/v2/account/masteries":[],"/v2/characters":["Alpha","Bêta Deux"]};
window.fetch=(u,i)=>{u=new URL(u);if(u.host!=="api.guildwars2.com")return real(u,i);window.calls.push(u.pathname);
if(window.grown)D["/v2/account/achievements"][0].current=window.grown;
if(localStorage.down)return Promise.resolve(new Response("{}",{status:503}));
return Promise.resolve(new Response(JSON.stringify(u.pathname.endsWith("/quests")?[]:D[u.pathname])));}`;
export const KEY = "AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAAAAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA";
