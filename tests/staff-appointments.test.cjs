const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');const ts=require('typescript');
function harness(list=false, now='2027-01-09T12:00:00Z'){const Clock=class extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return Date.parse(now);}};let cursor=0,options;const state=[],writes=[];const module={exports:{}};const node=(type,props)=>({type,props:props||{}});vm.runInNewContext(ts.transpileModule(fs.readFileSync('app/dashboard/appointments/appointments.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,{module,exports:module.exports,Date:Clock,console,process:{env:{}},fetch:async(url,init)=>{writes.push({url,init});return {ok:true,json:async()=>[]};},require(name){if(name==='react')return {useEffect(){},useState(initial){const i=cursor++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return [state[i],v=>state[i]=typeof v==='function'?v(state[i]):v];}};if(name==='react/jsx-runtime')return {jsx:node,jsxs:node,Fragment:'fragment'};if(name==='@/lib/auth-context')return {useAuth:()=>({staff:{id:7,name:'Test staff',email:'staff@example.test',access_level:'member'},userEmail:'staff@example.test'})};if(name==='@/lib/use-record-page')return {useRecordPage:o=>{options=o;return {isDetail:!list,action:list?undefined:'new',showList:list,back(){},header:null};}};if(name==='@/components/dashboard/BackToDashboard')return {default:()=>null};throw Error(name);}});return {writes,render(){cursor=0;return module.exports.default();},open(){options.onNew();},edit(record){options.onEdit(record);},records(records){state[0]=records;state[1]=false;},get ready(){return options.ready;}};}
function all(tree){if(!tree||typeof tree!=='object')return [];if(Array.isArray(tree))return tree.flatMap(all);return [tree,...all(tree.props?.children)];}
test('member opens self-booking form and posts only meeting details to staff endpoint',async()=>{const h=harness();let tree=h.render();assert.equal(h.ready,true);h.open();tree=h.render();assert.ok(all(tree).some(n=>n.type==='form'));assert.equal(all(tree).some(n=>n.props?.name==='participant_email'),false);assert.ok(all(tree).find(n=>n.props?.name==='start_time').props.min);assert.equal(all(tree).find(n=>n.props?.name==='location').props.type,'url');for(const [name,value] of Object.entries({title:'Project discussion',start_time:'2027-01-10T10:00',end_time:'2027-01-10T10:30',notes:'Progress',location:'https://meet.google.com/test-room'})){const input=all(tree).find(n=>n.props?.name===name);input.props.onChange({target:{name,value}});tree=h.render();}await all(tree).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});const post=h.writes.find(w=>w.init?.method==='POST');assert.equal(post.url,'/api/backend/appointments/with-owner');const body=JSON.parse(post.init.body);assert.equal(body.title,'Project discussion');assert.equal(body.meeting_link,'https://meet.google.com/test-room');assert.equal(body.start_time,'2027-01-10T10:00');assert.equal(body.organizer_staff_id,undefined);assert.equal(body.participant_email,undefined);assert.equal(body.participant_staff_id,undefined);});

test('member sees edit/delete only for their own staff bookings',()=>{const h=harness(true);const base={organizer_staff_id:1,participant_staff_id:7,participant_name:'Test staff',participant_email:'staff@example.test',title:'Meeting',appointment_type:'staff_meeting',start_time:'2027-01-10T08:00:00Z',end_time:'2027-01-10T08:30:00Z',status:'confirmed',location:null,notes:null};const own={...base,id:1},other={...base,id:2,participant_staff_id:8},imported={...base,id:3,appointment_type:'google_calendar'};h.records([own,other,imported]);let tree=h.render();all(tree).find(n=>n.type==='select').props.onChange({target:{value:'all'}});tree=h.render();const buttons=all(tree).filter(n=>n.type==='button');assert.equal(buttons.filter(n=>n.props.children==='Edit').length,2);assert.equal(buttons.filter(n=>n.props.children==='Delete').length,2);h.edit(other);tree=h.render();assert.equal(all(tree).some(n=>n.type==='form'),false);h.edit(own);tree=h.render();assert.equal(all(tree).some(n=>n.type==='form'),true);});

test('appointment date filters use the South African day and put today first', () => {
  const h = harness(true, '2027-01-09T22:30:00Z');
  const appointment = (id, title, start_time, status = 'confirmed') => ({
    id, title, start_time, status, end_time: start_time,
    organizer_staff_id: 1, participant_staff_id: 7, appointment_type: 'staff_meeting',
  });

  h.records([
    appointment(1, 'Tomorrow', '2027-01-10T22:00:00Z'),
    appointment(2, 'Today afternoon', '2027-01-10T13:00:00+02:00'),
    appointment(3, 'Yesterday', '2027-01-09T21:59:00Z'),
    appointment(4, 'Today just after midnight', '2027-01-09T22:05:00Z'),
    appointment(5, 'Cancelled today', '2027-01-10T09:00:00+02:00', 'cancelled'),
  ]);
  const titlesIn = (tree, panelIndex) => {
    const panels = all(tree).filter((node) => node.props.className === 'dashboard-panel');
    return all(panels[panelIndex]).filter((node) => node.type === 'h2').map((node) => node.props.children);
  };
  const select = (tree, value) => {
    all(tree).find((node) => node.type === 'select').props.onChange({ target: { value } });
    return h.render();
  };

  let tree = h.render();
  assert.deepEqual(titlesIn(tree, 0), ['Today just after midnight', 'Today afternoon', 'Tomorrow']);

  tree = select(tree, 'today');
  assert.deepEqual(titlesIn(tree, 0), ['Today just after midnight', 'Today afternoon']);
  assert.deepEqual(titlesIn(tree, 2), ['Today just after midnight', 'Cancelled today', 'Today afternoon']);

  tree = select(tree, 'all');
  assert.deepEqual(titlesIn(tree, 2), [
    'Today just after midnight', 'Cancelled today', 'Today afternoon', 'Tomorrow', 'Yesterday',
  ]);
});
