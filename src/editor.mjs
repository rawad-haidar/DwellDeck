// Visual setup editor shown under Edit dashboard.
import {clone} from './util.mjs';
import {dependencyStatus} from './dependencies.mjs';
import {ROOM_CONTROL_DOMAINS, discoveryContext, discoverConfiguration} from './discovery.mjs';
import {DWELL_PALETTES, DEFAULT_PALETTE} from './theme.mjs';
import {energyEditorValues, ENERGY_TOTALS, ENERGY_COMBINE} from './energy.mjs';
import {detectionSensors, snapshotAutomation, cleanupAutomation, SNAPSHOT_DIR, SNAPSHOT_DAYS, CLEANUP_YAML} from './detection.mjs';
import {SLOTS, ROOM_TEMPLATES} from './data.mjs';
import {guardAutomation, GUARD_ID} from './guard.mjs';
import {gensetSetup} from './genset.mjs';
import {floorAverages, floorThermostatMap} from './climate.mjs';
import {cardOverrideChoices} from './overrides.mjs';
import {KID_TABS, kidTabs, tabChoices, levelsOf, resolvedKids} from './kids.mjs';

export class DwellDeckOriginalEditor extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});}
  setConfig(config){
    // HA echoes each config-changed event. Keep the live form and its focus.
    if(JSON.stringify(this.config)===JSON.stringify(config))return;
    this.config=clone(config);this.render();
  }
  set hass(hass){const first=!this._hass;this._hass=hass;if(first){this.renderGenerator();this.renderClimateFloors();this.renderCardEntities();}this.shadowRoot.querySelectorAll('ha-form').forEach(f=>{f.hass=hass;});this.renderDependencies();
    // The energy fields show what is found, which needs Home Assistant's states: fill them once these arrive.
    if(this._energyForm&&!this._energyFilled&&!this.config.energy&&Object.keys(hass?.states||{}).length){this._energyFilled=true;this._energyForm.data=energyEditorValues(this.config,hass);}}
  change(config){
    if(JSON.stringify(this.config)===JSON.stringify(config))return;
    this.config=clone(config);
    this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:clone(this.config)},bubbles:true,composed:true}));
  }
  form(schema,data,callback,labels={}){
    const form=document.createElement('ha-form');form.schema=schema;form.data=data;form.hass=this._hass;
    form.computeLabel=field=>labels[field.name]||field.name.replaceAll('_',' ');
    form.addEventListener('value-changed',event=>{
      event.stopPropagation();
      const value=event.detail?.value;
      if(!value||typeof value!=='object')return;
      // ha-form computes the next edit from data, so advance its local data too.
      form.data=clone(value);callback(value);
    });return form;
  }
  renderDependencies(){
    const container=this.shadowRoot.querySelector('[data-dependencies]');if(!container)return;
    container.replaceChildren();
    const heading=document.createElement('h3');heading.textContent='Installation checklist';container.append(heading);
    const help=document.createElement('p');help.textContent='Install missing items using the links, then refresh this page. Browser Mod also needs its integration set up in Devices & services. No theme file or configuration.yaml change is needed.';container.append(help);
    for(const item of dependencyStatus(this._hass,customElements)){
      const row=document.createElement('p');const label=document.createElement('span');label.textContent=`${item.ready?'✓ Ready':'○ Not detected'} · ${item.name} `;
      const link=document.createElement('a');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=item.ready?'Open in the Marketplace':'Install from the Marketplace';row.append(label,link);container.append(row);
    }
    const check=document.createElement('button');check.textContent='Check again';check.onclick=()=>this.renderDependencies();container.append(check);
  }
  // The whole dashboard as an administrator sees it, to list each tab's cards for limited users.
  renderGenerator(){
    const box=this._generatorBox;if(!box||!this._hass?.states)return;
    const found=gensetSetup({...this.config,generator:{...(this.config.generator||{}),show:true}},this._hass);
    box.replaceChildren();
    if(!found&&!this.config.generator)return;
    const own=this.config.generator||{};
    const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Generator';details.append(summary);
    const help=document.createElement('p');help.textContent='Shown on the Energy page: live readings, the controller buttons and its history; its live state is on Home too. Sensors are found by their gen_ names; change any of them here.';details.append(help);
    const sensor=name=>({name,selector:{entity:{filter:{domain:'sensor'}}}});
    details.append(this.form([{name:'show',selector:{boolean:{}}},{name:'home',selector:{boolean:{}}},{name:'name',selector:{text:{}}},
      sensor('mode'),sensor('power'),sensor('rpm'),sensor('voltage'),sensor('frequency'),sensor('coolant'),sensor('battery'),sensor('oil'),sensor('fuel'),sensor('mains'),sensor('stage'),sensor('status')],
      {show:own.show!==false,home:own.home!==false,name:own.name||'',...Object.fromEntries(['mode','power','rpm','voltage','frequency','coolant','battery','oil','fuel','mains','stage','status'].map(k=>[k,own[k]??found?.[k]??undefined]).filter(([,v])=>v))},
      value=>{
        const next={...(this.config.generator||{})};
        next.show=value.show!==false;if(next.show)delete next.show;
        next.home=value.home!==false;if(next.home)delete next.home;
        if(value.name)next.name=value.name;else delete next.name;
        for(const k of ['mode','power','rpm','voltage','frequency','coolant','battery','oil','fuel','mains','stage','status']){if(value[k]&&value[k]!==found?.[k])next[k]=value[k];else if(!value[k]&&found?.[k])next[k]=null;else delete next[k];}
        const config={...this.config};if(Object.keys(next).length)config.generator=next;else delete config.generator;this.change(config);
      },{show:'Show the generator on the Energy page',home:'Also show its live state on Home',name:'Name (for example DSE 6110 MKIII)',mode:'Control mode',power:'Load (power)',rpm:'Engine speed',voltage:'Output voltage',frequency:'Frequency',coolant:'Coolant temperature',battery:'Battery voltage',oil:'Oil pressure',fuel:'Fuel level',mains:'Mains voltage (the controller\'s own reading)',stage:'Engine state (optional, from the controller)',status:'Status code (optional, DSE register 786)'}));
    box.append(details);
  }
  async fullDashboard(){
    const strategy=customElements.get('ll-strategy-dashboard-dwelldeck-original');
    const config={...this.config};delete config.kids;
    return strategy.generate(config,this._hass);
  }
  renderClimateFloors(){
    const box=this._climateBox;if(!box)return;
    const hass=this._hass||{};const own=Array.isArray(this.config.climate_floors)?this.config.climate_floors:[];
    // What is found when nothing was picked: the floor average sensors and the thermostat on each floor.
    const found=floorAverages({},hass),map=floorThermostatMap({},hass);
    const thermostatOf=id=>Object.keys(map).find(t=>map[t]===id)||'';
    const floors=[0,1,2].map(i=>own[i]||{name:'',temperature:found[i]||'',thermostat:found[i]?thermostatOf(found[i]):''});
    const details=document.createElement('details');details.open=!!this._climateOpen;details.addEventListener('toggle',()=>{this._climateOpen=details.open;});
    const summary=document.createElement('summary');summary.textContent='Climate · floor temperatures';details.append(summary);
    const help=document.createElement('p');help.textContent='Pick each floor’s temperature (an average sensor, a room sensor or an air conditioner) and the thermostat that heats it. That thermostat’s dial then shows the floor temperature instead of its own probe, and Climate now lists each floor. Leave a floor empty if you don’t have it.';details.append(help);
    const words=['Ground floor','1st floor','2nd floor'];
    const schema=[],data={},labels={};
    floors.forEach((f,i)=>{
      const k=`f${i}`;
      schema.push({name:`${k}_name`,selector:{text:{}}},{name:`${k}_temperature`,selector:{entity:{filter:[{domain:'sensor',device_class:'temperature'},{domain:'climate'}]}}},{name:`${k}_thermostat`,selector:{entity:{filter:{domain:'climate'}}}});
      data[`${k}_name`]=f.name||'';if(f.temperature)data[`${k}_temperature`]=f.temperature;if(f.thermostat)data[`${k}_thermostat`]=f.thermostat;
      labels[`${k}_name`]=`${words[i]}: name (empty: from the sensor)`;labels[`${k}_temperature`]=`${words[i]}: temperature`;labels[`${k}_thermostat`]=`${words[i]}: thermostat that shows it`;
    });
    details.append(this.form(schema,data,value=>{
      const list=[0,1,2].map(i=>({name:(value[`f${i}_name`]||'').trim(),temperature:value[`f${i}_temperature`]||'',thermostat:value[`f${i}_thermostat`]||''}))
        .map(f=>Object.fromEntries(Object.entries(f).filter(([,v])=>v))).filter(f=>f.temperature);
      const next={...this.config};if(list.length)next.climate_floors=list;else delete next.climate_floors;this.change(next);
    },labels));
    box.replaceChildren(details);
  }
  // Every card on every tab, with the entities it reads: change one for another, or leave one out.
  // Saved as card_entities, applied after the dashboard is built, so automatic discovery keeps it.
  async renderCardEntities(){
    const box=this._cardsBox;if(!box||!this._hass?.states)return;
    const details=document.createElement('details');details.open=!!this._cardsOpen;
    const summary=document.createElement('summary');summary.textContent='Card entities · what each card reads';details.append(summary);
    const help=document.createElement('p');help.textContent='Open a tab, then a card, to see the entities it reads. Pick another entity to read that one instead, or clear it to leave it out of the card. Your choices stay when rooms and devices are discovered again.';details.append(help);
    const list=document.createElement('div');details.append(list);box.replaceChildren(details);
    const fill=async()=>{
      list.textContent='Reading the dashboard…';
      const strategy=customElements.get('ll-strategy-dashboard-dwelldeck-original');
      const config={...this.config};delete config.kids;delete config.card_entities;
      let full;try{full=await strategy.generate(config,this._hass);}catch(error){list.textContent=`The dashboard could not be read: ${error.message||error}`;return;}
      list.replaceChildren();
      const name=id=>this._hass.states?.[id]?.attributes?.friendly_name||id;
      for(const [tab,label] of KID_TABS){
        const cards=cardOverrideChoices(full,tab,this._hass);if(!cards.length)continue;
        const tabBox=document.createElement('details');const ts=document.createElement('summary');
        const changed=cards.filter(c=>this.config.card_entities?.[`${tab}|${c.key}`]).length;
        ts.textContent=`${label} · ${cards.length} cards${changed?` · ${changed} changed`:''}`;tabBox.append(ts);
        tabBox.addEventListener('toggle',()=>{
          if(!tabBox.open||tabBox.dataset.filled)return;tabBox.dataset.filled='1';
          for(const card of cards){
            const id=`${tab}|${card.key}`,now=this.config.card_entities?.[id]||{};
            const cb=document.createElement('details');const cs=document.createElement('summary');
            cs.textContent=`${card.label}${Object.keys(now).length?' · changed':''}`;cb.append(cs);
            cb.addEventListener('toggle',()=>{
              if(!cb.open||cb.dataset.filled)return;cb.dataset.filled='1';
              const schema=card.refs.map((ref,i)=>({name:`e${i}`,selector:{entity:{filter:{domain:ref.split('.')[0]}}}}));
              const data=Object.fromEntries(card.refs.map((ref,i)=>[`e${i}`,ref in now?now[ref]||undefined:ref]).filter(([,v])=>v));
              const labels=Object.fromEntries(card.refs.map((ref,i)=>[`e${i}`,`Reads ${name(ref)}`]));
              cb.append(this.form(schema,data,value=>{
                const swap={};card.refs.forEach((ref,i)=>{const v=value[`e${i}`]||null;if(v!==ref)swap[ref]=v;});
                const all={...(this.config.card_entities||{})};if(Object.keys(swap).length)all[id]=swap;else delete all[id];
                const next={...this.config};if(Object.keys(all).length)next.card_entities=all;else delete next.card_entities;this.change(next);
                cs.textContent=`${card.label}${Object.keys(swap).length?' · changed':''}`;
              },labels));
              const reset=document.createElement('button');reset.type='button';reset.textContent='Back to what was found';
              reset.onclick=()=>{const all={...(this.config.card_entities||{})};delete all[id];const next={...this.config};if(Object.keys(all).length)next.card_entities=all;else delete next.card_entities;this.change(next);cb.dataset.filled='';cb.replaceChildren(cs);cs.textContent=card.label;cb.open=false;};
              cb.append(reset);
            });
            tabBox.append(cb);
          }
        });
        list.append(tabBox);
      }
    };
    // Built only when opened: it reads the whole dashboard.
    details.addEventListener('toggle',()=>{this._cardsOpen=details.open;if(details.open&&!details.dataset.filled){details.dataset.filled='1';fill();}});
    if(details.open){details.dataset.filled='1';fill();}
  }
  // The permission board, like an access matrix: each person is put on a level from a dropdown, and
  // one table says what each level sees: a row per tab, and under it a row per card. Admins always
  // see everything.
  renderBoard(container,users,choicesFor){
    const board=document.createElement('div');board.className='pm';container.append(board);
    const same=(kid,user)=>kid.user===user.id||String(kid.user).toLowerCase()===String(user.name).toLowerCase();
    const levels=()=>levelsOf(this.config).map(level=>({...level}));
    const saveLevels=list=>{const next={...this.config,levels:list};this.change(next);};
    const open=this._boardOpen||(this._boardOpen=new Set());
    const draw=()=>{
      board.replaceChildren();
      const L=levels();
      // 1. People: a level each.
      const people=document.createElement('div');people.className='pm-people';
      const ph=document.createElement('h4');ph.textContent='People';people.append(ph);
      for(const user of users){
        const row=document.createElement('label');row.className='pm-person';
        const name=document.createElement('span');name.textContent=user.name;
        const select=document.createElement('select');select.setAttribute('aria-label',`Level for ${user.name}`);
        const entry=(this.config.kids||[]).find(kid=>same(kid,user));
        const options=[['','Full dashboard'],...L.map(level=>[level.key,level.name])];
        if(entry&&!entry.level)options.push(['__own','Own choices (set before levels)']);
        for(const [value,label] of options){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
        select.value=entry?(entry.level||'__own'):'';
        select.onchange=()=>{
          if(select.value==='__own')return;
          const others=(this.config.kids||[]).filter(kid=>!same(kid,user));
          const kids=select.value?[...others,{user:user.id,name:user.name,level:select.value}]:others;
          const next={...this.config};if(!next.levels)next.levels=L;if(kids.length)next.kids=kids;else delete next.kids;this.change(next);
        };
        row.append(name,select);people.append(row);
      }
      if(!users.length){const none=document.createElement('p');none.textContent='No non-administrator users yet. Add one in Settings → People, with Administrator turned off.';people.append(none);}
      board.append(people);
      // 2. Levels: rename, add, remove.
      const names=document.createElement('div');names.className='pm-levels';
      const lh=document.createElement('h4');lh.textContent='Levels';names.append(lh);
      L.forEach((level,index)=>{
        const row=document.createElement('div');row.className='pm-level';
        const input=document.createElement('input');input.value=level.name;input.setAttribute('aria-label',`Name of level ${index+1}`);
        input.onchange=()=>{const list=levels();list[index]={...list[index],name:input.value.trim()||list[index].name};saveLevels(list);draw();};
        const used=(this.config.kids||[]).filter(kid=>kid.level===level.key).length;
        const count=document.createElement('span');count.className='pm-count';count.textContent=used?`${used} ${used===1?'person':'people'}`:'nobody yet';
        const remove=document.createElement('button');remove.type='button';remove.className='pm-small';remove.textContent='Remove';
        remove.setAttribute('aria-label',`Remove the ${level.name} level`);remove.disabled=L.length<2;
        remove.onclick=()=>{
          if(used&&!confirm(`${used} ${used===1?'person is':'people are'} on ${level.name}. They will see the full dashboard. Remove it?`))return;
          const next={...this.config,levels:levels().filter(item=>item.key!==level.key)};
          const kids=(next.kids||[]).filter(kid=>kid.level!==level.key);if(kids.length)next.kids=kids;else delete next.kids;
          this.change(next);draw();
        };
        row.append(input,count,remove);names.append(row);
      });
      const add=document.createElement('button');add.type='button';add.className='pm-small';add.textContent='+ Add level';
      add.onclick=()=>{const list=levels();let n=list.length+1,key=`level_${n}`;while(list.some(l=>l.key===key))key=`level_${++n}`;list.push({key,name:`Level ${n}`});saveLevels(list);draw();};
      names.append(add);board.append(names);
      // 3. The matrix: what each level sees.
      const mh=document.createElement('h4');mh.textContent='What each level sees';board.append(mh);
      const tip=document.createElement('p');tip.className='pm-tip';
      tip.textContent='Tick a tab to give it. Open a tab (▸) to pick its cards: with no card ticked the level gets the whole tab, with some ticked only those. Admins always see everything.';
      board.append(tip);
      const wrap=document.createElement('div');wrap.className='pm-wrap';const table=document.createElement('table');wrap.append(table);board.append(wrap);
      const head=document.createElement('tr');
      for(const text of ['Tab / card','Admin',...L.map(l=>l.name)]){const th=document.createElement('th');th.textContent=text;head.append(th);}
      table.append(head);
      const target=(level,tab)=>level.access?.[tab]?.cards||[];
      const setLevel=(key,mutate)=>{const list=levels();const i=list.findIndex(l=>l.key===key);mutate(list[i]);
        if(!list[i].tabs?.length)delete list[i].tabs;if(list[i].access&&!Object.keys(list[i].access).length)delete list[i].access;saveLevels(list);
        // Redrawn from what was saved, so ticks and counts always match it; the table keeps its scroll.
        const at=board.querySelector('.pm-wrap');const top=at?.scrollTop||0,left=at?.scrollLeft||0;draw();
        const again=board.querySelector('.pm-wrap');if(again){again.scrollTop=top;again.scrollLeft=left;}};
      const box=(checked,label,onchange)=>{const td=document.createElement('td');const cb=document.createElement('input');cb.type='checkbox';cb.checked=checked;cb.setAttribute('aria-label',label);cb.onchange=()=>onchange(cb.checked);td.append(cb);return td;};
      const admin=()=>{const td=document.createElement('td');td.className='pm-admin';td.textContent='✓';return td;};
      for(const [tab,label] of KID_TABS){
        const choices=choicesFor(tab);
        const row=document.createElement('tr');row.className='pm-tab';
        const first=document.createElement('td');
        const toggle=document.createElement('button');toggle.type='button';toggle.className='pm-open';
        toggle.textContent=`${open.has(tab)?'▾':'▸'} ${label}`;toggle.setAttribute('aria-expanded',String(open.has(tab)));
        toggle.disabled=!choices.length;
        toggle.onclick=()=>{if(open.has(tab))open.delete(tab);else open.add(tab);draw();};
        const n=document.createElement('span');n.className='pm-count';n.textContent=choices.length?` ${choices.length} cards`:'';
        first.append(toggle,n);row.append(first,admin());
        for(const level of L){
          const has=(level.tabs||[]).includes(tab),picked=target(level,tab).length;
          const td=box(has,`${level.name} sees ${label}`,on=>setLevel(level.key,item=>{
            item.tabs=[...new Set(item.tabs||[])];
            if(on)item.tabs.push(tab);else{item.tabs=item.tabs.filter(t=>t!==tab);if(item.access){item.access={...item.access};delete item.access[tab];}}
          }));
          if(has){const note=document.createElement('span');note.className='pm-count';note.textContent=picked?`${picked}/${choices.length}`:'all';td.append(note);}
          row.append(td);
        }
        table.append(row);
        if(!open.has(tab))continue;
        let heading=null;
        for(const choice of choices){
          if(choice.heading&&choice.heading!==heading){heading=choice.heading;const h=document.createElement('tr');h.className='pm-group';const td=document.createElement('td');td.colSpan=L.length+2;td.textContent=heading;h.append(td);table.append(h);}
          const card=document.createElement('tr');card.className='pm-card';
          const name=document.createElement('td');name.textContent=choice.label.startsWith((choice.heading||'')+' · ')?choice.label.slice(choice.heading.length+3):choice.label;
          card.append(name,admin());
          for(const level of L){
            const cards=target(level,tab);
            card.append(box(cards.includes(choice.key)||cards.includes(choice.before),`${level.name} sees ${choice.label}`,on=>setLevel(level.key,item=>{
              const now=new Set((item.access?.[tab]?.cards||[]).filter(k=>choices.some(c=>c.key===k||c.before===k)).map(k=>choices.find(c=>c.key===k||c.before===k).key));
              if(on)now.add(choice.key);else now.delete(choice.key);
              item.tabs=[...new Set([...(item.tabs||[]),...(on?[tab]:[])])];
              item.access={...(item.access||{})};
              if(now.size){const keep=choices.filter(c=>now.has(c.key));item.access[tab]={cards:keep.map(c=>c.key),entity_id:[...new Set(keep.flatMap(c=>c.refs))].sort()};}
              else delete item.access[tab];
            })));
          }
          table.append(card);
        }
      }
    };
    draw();
  }
  async renderLimitedUsers(container){
    let users;
    try{users=await this._hass.callWS({type:'config/auth/list'});}
    catch(error){container.textContent='The user list could not be read. Only an administrator can set up limited users.';return;}
    const limitedUsers=users.filter(user=>!user.system_generated&&user.is_active!==false&&!(user.group_ids||[]).includes('system-admin'))
      .sort((a,b)=>String(a.name).localeCompare(String(b.name)));
    container.replaceChildren();
    const full=await this.fullDashboard().catch(()=>null);
    const choicesFor=tab=>tabChoices(full?.views?.find(view=>view.path===tab),this._hass);
    if(!limitedUsers.length){container.textContent='No non-administrator users yet. Add one in Settings \u2192 People, with Administrator turned off.';return;}
    this.renderBoard(container,limitedUsers,choicesFor);
    // Hiding is not blocking: the guard automation undoes what a limited user changes outside their rooms.
    const guardTitle=document.createElement('h3');guardTitle.textContent='Protection';
    const guardHelp=document.createElement('p');guardHelp.textContent='Home Assistant lets every signed-in user control every device; the page above only hides things. Protection adds an automation, \u201cDwellDeck \u00b7 Guard\u201d, that sets back anything a limited user changes outside their rooms (switches such as the boiler and pool filter, valves, other rooms\u2019 air conditioners, curtains, locks, automations) and leaves you a notification. Their own rooms\u2019 lights, TVs and air conditioners are not touched.';
    container.append(guardTitle,guardHelp,this.form([{name:'protected',selector:{entity:{multiple:true}}}],{protected:this.config.protected||[]},value=>{
      const next={...this.config};if(value.protected?.length)next.protected=value.protected;else delete next.protected;this.change(next);
    },{protected:'Also protect these (any device, even lights in their rooms)'}));
    const save=document.createElement('button');save.textContent='Save protection';
    const status=document.createElement('p');status.setAttribute('role','status');
    status.textContent=this.config.guard?'Protection is on. Press Save protection again after changing users, rooms or devices.':'Pick rooms above, then press Save protection.';
    save.onclick=async()=>{
      save.disabled=true;status.textContent='Saving the guard automation\u2026';
      try{
        const kids=resolvedKids(this.config).filter(kid=>kidTabs(kid).length);
        if(!kids.length){
          await this._hass.callApi('DELETE',`config/automation/config/${GUARD_ID}`).catch(()=>{});
          const next={...this.config};delete next.guard;this.change(next);
          status.textContent='No limited users, so protection is off and the guard automation was removed.';save.disabled=false;return;
        }
        const automation=guardAutomation(this.config,await discoveryContext(this._hass).catch(()=>this._hass),users);
        await this._hass.callApi('POST',`config/automation/config/${GUARD_ID}`,automation);
        let loaded=false;
        for(let i=0;i<20&&!loaded;i++){loaded=Object.values(this._hass.states).some(state=>state.entity_id.startsWith('automation.')&&state.attributes.id===GUARD_ID);if(!loaded)await new Promise(resolve=>setTimeout(resolve,250));}
        if(!loaded){status.textContent='The guard was saved, but Home Assistant did not load it. Make sure configuration.yaml contains \u201cautomation: !include automations.yaml\u201d, restart, then press Save protection again.';save.disabled=false;return;}
        this.change({...this.config,guard:true});
        const names=Object.keys(automation.variables.allowed).map(id=>users.find(user=>user.id===id)?.name).filter(Boolean);
        status.textContent=`Protection is on for ${names.join(', ')}. Save the dashboard too.`;
      }catch(error){status.textContent=`Could not save protection: ${error.message||error.body?.message||'administrator access is required'}`;}
      save.disabled=false;
    };
    container.append(save,status);
  }
  render(){
    if(!this.config)return;
    this.shadowRoot.replaceChildren();
    const appearance=document.createElement('section');
    const appearanceTitle=document.createElement('h3');appearanceTitle.textContent='Theme colour';appearance.append(appearanceTitle);
    const appearanceHelp=document.createElement('p');appearanceHelp.textContent='Choose a palette, then Save. Lamplight keeps colour for things that are on; the others are the original colour schemes.';appearance.append(appearanceHelp);
    const swatches=document.createElement('div');swatches.setAttribute('role','group');swatches.setAttribute('aria-label','Theme colour');
    for(const [key,palette] of Object.entries(DWELL_PALETTES)){
      const button=document.createElement('button');button.type='button';
      button.textContent=palette.name;
      button.setAttribute('aria-pressed',String((this.config.color_palette || DEFAULT_PALETTE)===key));
      button.style.background=`linear-gradient(120deg,${palette.colors[0]},${palette.colors[1]})`;
      button.style.borderColor=palette.colors[3];
      button.style.borderWidth=(this.config.color_palette || DEFAULT_PALETTE)===key?'3px':'1px';
      button.onclick=()=>{this.change({...this.config,color_palette:key});for(const other of swatches.querySelectorAll('button')){const selected=other===button;other.setAttribute('aria-pressed',String(selected));other.style.borderWidth=selected?'3px':'1px';}};
      swatches.append(button);
    }
    appearance.append(swatches);this.shadowRoot.append(appearance);
    const dependencies=document.createElement('section');dependencies.dataset.dependencies='';this.shadowRoot.append(dependencies);this.renderDependencies();
    const p=document.createElement('p');p.textContent='Original Home page, tabs and popup design. Configure lighting rooms below, then bind climate, energy, security and other entities. Save to update every reference together.';this.shadowRoot.append(p);
    this.shadowRoot.append(this.form([
      {name:'title',selector:{text:{}}},{name:'dashboard_path',selector:{text:{}}},{name:'theme',selector:{text:{}}},{name:'music_app',selector:{text:{}}}
    ],{title:this.config.title||'DwellDeck',dashboard_path:this.config.dashboard_path,theme:this.config.theme,music_app:this.config.music_app},data=>this.change({...this.config,...data}),{dashboard_path:'Dashboard URL path (leave empty to detect automatically)',music_app:'Music Assistant app path (optional)',theme:'Optional installed theme (leave empty for built-in colors)'}));
    const discover = document.createElement('button');
    discover.textContent = 'Discover rooms and devices';
    const discoveryStatus = document.createElement('p');
    discoveryStatus.setAttribute('role', 'status');
    discover.onclick = async () => {
      discover.disabled = true;
      discoveryStatus.textContent = 'Reading Home Assistant areas and devices…';
      try {
        const context = await discoveryContext(this._hass);
        const config = discoverConfiguration(this.config, context);
        config.auto_discover = true;
        this.change(config);
        this.render();
      } catch (error) {
        discoveryStatus.textContent = `Discovery failed: ${error.message}`;
        discover.disabled = false;
      }
    };
    this.shadowRoot.append(discover, discoveryStatus);
    // Detection snapshots: create or update one automation that saves a picture at each detection.
    const snapshots = document.createElement('button');
    snapshots.textContent = this.config.detection_snapshots ? 'Update detection snapshots' : 'Set up detection snapshots';
    const snapshotStatus = document.createElement('p');
    snapshotStatus.setAttribute('role', 'status');
    snapshotStatus.textContent = this.config.detection_snapshots
      ? 'Detection snapshots are on. Press again after adding cameras or detection sensors.'
      : `Saves the latest picture of each human or vehicle detection to ${SNAPSHOT_DIR} (login required to view), using an automation named “DwellDeck · Detection snapshots”.`;
    snapshots.onclick = async () => {
      snapshots.disabled = true;
      snapshotStatus.textContent = 'Finding detection sensors and their cameras…';
      try {
        const sensors = detectionSensors(await discoveryContext(this._hass));
        const automation = snapshotAutomation(sensors);
        const linked = sensors.filter(sensor => sensor.camera);
        if (!automation.triggers.length) {
          snapshotStatus.textContent = sensors.length
            ? `Found ${sensors.length} detection sensors, but none is linked to a camera. Put each sensor on its camera’s device, or name the camera like the sensors.`
            : 'No human or vehicle detection sensors found. Their names need to contain person, human, vehicle or car detection.';
          snapshots.disabled = false;
          return;
        }
        await this._hass.callApi('POST', 'config/automation/config/dwelldeck_detection_snapshots', automation);
        // Home Assistant only loads UI automations when configuration.yaml includes automations.yaml.
        let loaded = false;
        for (let i = 0; i < 20 && !loaded; i++) {
          loaded = Object.values(this._hass.states).some(state => state.entity_id.startsWith('automation.') && state.attributes.id === 'dwelldeck_detection_snapshots');
          if (!loaded) await new Promise(resolve => setTimeout(resolve, 250));
        }
        if (!loaded) {
          snapshotStatus.textContent = 'The snapshot automation was saved, but Home Assistant did not load it. Make sure configuration.yaml contains “automation: !include automations.yaml”, restart, then press this button again.';
          snapshots.disabled = false;
          return;
        }
        this.change({...this.config, detection_snapshots: true});
        const unlinked = sensors.filter(sensor => !sensor.camera).map(sensor => sensor.cam);
        // Keep 30 days per camera: a nightly cleanup, when the shell command for it exists.
        const canClean = !!this._hass.services?.shell_command?.dwelldeck_snapshot_cleanup;
        if (canClean) await this._hass.callApi('POST', 'config/automation/config/dwelldeck_snapshot_cleanup', cleanupAutomation());
        snapshotStatus.textContent = `Snapshots set up for ${linked.length} sensors on ${automation.triggers.length} cameras.` +
          (unlinked.length ? ` No camera found for: ${[...new Set(unlinked)].join(', ')}.` : '') + ' Save the dashboard to show them. ' +
          (canClean ? `Snapshots older than ${SNAPSHOT_DAYS} days are deleted every night.`
            : `To keep only the last ${SNAPSHOT_DAYS} days, add this to configuration.yaml, restart, and press this button again:\n${CLEANUP_YAML}`);
        snapshotStatus.style.whiteSpace = 'pre-wrap';
        snapshots.textContent = 'Update detection snapshots';
      } catch (error) {
        snapshotStatus.textContent = `Could not set up snapshots: ${error.message || error.body?.message || 'administrator access is required'}`;
      }
      snapshots.disabled = false;
    };
    this.shadowRoot.append(snapshots, snapshotStatus);
    // Energy page sensors: found automatically; shown here so they can be checked and changed.
    const energy = document.createElement('details');
    const energyTitle = document.createElement('summary');
    energyTitle.textContent = 'Energy page sensors';
    const energyNote = document.createElement('p');
    energyNote.textContent = this.config.energy
      ? 'These sensors were chosen here. Several sensors in one field are added up (for inverters in parallel).'
      : 'Found automatically from your inverters. Change any field to choose sensors yourself; several in one field are added up.';
    const power = {entity: {multiple: true, filter: {domain: 'sensor', device_class: 'power'}}};
    const kwh = {entity: {multiple: true, filter: {domain: 'sensor', device_class: 'energy'}}};
    // Several sensors in one field: added up (inverters in parallel), averaged (like battery level), or one line each.
    const combine = {select: {mode: 'dropdown', options: [{value: 'sum', label: 'Add them up'}, {value: 'average', label: 'Average them'}, {value: 'each', label: 'One line each in the graphs (added up in the flow)'}]}};
    const totalLabels = {solar: 'solar produced', home: 'home used', charge: 'battery charged', discharge: 'battery discharged', import: 'from the grid', export: 'to the grid'};
    this._energyFilled = Object.keys(this._hass?.states || {}).length > 0;
    energy.append(energyTitle, energyNote, this._energyForm = this.form([
      {name: 'solar', selector: power}, {name: 'solar_combine', selector: combine}, {name: 'home', selector: power}, {name: 'home_combine', selector: combine},
      {name: 'battery', selector: power}, {name: 'battery_combine', selector: combine}, {name: 'grid', selector: power}, {name: 'grid_combine', selector: combine},
      {name: 'smartload', selector: power}, {name: 'smartload_combine', selector: combine},
      {name: 'battery_soc', selector: {entity: {multiple: true, filter: {domain: 'sensor', device_class: 'battery'}}}}, {name: 'battery_soc_combine', selector: combine},
      {name: 'battery_charging', selector: {select: {mode: 'dropdown', options: [{value: 'negative', label: 'Negative while charging (Deye, most hybrid inverters)'}, {value: 'positive', label: 'Positive while charging'}]}}},
      {name: 'grid_import', selector: {select: {mode: 'dropdown', options: [{value: 'positive', label: 'Positive while importing (Deye, most inverters)'}, {value: 'negative', label: 'Negative while importing'}]}}},
      {name: 'energy_combine', selector: combine},
      ...ENERGY_TOTALS.map(key => ({name: `today_${key}`, selector: kwh})),
      ...ENERGY_TOTALS.map(key => ({name: `total_${key}`, selector: kwh}))
    ], energyEditorValues(this.config, this._hass || {}), value => this.change({...this.config, energy: {...value, ...(this.config.energy?.graph_interval ? {graph_interval: this.config.energy.graph_interval} : {})}}), {
      solar: 'Solar power', home: 'Home power (inverter output)', battery: 'Battery power', grid: 'Grid power', smartload: 'Smart load power', battery_soc: 'Battery level (%)',
      battery_charging: 'Battery power sign', grid_import: 'Grid power sign',
      solar_combine: 'Several solar sensors', home_combine: 'Several home sensors', battery_combine: 'Several battery power sensors', grid_combine: 'Several grid sensors', smartload_combine: 'Several smart load sensors',
      battery_soc_combine: 'Several battery level sensors', energy_combine: 'Several energy (kWh) sensors, for Today and History',
      ...Object.fromEntries(ENERGY_TOTALS.map(key => [`today_${key}`, `Today: ${totalLabels[key]} (kWh)`])),
      ...Object.fromEntries(ENERGY_TOTALS.map(key => [`total_${key}`, `Running total: ${totalLabels[key]} (kWh, for the 30-day graphs)`]))
    }));
    if (this.config.energy) {
      const auto = document.createElement('button');
      auto.textContent = 'Find energy sensors automatically again';
      auto.onclick = () => { const next = {...this.config}; delete next.energy; this.change(next); this.render(); };
      energy.append(auto);
    }
    this.shadowRoot.append(energy);
    // Graphs: how often a point is taken, and how often the generator's history lines are. Open, so they're easy to find.
    const graphs = document.createElement('details');
    graphs.open = true;
    const graphsTitle = document.createElement('summary');
    graphsTitle.textContent = 'Graphs';
    const graphsNote = document.createElement('p');
    graphsNote.textContent = 'How often the Energy page graphs take a point (Today, Yesterday and Last 2 days), and how often the generator history lists its lines.';
    const points = [['1', 'Every minute'], ['2', 'Every 2 minutes'], ['5', 'Every 5 minutes'], ['10', 'Every 10 minutes'], ['15', 'Every 15 minutes'], ['30', 'Every 30 minutes'], ['60', 'Every hour']];
    const lines = [['10', 'Every 10 minutes'], ['15', 'Every 15 minutes'], ['20', 'Every 20 minutes'], ['30', 'Every 30 minutes'], ['60', 'Every hour'], ['120', 'Every 2 hours']];
    const pick = list => ({select: {mode: 'dropdown', options: list.map(([value, label]) => ({value, label}))}});
    const gen = this.config.generator || {};
    graphs.append(graphsTitle, graphsNote, this.form([
      {name: 'power_points', selector: pick(points)},
      {name: 'generator_points', selector: pick(points)},
      {name: 'generator_lines', selector: pick(lines)}
    ], {power_points: String(this.config.energy?.graph_interval || 1), generator_points: String(gen.graph_interval || 1), generator_lines: String(gen.history_interval || 30)},
    value => {
      const config = {...this.config};
      const energyConfig = {...(config.energy || {})};
      if (Number(value.power_points) > 1) energyConfig.graph_interval = Number(value.power_points); else delete energyConfig.graph_interval;
      if (Object.keys(energyConfig).length) config.energy = energyConfig; else delete config.energy;
      const generator = {...(config.generator || {})};
      if (Number(value.generator_points) > 1) generator.graph_interval = Number(value.generator_points); else delete generator.graph_interval;
      if (value.generator_lines && Number(value.generator_lines) !== 30) generator.history_interval = Number(value.generator_lines); else delete generator.history_interval;
      if (Object.keys(generator).length) config.generator = generator; else delete config.generator;
      this.change(config);
    }, {power_points: 'Power graph: a point', generator_points: 'Generator graph: a point', generator_lines: 'Generator history: a line under each run'}));
    this.shadowRoot.append(graphs);
    // Climate: the three floors' temperatures, and which thermostat (the Nature panels) shows each one.
    this._climateBox=document.createElement('div');this.shadowRoot.append(this._climateBox);this.renderClimateFloors();
    // Card entities: which entity each card reads, kept through automatic discovery.
    this._cardsBox=document.createElement('div');this.shadowRoot.append(this._cardsBox);this.renderCardEntities();
    // Generator: only for homes that have one (found by its sensors, or set by hand). Filled once
    // Home Assistant's states arrive.
    this._generatorBox=document.createElement('div');this.shadowRoot.append(this._generatorBox);this.renderGenerator();
    const discoverySummary = document.createElement('p');
    discoverySummary.textContent = `${Object.values(this.config.rooms || {}).filter(room => room.area).length + (this.config.extra_rooms || []).length} rooms configured · ${Object.keys(this.config.entities || {}).length} entity bindings. Save the dashboard configuration to apply changes.`;
    this.shadowRoot.append(discoverySummary);
    this.shadowRoot.append(this.form([
      {name: 'auto_discover', selector: {boolean: {}}},
      {name: 'room_controls', selector: {boolean: {}}},
      {name: 'camera_detection', selector: {boolean: {}}},
      {name: 'readable_font', selector: {boolean: {}}}
    ], {auto_discover: !!this.config.auto_discover, room_controls: !!this.config.room_controls, camera_detection: this.config.camera_detection !== false, readable_font: this.config.font !== 'system'},
    ({readable_font, ...value}) => {
      const next = {...this.config, ...value};
      if (readable_font === false) next.font = 'system'; else delete next.font;
      this.change(next);
    }, {
      auto_discover: 'Discover newly added areas automatically',
      room_controls: 'Show room controls and sensors in room popups',
      camera_detection: 'Show camera human and vehicle detection on the Security page',
      readable_font: 'Use the Atkinson Hyperlegible font (loaded from Google Fonts). Off uses the Home Assistant font.'
    }));
    const roomDetails=document.createElement('details');
    // Closed at first; stays as it was (open after adding or removing a room) while the editor is open.
    roomDetails.open=!!this._roomsOpen;roomDetails.addEventListener('toggle',()=>{this._roomsOpen=roomDetails.open;});const summary=document.createElement('summary');summary.textContent='Home Assistant areas and controls';roomDetails.append(summary);
    const editorRooms = this.config.area_rooms
      ? Object.entries(this.config.rooms || {}).map(([key, room]) => ({key, name: room.name, placeholders: []}))
      : ROOM_TEMPLATES;
    for(const room of editorRooms){
      const details=document.createElement('details');const title=document.createElement('summary');title.textContent=this.config.rooms?.[room.key]?.name||room.name;details.append(title);
      details.append(this.form([
        {name:'name',selector:{text:{}}},{name:'area',selector:{area:{}}},{name:'entities',selector:{entity:{multiple:true,filter:{domain:['light','switch']}}}},{name:'exclude',selector:{entity:{multiple:true}}},{name:'discover_controls',selector:{boolean:{}}},{name:'controls',selector:{entity:{multiple:true,filter:{domain:ROOM_CONTROL_DOMAINS}}}},{name:'discover_lighting',selector:{boolean:{}}},{name:'temperature_sensors',selector:{entity:{multiple:true,filter:[{domain:'sensor',device_class:'temperature'},{domain:'climate'}]}}}
      ],this.config.rooms?.[room.key]||{entities:room.placeholders.map(id=>{const slot=SLOTS.find(s=>s.placeholder===id);return this.config.entities?.[slot?.key];}).filter(Boolean)},value=>this.change({...this.config,rooms:{...this.config.rooms,[room.key]:value}}),{name:'Room title',area:'Discover lights and switches from area',entities:'Lights and switches',exclude:'Excluded entities',discover_controls:'Discover room controls and sensors',controls:'Additional room controls and sensors',discover_lighting:'Filter automatic lighting discovery to lights and lighting switches',temperature_sensors:'Room temperature: temperature sensors or air conditioners (their current temperature); averaged when there are several, empty uses the room\'s own'}));roomDetails.append(details);
    }
    (this.config.extra_rooms||[]).forEach((room,index)=>{
      const details=document.createElement('details');details.open=room.name==='New room';
      const title=document.createElement('summary');title.textContent=room.name||'New room';details.append(title);
      details.append(this.form([{name:'name',selector:{text:{}}},{name:'area',selector:{area:{}}},{name:'entities',selector:{entity:{multiple:true,filter:{domain:['light','switch']}}}},{name:'exclude',selector:{entity:{multiple:true}}},{name:'discover_controls',selector:{boolean:{}}},{name:'controls',selector:{entity:{multiple:true,filter:{domain:ROOM_CONTROL_DOMAINS}}}},{name:'discover_lighting',selector:{boolean:{}}},{name:'temperature_sensors',selector:{entity:{multiple:true,filter:[{domain:'sensor',device_class:'temperature'},{domain:'climate'}]}}}],room,value=>{
        const extra_rooms=[...this.config.extra_rooms];extra_rooms[index]=value;this.change({...this.config,extra_rooms});
      },{name:'Room title',area:'Discover lights and switches from area',entities:'Lights and switches',exclude:'Excluded entities',discover_controls:'Discover room controls and sensors',controls:'Additional room controls and sensors',discover_lighting:'Filter automatic lighting discovery to lights and lighting switches',temperature_sensors:'Room temperature: temperature sensors or air conditioners (their current temperature); averaged when there are several, empty uses the room\'s own'}));
      const remove=document.createElement('button');remove.textContent='Remove room';remove.onclick=()=>{this.change({...this.config,extra_rooms:this.config.extra_rooms.filter((_,i)=>i!==index)});this.render();};details.append(remove);roomDetails.append(details);
    });
    const add=document.createElement('button');add.textContent='+ Add room';add.onclick=()=>{this.change({...this.config,extra_rooms:[...(this.config.extra_rooms||[]),{name:'New room',entities:[]}]});this.render();};roomDetails.append(add);
    this.shadowRoot.append(roomDetails);
    const limited=document.createElement('details');const limitedTitle=document.createElement('summary');limitedTitle.textContent='Permissions \u00b7 who sees what';limited.append(limitedTitle);
    const limitedHelp=document.createElement('p');limitedHelp.textContent='Put each non-administrator on a level (Family, Kids, Guest \u2013 rename them as you like), then tick what each level sees: a tab, or only some of its cards. A person on Full dashboard sees everything. Protection below sets back changes to anything their level was not given. This limits what DwellDeck shows; Home Assistant itself still lets every user control every device, which is what Protection is for.';limited.append(limitedHelp);
    const limitedList=document.createElement('div');limitedList.textContent='Loading users\u2026';limited.append(limitedList);
    if((this.config.kids||[]).length)limited.open=true;
    this.renderLimitedUsers(limitedList);
    this.shadowRoot.append(limited);
    const domains=[...new Set(SLOTS.map(s=>s.domain))];
    for(const domain of domains){
      const details=document.createElement('details');const summary=document.createElement('summary');summary.textContent=`${domain.replaceAll('_',' ')} entities`;details.append(summary);
      const domainSlots=SLOTS.filter(s=>s.domain===domain);const labels=Object.fromEntries(domainSlots.map(s=>[s.key,s.label]));
      details.append(this.form(domainSlots.map(s=>({name:s.key,selector:{entity:{filter:{domain:s.domain}}}})),Object.fromEntries(domainSlots.filter(s=>this.config.entities?.[s.key]!==undefined).map(s=>[s.key,this.config.entities[s.key]])),value=>this.change({...this.config,entities:{...this.config.entities,...value}}),labels));this.shadowRoot.append(details);
    }
    const style=document.createElement('style');style.textContent=':host{display:block}p{line-height:1.6;color:var(--secondary-text-color)}section,details{padding:18px;margin:12px 0;border:1px solid rgba(139,185,216,.2);border-radius:18px;background:linear-gradient(135deg,rgba(71,119,157,.12),rgba(27,45,64,.06))}summary{cursor:pointer;font-weight:600;padding:4px}ha-form{display:block;margin-top:14px}button{font:inherit;font-weight:600;color:#edf5ff;padding:12px 20px;margin:6px 8px 6px 0;border:1px solid rgba(137,194,232,.45);border-radius:13px;background:linear-gradient(120deg,#244b67,#375b82,#496d84);background-size:220% 100%;box-shadow:0 5px 16px rgba(0,0,0,.14);cursor:pointer;transition:background-position .6s ease,box-shadow .3s ease,transform .2s ease}button:hover{background-position:100% 50%;border-color:#ffd16b;box-shadow:0 0 20px rgba(255,209,107,.18);transform:translateY(-1px)}button:active{transform:scale(.98);background:linear-gradient(120deg,#8b6932,#b18a46);color:#fff4d9}button:focus-visible,summary:focus-visible{outline:2px solid #ffd16b;outline-offset:4px}button:disabled{opacity:.55;cursor:wait;transform:none}a{color:#87cef1;text-underline-offset:3px}details.tab-access{margin:10px 0;padding:10px 14px}details.tab-access details{margin:6px 0 6px 14px;padding:6px 10px;border-radius:12px}.card-access{margin:4px 0}.card-access details{margin-left:26px}.item-access{display:block;margin:4px 0 4px 6px}input[type=checkbox]{width:18px;height:18px;vertical-align:-3px}.pm h4{margin:16px 0 6px}.pm-person,.pm-level{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0}.pm-person span{min-width:120px;font-weight:600}.pm select,.pm input:not([type]){font:inherit;color:inherit;background:rgba(0,0,0,.2);border:1px solid rgba(139,185,216,.35);border-radius:10px;padding:8px 10px;min-height:40px}.pm-count{font-size:12px;color:var(--secondary-text-color);margin-left:4px}.pm-tip{font-size:13px}.pm-wrap{overflow:auto;max-height:70vh;border:1px solid rgba(139,185,216,.2);border-radius:12px}.pm table{border-collapse:collapse;width:100%;font-size:14px}.pm th{position:sticky;top:0;background:#1f3347;text-align:center;padding:8px 10px;white-space:nowrap;z-index:1}.pm th:first-child,.pm td:first-child{text-align:left;position:sticky;left:0;background:#1a2c3d}.pm th:first-child{z-index:2}.pm td{padding:6px 10px;border-top:1px solid rgba(139,185,216,.12);text-align:center;white-space:nowrap}.pm-tab td{font-weight:600}.pm-card td:first-child{padding-left:30px;font-weight:400;max-width:280px;overflow:hidden;text-overflow:ellipsis}.pm-group td{text-align:left!important;font-size:12px;color:var(--secondary-text-color);padding-left:22px;font-weight:600}.pm-admin{color:var(--secondary-text-color)}button.pm-open{all:unset;cursor:pointer;padding:6px 4px;min-height:32px}button.pm-open:disabled{cursor:default;opacity:.8}button.pm-open:focus-visible{outline:2px solid #ffd16b}button.pm-small{padding:8px 14px;margin:0}.pm input[type=checkbox]{width:22px;height:22px}@media(prefers-reduced-motion:reduce){button{transition:none;transform:none!important}}';this.shadowRoot.append(style);
  }
}
