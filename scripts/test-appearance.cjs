// Hidden Electron smoke test with synthetic data; never contacts game databases.
const { app } = require('electron');
app.disableHardwareAcceleration();
app.commandLine.appendSwitch('no-sandbox');
app.commandLine.appendSwitch('in-process-gpu');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-spell-checking');
app.commandLine.appendSwitch('disable-features','WinUseBrowserSpellChecker');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const assert = require('node:assert/strict');
const testProfile = fs.mkdtempSync(path.join(os.tmpdir(),'odins-glasses-theme-test-'));
app.setPath('userData', testProfile);
app.setPath('sessionData', path.join(testProfile,'session'));
const output = path.resolve(__dirname,'../previews');
fs.mkdirSync(output, { recursive: true });
const mob = { monster_id:1019,name_en:'Peco Peco',aegis_name:'PECOPECO',level:27,hp:525,base_exp:315,job_exp:63,exp_per_hp:.6,total_exp_per_hp:.72,element:'Fire',element_level:1,race:'Brute',size:'Large',flee_95:200,defense:0,magic_defense:0,attack_min:20,attack_max:30,exp_source:'UI test fixture',exp_source_kind:'global_measurement',spawns:[{code:'moc_fild03',name:'Sograt Desert',count:30,count_kind:'reference'}],drops:[{item_id:909,name_en:'Jellopy',category:'Etc',rate_percent:50,rate_known:true,npc_sell_price:100,image_url:null}] };
require('../api.cjs').handleApi = async (req,res) => {
 if(!req.url.startsWith('/api/'))return false;
 res.setHeader('Content-Type','application/json');
 const body=req.url.startsWith('/api/skills')?{families:[{erst:'Swordsman',zweit:['Knight']}],skills:{Swordsman:[{k:'bash',n:'Bash',b:'Strikes a target with great force and deals heavy physical damage.',max:10,a:'Active',q:0,v:[],st:[{Level:'1',SP:'8',Effect:'ATK 130%'}]}],Knight:[]}}:req.url.startsWith('/api/fields')?{fields:[{map_code:'fixture_fild01',name_en:'Stat fixture field',map_kind:'field',monster_count:2,known_spawn_total:4,monsters:[{...mob,count:3,is_variant:false},{...mob,monster_id:1002,name_en:'Low FLEE fixture',flee_95:100,count:1,is_variant:false}]}]}:req.url.startsWith('/api/dungeons')?{maps:[]}:req.url.startsWith('/api/bosses')?{bosses:[]}:req.url.startsWith('/api/item-detail')?{item:{source:'card',source_slug:'test-card',item_id:4100,name_en:'Test Card',aegis_name:'TEST_CARD',category:'Card',subtype:'Shoes',slots:0,buy_price:10,sell_price:5,vendors:[{name:'Tool Dealer',map:'prt_in',x:126,y:76,price:10,navigation:'/navi prt_in 126/76',source:'rAthena reference',zero_verified:false}],dropped_by:[]}}:req.url.startsWith('/api/item-search')?{items:[{key:'test',source:'card',item_id:4100,name_en:'Test Card',source_slug:'test-card',category:'Card',subtype:'Shoes',sell_price:10}],total:1}:{items:[mob, {...mob, monster_id:1002, flee_95:100, name_en:"Race filter fixture", aegis_name:"PORING", race:"Plant", size:"Small", spawns:[{code:"fixture_plant",name:"Plant fixture map",count:5}]}]};
 res.end(JSON.stringify(body)); return true;
};
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const auditContrast = () => {
 const parse = value => { const match=value.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/); return match ? [Number(match[1]),Number(match[2]),Number(match[3]),match[4]===undefined?1:Number(match[4])] : null; };
 const luminance = rgb => { const channels=rgb.slice(0,3).map(value=>{const c=value/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});return .2126*channels[0]+.7152*channels[1]+.0722*channels[2]; };
 const ratio = (a,b) => { const [light,dark]=[luminance(a),luminance(b)].sort((x,y)=>y-x);return (light+.05)/(dark+.05); };
 const background = element => { let current=element; while(current){const parsed=parse(getComputedStyle(current).backgroundColor);if(parsed&&parsed[3]>.98)return parsed;current=current.parentElement;}return [8,12,24,1]; };
 return [...document.querySelectorAll('body *')].filter(element=>{
   const style=getComputedStyle(element); if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0||!element.getClientRects().length)return false;
   return [...element.childNodes].some(node=>node.nodeType===Node.TEXT_NODE&&node.textContent.trim());
 }).map(element=>{const style=getComputedStyle(element);const foreground=parse(style.color);const bg=background(element);const value=foreground?ratio(foreground,bg):21;const large=parseFloat(style.fontSize)>=24||(parseFloat(style.fontSize)>=18.66&&Number(style.fontWeight)>=700);return {selector:element.className||element.tagName,text:element.textContent.trim().slice(0,60),ratio:Number(value.toFixed(2)),minimum:large?3:4.5};}).filter(result=>result.ratio<result.minimum);
};
app.on('browser-window-created',(_,win)=>{
 win.webContents.setBackgroundThrottling(false);
 win.webContents.once('did-finish-load',async()=>{
  try{
   const run = code => win.webContents.executeJavaScript(code).catch(error=>{console.error('Failed UI check:',code);throw error;});
   // The CI runner may need longer to load the renderer and complete its first request.
   for(let attempt=0;attempt<100;attempt++){
    if(await run('document.querySelectorAll(".mobCard").length')===2)break;
    await sleep(100);
   }
   const localUrl = new URL(win.webContents.getURL());
   const requestStatus = (requestPath, headers = {}) => new Promise((resolve, reject) => {
    const request = require('node:http').get({hostname:localUrl.hostname,port:localUrl.port,path:requestPath,headers}, response => {response.resume();response.on('end',()=>resolve(response.statusCode));});request.on('error',reject);
   });
   assert.equal(await requestStatus('/'),200);
   assert.equal(await requestStatus('/',{Host:'attacker.example'}),403);
   assert.equal(await requestStatus('/api/monsters',{Origin:'https://attacker.example'}),403);
   assert.equal(await requestStatus('/%ZZ'),400);
   assert.equal(await requestStatus('/%2e%2e%2frenderer-dist-private/secret'),400);
   assert.equal(await requestStatus('/'),200,'Malformed requests must not stop the app server');
   assert.equal(await run('document.documentElement.dataset.theme'),'aurora');
   assert.equal(await run('document.querySelectorAll(".tabs svg").length'),9);
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),2);
   const selectRace = async value => { await run(`{const select=document.getElementById('hunt-race');select.value='${value}';select.dispatchEvent(new Event('change',{bubbles:true}));}`);await sleep(150); };
   const selectSize = async value => { await run(`{const select=document.getElementById('hunt-size');select.value='${value}';select.dispatchEvent(new Event('change',{bubbles:true}));}`);await sleep(150); };
   await selectSize('Large');
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),1);
   assert.ok(await run('document.querySelector(".mobIdentity").textContent.includes("Peco Peco")'));
   await selectSize('All');
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),2);
   const selectStat = async (id,value) => { await run(`{const el=document.getElementById('${id}');el.value='${value}';el.dispatchEvent(new Event('change',{bubbles:true}));}`);await sleep(250); };
   await selectStat('hunt-sort','stats');
   assert.ok(await run('document.querySelector(".mobIdentity").textContent.includes("Race filter fixture")'));
   await selectStat('monster-stat-direction','desc');
   assert.ok(await run('document.querySelector(".mobIdentity").textContent.includes("Peco Peco")'));
   await run(`{const el=document.querySelector('.monsterStatRange input[aria-label="Monsterwert bis"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'150');el.dispatchEvent(new Event('input',{bubbles:true}));}`);await sleep(250);
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),1);
   assert.ok(await run('document.querySelector(".mobIdentity").textContent.includes("Race filter fixture")'));
   await selectStat('monster-stat','attack_max');
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),2);
   await selectStat('hunt-sort','exp');
   await selectRace('Brute');
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),1);
   assert.ok(await run('document.querySelector(".mobIdentity").textContent.includes("Peco Peco")'));
   await run('document.querySelectorAll(".viewSwitch button")[1].click()');await sleep(150);
   assert.equal(await run('document.querySelectorAll(".regionCard").length'),1);
   assert.ok(await run('document.querySelector(".regionCard").textContent.includes("Sograt Desert")'));
   await run('document.querySelectorAll(".viewSwitch button")[0].click()');await sleep(150);
   await selectRace('Angel');
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),0);
   assert.ok(await run('document.querySelector(".mobList").textContent.includes("Keine Monster")'));
   await selectRace('All');
   assert.equal(await run('document.querySelectorAll(".mobCard").length'),2);
   await selectRace('Brute');
   await run('document.querySelector(".mobCard").click()');
   await sleep(500);
   assert.equal(await run('document.querySelector(".monsterArtwork img").naturalWidth'),480);
   await run('document.querySelector(".monsterArtwork").scrollIntoView({block:"start",behavior:"instant"})');
   win.setSize(1358,980);
   await sleep(1600);
   fs.writeFileSync(path.join(output,'monster-detail-480.png'),(await win.webContents.capturePage()).toPNG());
   await run('document.querySelector(".mobCard").click(); window.scrollTo({top:0,behavior:"instant"})');
   for (const width of [1360,900]) {
    win.setSize(width,980);await sleep(250);
    assert.equal(await run('document.documentElement.scrollWidth <= innerWidth'),true,`Overflow at ${width}`);
    fs.writeFileSync(path.join(output,`aurora-${width}.png`),(await win.webContents.capturePage()).toPNG());
   }
   await run('document.querySelectorAll(".themeSwitch button")[0].click()');await sleep(250);
   assert.equal(JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'appearance.json'))).theme,'classic');
   await new Promise(resolve=>{win.webContents.once('did-finish-load',resolve);win.reload();});
   for(let attempt=0;attempt<30;attempt++){if(await run('document.documentElement.dataset.theme')==='classic')break;await sleep(100);}
   assert.equal(await run('document.documentElement.dataset.theme'),'classic');
   fs.writeFileSync(path.join(output,'classic-900.png'),(await win.webContents.capturePage()).toPNG());
   await run('document.querySelectorAll(".themeSwitch button")[2].click()');await sleep(250);
   assert.equal(await run('document.documentElement.dataset.theme'),'nocturne');
   assert.equal(JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'appearance.json'))).theme,'nocturne');
   for (const width of [1360,900]) {
    win.setSize(width,980);await sleep(250);
    assert.equal(await run('document.documentElement.scrollWidth <= innerWidth'),true,`Nocturne overflow at ${width}`);
    fs.writeFileSync(path.join(output,`nocturne-${width}.png`),(await win.webContents.capturePage()).toPNG());
   }
   await new Promise(resolve=>{win.webContents.once('did-finish-load',resolve);win.reload();});
   for(let attempt=0;attempt<30;attempt++){if(await run('document.documentElement.dataset.theme')==='nocturne')break;await sleep(100);}
   assert.equal(await run('document.documentElement.dataset.theme'),'nocturne');
   for(let i=0;i<9;i++){
    await run(`document.querySelectorAll('.tabs button')[${i}].click()`);await sleep(400);
    if(i===0){await selectStat('hunt-sort','stats');}
    const failures=await run(`(${auditContrast.toString()})()`);
    assert.deepEqual(failures,[],`Nocturne WCAG 2 AA contrast failures on tab ${i}: ${JSON.stringify(failures)}`);
    if(i===4){await selectStat('field-sort','stats');}
    if(i===3){await run('document.querySelector(".recipeGrid").scrollIntoView({block:"start",behavior:"instant"})');win.setSize(1100,980);await sleep(500);fs.writeFileSync(path.join(output,'crafting-nocturne.png'),(await win.webContents.capturePage()).toPNG());}
   }
   await run('document.querySelectorAll(".themeSwitch button")[1].click()');
   for(let i=0;i<9;i++){
    await run(`document.querySelectorAll('.tabs button')[${i}].click()`);await sleep(400);
    assert.equal(await run('!!document.querySelector(".tabs button.active")'),true);
    if(i===4){
     await selectStat('field-sort','stats');
     assert.equal(await run('document.querySelectorAll(".fieldCard").length'),1);
     assert.ok(await run('document.querySelector(".fieldMetric.score").textContent.includes("200")'));
     await selectStat('field-stat-aggregation','average');
     assert.ok(await run('document.querySelector(".fieldMetric.score").textContent.includes("175")'));
     await run(`{const el=document.getElementById('field-stat-max');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'150');el.dispatchEvent(new Event('input',{bubbles:true}));}`);await sleep(200);
     assert.equal(await run('document.querySelectorAll(".fieldCard").length'),0);
     await selectStat('field-stat-mode','any');
     assert.equal(await run('document.querySelectorAll(".fieldCard").length'),1);
     await run('document.querySelector(".fieldSummary").click()');await sleep(100);
     assert.ok(await run('document.querySelector(".fieldMonsters").textContent.includes("FLEE")'));
     win.setSize(390,844);await sleep(200);
     assert.equal(await run('document.documentElement.scrollWidth <= innerWidth'),true,'Field stat mobile overflow');
     win.setSize(900,980);
    }
    if(i===2){
     await run(`{const select=document.querySelector('.itemFilters select');select.value='card';select.dispatchEvent(new Event('change',{bubbles:true}));}`);
     await sleep(1600);
     await run('document.querySelector(".itemIdentity").scrollIntoView({block:"center",behavior:"instant"})');
     win.setSize(903,980);await sleep(800);
     assert.equal(await run('document.querySelector(".itemIdentity .renderedItemIcon img").naturalWidth'),128);
     assert.ok(await run('document.querySelector(".itemIdentity .renderedItemIcon img").src.includes("card-shoes")'));
     await run('document.querySelector(".itemCategoryPreview").scrollIntoView({block:"center",behavior:"instant"})');
     win.setSize(902,980);await sleep(800);
     fs.writeFileSync(path.join(output,'item-icons-in-app.png'),(await win.webContents.capturePage()).toPNG());
     await run('document.querySelector(".itemSummary").click()');await sleep(350);
     assert.equal(await run('document.querySelectorAll(".itemVendorList button").length'),1);
     assert.ok(await run('document.querySelector(".itemVendorList").textContent.includes("/navi prt_in 126/76")'));
    }
    if(i===3){
     assert.equal(await run('document.querySelectorAll(".recipeOutputImage .exactItemIcon").length'), await run('document.querySelectorAll(".recipeOutputImage").length'));
     assert.equal(await run('document.querySelectorAll(".recipeMaterialIcon .generatedItemIcon").length'), await run('document.querySelectorAll(".recipeMaterialIcon").length'));
     await sleep(500);
     assert.ok(await run('document.querySelectorAll(".recipeOutputImage .generatedItemIcon").length > 0'));
     assert.ok(await run('document.querySelectorAll(".recipeMaterialIcon .exactItemIcon img").length > 0'));
     assert.equal(await run('document.querySelector(".recipeMaterialIcon .exactItemIcon img").naturalWidth'),128);
     await run('document.querySelector(".recipeMaterials").scrollIntoView({block:"center",behavior:"instant"})');
     win.setSize(1100,980);await sleep(600);
     fs.writeFileSync(path.join(output,'crafting-icons-in-app.png'),(await win.webContents.capturePage()).toPNG());
     await run('document.querySelectorAll(".craftProfessions button")[3].click()');await sleep(500);
     assert.ok(await run('document.querySelectorAll(".recipeOutputImage .exactItemIcon img").length > 0'));
     assert.equal(await run('document.querySelector(".recipeOutputImage .exactItemIcon img").naturalWidth'),128);
     await run('document.querySelector(".recipeGrid").scrollIntoView({block:"start",behavior:"instant"})');
     win.setSize(1100,980);await sleep(600);
     fs.writeFileSync(path.join(output,'crafting-blacksmith-icons.png'),(await win.webContents.capturePage()).toPNG());
     await run('document.querySelectorAll(".craftViewSwitch button")[1].click()');await sleep(350);
     assert.ok(await run('document.querySelectorAll(".materialItemImage .exactItemIcon img").length > 0'));
    }
    if(i===7){
     await sleep(500);
     assert.equal(await run('document.querySelectorAll(".moneyCard").length'),2);
     assert.ok(await run('document.querySelector(".moneyCard").textContent.includes("1.500")'));
     await run('document.querySelector(".moneyCard summary").click()');await sleep(100);
     assert.ok(await run('document.querySelector(".moneyCard table").textContent.includes("Jellopy")'));
     await run('document.querySelector(".moneyPage").scrollIntoView({block:"start",behavior:"instant"})');await run('window.scrollBy(0,-110)');win.setSize(1098,980);await sleep(800);
     fs.writeFileSync(path.join(output,'money-helper.png'),(await win.webContents.capturePage()).toPNG());
    }
    if(i===8){
     for(let attempt=0;attempt<50;attempt++){if(await run('document.querySelectorAll(".skillCard").length')===1)break;await sleep(100);}
     if(await run('document.querySelectorAll(".skillCard").length')!==1)console.log(await run('document.body.innerText.slice(-4000)'));
     assert.equal(await run('document.querySelectorAll(".skillCard").length'),1);
     assert.ok(await run('document.querySelector(".skillDescription").textContent.includes("heavy physical damage")'));
     await run('document.querySelector(".skillCard summary").click()');await sleep(100);
     assert.ok(await run('document.querySelector(".skillCard table").textContent.includes("130%")'));
     await run('document.querySelector(".classPage").scrollIntoView({block:"start",behavior:"instant"})');await run('window.scrollBy(0,-110)');win.setSize(1096,980);await sleep(800);
     fs.writeFileSync(path.join(output,'class-guide.png'),(await win.webContents.capturePage()).toPNG());
    }
    assert.equal(await run('document.documentElement.scrollWidth <= innerWidth'),true,`Tab overflow ${i}`);
   }
   await run('document.querySelectorAll(".tabs button")[0].click()');await sleep(300);
   await selectStat('hunt-sort','stats');
   await run('document.querySelector("main").classList.add("mobileApp")');
   win.setMinimumSize(320,400);win.setSize(390,844);await sleep(300);
   assert.equal(await run('document.documentElement.scrollWidth <= innerWidth'),true,'Stat controls mobile overflow');
   await run('document.querySelector(".monsterStatControls").scrollIntoView({block:"center",behavior:"instant"})');await sleep(300);
   fs.writeFileSync(path.join(output,'monster-stats-mobile.png'),(await win.webContents.capturePage()).toPNG());
   console.log('PASS: 9 tabs, race and size filters, money and skills, 9 SVG icons, three themes, saved preferences + reload, 900/1360px, screenshots.');
   app.exit(0);
  }catch(error){console.error(error);app.exit(1);}
 });
});
process.env.ODINS_GLASSES_SMOKE_TEST='1';
require('../main.cjs');
setTimeout(()=>{console.error('Smoke test timeout');app.exit(1);},90000);
