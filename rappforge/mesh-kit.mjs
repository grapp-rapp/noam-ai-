// Original low-poly assets. Coordinates are right-handed, nose along -Z, Y up.
// Each vertex is position, outward normal, sRGB and emission. No external data.
export function makeMeshes(){
 const meshes={},turn=Math.PI*2,{sin,cos}=Math,up=[0,1,0],aft=[0,0,1],fore=[0,0,-1],sides=[-1,1];
 const pearl=0xf7f8ef,ice=0xd7e3f2,steel=0x738399,gun=0x38465e,dark=0x172338,black=0x080e1e,
       flame=0xef311d,orange=0xff7624,blue=0x00ceff,white=0xe1ffff;
 let v=[];
 function store(id){meshes[id]=new Float32Array(v);v=[]}
 function tri(a,b,c,col,d,e=0){
  const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],w=c[1]-a[1],k=c[2]-a[2];
  let X=y*k-z*w,Y=z*u-x*k,Z=x*w-y*u;
  const r=Math.hypot(X,Y,Z);
  if(r<1e-10)return;
  if(X*d[0]+Y*d[1]+Z*d[2]<0){[b,c]=[c,b];X=-X;Y=-Y;Z=-Z}
  for(const t of [a,b,c])v.push(t[0],t[1],t[2],X/r,Y/r,Z/r,(col>>16&255)/255,(col>>8&255)/255,(col&255)/255,e)
 }
 function face(points,col,d,e=0){
  for(let j=2;j<points.length;j++)tri(points[0],points[j-1],points[j],col,d,e)
 }
 function plate(points,normal,h,col,edge=dark){
  const neg=normal.map(q=>-q);
  const floor=points.map(p=>p.map((q,i)=>q-h*normal[i]));
  face(points,col,normal);face(floor,edge,neg);
  const center=[0,1,2].map(i=>points.reduce((sum,p)=>sum+p[i],0)/points.length);
  for(let i=0;i<points.length;i++){
   const j=(i+1)%points.length;
   face([points[i],points[j],floor[j],floor[i]],edge,center.map((t,k)=>(points[i][k]+points[j][k])*.5-t))
  }
 }
 function box(x,y,z,w,h,l,col,edge=col){
  const a=w*.5,b=l*.5,k=y+h*.5;
  plate([[x-a,k,z-b],[x+a,k,z-b],[x+a,k,z+b],[x-a,k,z+b]],up,h,col,edge)
 }
 // Elliptic sections of a fuselage. Last two entries describe the material to the next station.
 function hull(profile,count=10,caps=true){
  let old,prev;
  for(const st of profile){
   const [z,x,y,w,h,col,em]=st;
   const row=Array.from({length:count},(_,j)=>{
    const a=(j+.5)*turn/count;
    return [x+w*sin(a),y+h*cos(a),z]
   });
   if(!prev&&caps)face(row,col,fore,em);
   if(prev)for(let j=0;j<count;j++){
    const i=(j+1)%count,a=(j+1)*turn/count;
    face([old[j],row[j],row[i],old[i]],prev[5],[sin(a),cos(a),0],prev[6]);
   }
   old=row;prev=st;
  }
  if(caps)face(old,prev[5],aft,prev[6])
 }
 // Cinder interceptor. Separate cockpit glazing, shoulder nacelles and inset twin ion thrusters.
 hull([[-1.14,0,.018,.009,.011,dark],[-1.005,0,.021,.055,.039,ice],[-.71,0,.024,.10,.069,pearl],
       [-.38,0,.019,.16,.107,pearl],[-.11,0,.016,.202,.133,ice],[.19,0,.011,.224,.125,pearl],
       [.53,0,.007,.177,.101,steel],[.71,0,.017,.126,.072,gun],[.86,0,.018,.048,.049,black]],10);
 hull([[-.84,0,.066,.015,.01,steel],[-.72,0,.093,.057,.04,0x255278],[-.51,0,.12,.095,.069,0x126191],
       [-.46,0,.123,.103,.075,0x114975],[-.285,0,.127,.106,.071,0x0d2c52],[-.13,0,.121,.082,.049,black],[-.065,0,.113,.044,.04,gun]],10);
 for(const side of sides){
  const pair=(x,y,z)=>[x*side,y,z];
  const line=(pts,col,e=0,dir=up)=>face(pts.map(p=>pair(...p)),col,dir,e);
  line([[.023,.166,-.609],[.055,.176,-.472],[.058,.185,-.382],[.044,.189,-.458]],0x91f7ff,.45);
  line([[.014,.075,-.852],[.078,.117,-.518],[.125,.119,-.276],[.115,.082,-.504]],flame);
  // Ceramic delta wing and movable trailing surfaces.
  const wing=(points,col,raised=0,thick=0,e=0)=>{
   const poly=points.map(([x,z])=>pair(x,.040+.022*x+raised,z));
   if(thick)plate(poly,up,thick,col,gun);else face(poly,col,up,e)
  };
  wing([[.085,-.7],[.24,-.545],[.984,.467],[1,.707],[.422,.565],[.13,.6]],ice,0,.067);
  wing([[.252,-.516],[.955,.442],[.708,.402],[.343,-.106]],pearl,.005);
  wing([[.138,-.614],[.211,-.563],[.482,-.189],[.399,-.156]],flame,.009);
  wing([[.415,-.179],[.459,-.214],[.875,.381],[.78,.354]],flame,.012);
  wing([[.457,-.135],[.503,-.114],[.822,.34],[.787,.322]],orange,.016);
  wing([[.36,-.114],[.73,.382],[.382,.315]],0xb4c4d6,.011);
  wing([[.429,.089],[.598,.329],[.425,.303]],gun,.014);
  for(let i=0;i<5;i++){
   const x=.437+i*.022;
   wing([[x,.177+i*.029],[x+.012,.191+i*.029],[x+.012,.286+i*.005],[x,.284+i*.005]],black,.018)
  }
  wing([[.408,.337],[.984,.457],[.993,.689],[.415,.551]],dark,.018);
  wing([[.469,.367],[.702,.416],[.71,.605],[.461,.539]],steel,.021);
  wing([[.711,.42],[.887,.459],[.914,.657],[.725,.608]],pearl,.021);
  wing([[.902,.46],[.983,.475],[1,.69],[.931,.664]],flame,.024);
  wing([[.478,.487],[.697,.548],[.697,.572],[.478,.507]],pearl,.026);
  wing([[.792,.325],[.868,.333],[.939,.422],[.864,.41]],flame,.016);
  // Wingtip lights, rear stabilizers and armored tail fins.
  hull([[.339,side*.973,.061,.008,.014,gun],[.51,side*.973,.063,.024,.027,flame],[.714,side*.973,.065,.021,.021,blue],[.745,side*.973,.065,.015,.013,white,1]],6);
  wing([[.305,.502],[.587,.696],[.668,.907],[.326,.838]],ice,-.058,.031);
  wing([[.379,.681],[.62,.802],[.661,.899],[.389,.842]],flame,-.05);
  const fin=(points,col,off=0,e=0)=>{
   const p=points.map(([y,z])=>pair(.337+y*.397+off,y,z));
   if(!off)plate(p,[side,0,0],.021,col,gun);else face(p,col,[side*Math.sign(off),.4,.07],e)
  };
  fin([[.062,-.016],[.38,.547],[.373,.741],[.062,.761]],pearl);
  for(const k of [.006,-.027]){
   fin([[.246,.334],[.379,.551],[.372,.739],[.328,.740]],flame,k);
   fin([[.108,.218],[.216,.376],[.315,.727],[.244,.696]],dark,k);
   fin([[.135,.431],[.201,.548],[.205,.71],[.151,.738]],flame,k);
  }
  const x=side*.285;
  hull([[-.378,x,0,.079,.063,gun],[-.334,x,0,.129,.094,steel],[-.268,x,0,.154,.122,pearl],
        [.077,x,0,.161,.141,ice],[.335,x,0,.153,.153,flame],[.506,x,0,.147,.151,orange],
        [.536,x,0,.141,.143,pearl],[.662,x,0,.133,.129,gun],[.703,x,0,.127,.128,dark],
        [.764,x,0,.136,.126,steel],[.793,x,0,.137,.132,gun],[.887,x,0,.116,.12,dark],[.91,x,0,.119,.118,black]],12);
  line([[.239,.124,-.193],[.313,.123,-.213],[.323,.152,.277],[.27,.154,.259]],flame);
  line([[.261,.137,-.042],[.304,.137,-.042],[.302,.153,.209],[.281,.153,.202]],pearl);
  hull([[.897,x,0,.116,.117,steel],[.933,x,0,.113,.114,dark],[.947,x,0,.097,.097,0x008fff,.88],[.95,x,0,.084,.084,blue,1]],16);
  hull([[.95,x,0,.069,.069,0x74edff,1],[.953,x,0,.057,.057,white,1]],12);
  for(let j=0;j<12;j++){
   const a=j*turn/12;
   const nozzle=(b,r,z)=>[x+sin(b)*r,cos(b)*r,z];
   face([nozzle(a-.158,.139,.803),nozzle(a+.158,.139,.803),nozzle(a+.145,.123,.921),nozzle(a-.145,.123,.921)],j%3?steel:dark,[sin(a),cos(a),0]);
   face([nozzle(a-.17,.115,.931),nozzle(a+.17,.115,.931),nozzle(a+.16,.099,.948),nozzle(a-.16,.099,.948)],j%2?blue:0x60efff,aft,.78)
  }
 }
 hull([[-.124,0,.131,.054,.019,ice],[.077,0,.137,.094,.046,flame],[.214,0,.118,.101,.051,dark],[.590,0,.085,.079,.038,gun],[.742,0,.072,.041,.025,blue,.82]],8);
 for(let i=0;i<6;i++)box(0,.169-i*.0069,.254+i*.049,.135-i*.006,.009,.019,steel,black);
 box(0,.125,.581,.068,.008,.014,blue);
 store('jet');

 // Gate with luminous rails on both sides. Radial shoulder bevels catch light from above.
 const gate=(angle,r,z)=>[r*cos(angle),r*sin(angle),z];
 for(let i=0;i<40;i++){
  const a=turn*(i+.016)/40,b=turn*(i+.984)/40,t=(a+b)*.5;
  const arc=(l,h,z1,z2,col,d,em=0)=>face([gate(a,l,z1),gate(b,l,z1),gate(b,h,z2),gate(a,h,z2)],col,d,em);
  const out=[cos(t),sin(t),0],inside=[-cos(t),-sin(t),0];
  const hub=i%5===0,outer=hub?1:.966;
  arc(.85,.85,-.036,.036,blue,inside,1);
  arc(outer,outer,-.036,.036,gun,out);
  for(const z of sides){
   const norm=[0,0,z],k=z*.036;
   arc(.85,.876,k,k,white,norm,1);
   arc(.876,.899,k,k*1.45,blue,norm,.82);
   arc(.899,.928,k*1.45,k*1.45,hub?orange:dark,norm,hub?.39:0);
   arc(.928,outer,k*1.45,k,hub?pearl:i%5===1||i%5===4?blue:steel,norm,hub?.08:i%5===1||i%5===4?.66:0)
  }
  if(hub)for(const j of [-1,1]){
   const u=j>0?b:a;
   face([gate(u,.93,.038),gate(u,1,.036),gate(u,1,-.036),gate(u,.93,-.038)],gun,[-sin(u)*j,cos(u)*j,0])
  }
 }
 store('ring');

 function roundY(x,z,y,r,i,k){return [x+r*cos(i*turn/k),y,z+r*sin(i*turn/k)]}
 function lathe(y0,r0,y1,r1,count,col,em=0){
  for(let i=0;i<count;i++){
   const u=(i+.5)*turn/count;
   face([roundY(0,0,y0,r0,i,count),roundY(0,0,y0,r0,i+1,count),roundY(0,0,y1,r1,i+1,count),roundY(0,0,y1,r1,i,count)],Array.isArray(col)?col[i%col.length]:col,[cos(u),0,sin(u)],em)
  }
 }
 let seed=882;
 const noise=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 let prev=[];
 for(let j=0;j<=6;j++){
  const row=[];
  for(let i=0;i<12;i++){
   const r=.74+noise()*.26,k=Math.PI*j/6;
   row.push(j===0?[0,-.83,0]:j===6?[.09,.87,0]:roundY(0,0,-r*cos(k),r*sin(k),i+j*.47,12));
  }
  if(j)for(let i=0;i<12;i++){
   const k=(i+1)%12,p=[row[i],row[k],prev[k],prev[i]];
   const col=[0x6d6076,0x625a71,0x403f57,0x826875,0x575264,0x484359];
   for(let q=1;q<=2;q++)tri(p[0],p[q],p[q+1],col[(noise()*6)|0],p[q]);
  }
  prev=row;
 }
 store('rock');
 lathe(-1,0,-.12,.74,7,[0x4778ff,0x0857ac,0x07d8e6],.41);
 lathe(-.12,.74,.36,.69,7,[0x17eeed,0x2d73ef,0xb8fcfb],.55);
 lathe(.36,.69,.89,.19,7,[0xdafefe,0x72cefc,0x5d8dff],.53);
 lathe(.89,.19,.92,0,7,white,.81);
 store('gem');
 lathe(-1,.082,.25,.042,6,0x59392b);
 for(let i=0;i<4;i++){
  const low=-.67+.307*i,w=.579-.093*i;
  lathe(low,w,low+.75,0,9,[0x14866f,0x166353,0x30765a,0x165d4a,0x3d8065]);
  lathe(low-.04,0,low,w,9,0x0b473d);
 }
 store('pine');
 box(0,-.19,0,.6,1.62,.6,steel,gun);
 for(let i=0;i<10;i++)box(0,-.86+i*.15,0,.606,.066,.606,gun,i%3===0?0x4884a2:0x30466a);
 box(0,.59,0,.629,.089,.629,ice,dark);box(0,.696,0,.387,.166,.387,ice,steel);
 box(0,.89,0,.024,.24,.024,steel);
 hull([[0,0,1,.041,.041,flame,1],[.03,0,1,.039,.039,orange,1]],6);
 store('tower');
 box(0,-.12,0,1.01,.32,1.67,dark,gun);box(0,.035,0,1.035,.14,1.59,orange,flame);
 hull([[-.679,0,.128,.49,.121,black],[-.295,0,.223,.44,.27,0x236289],[.357,0,.219,.44,.273,gun],[.64,0,.108,.493,.153,black]],8);
 box(0,.466,.034,.66,.05,.604,ice,steel);box(0,.509,-.239,.638,.056,.067,gun,black);
 for(const s of sides){
  for(const z of [-.52,.54]){
   for(let i=0;i<12;i++){
    const angle=i*turn/12,t=angle+turn/12;
    const tire=(u,x,r)=>[s*x,-.201+cos(u)*r,z+sin(u)*r];
    face([tire(angle,.424,.253),tire(angle,.651,.253),tire(t,.651,.253),tire(t,.424,.253)],i%2?dark:black,[0,cos(angle),sin(angle)]);
    face([tire(angle,.651,.253),tire(angle,.663,.148),tire(t,.663,.148),tire(t,.651,.253)],black,[s,0,0]);
    tri(tire(angle,.663,.148),tire(t,.663,.148),tire(0,.68,0),i%2?steel:gun,[s,0,0]);
    tri(tire(angle,.424,.253),tire(t,.424,.253),tire(0,.424,0),dark,[-s,0,0])
   }
  }
  for(const z of sides){
   const lamp=(x,y)=>[x*s,y,z*.846];
   face([lamp(.26,-.029),lamp(.468,-.029),lamp(.468,-.106),lamp(.26,-.106)],z>0?flame:white,[0,0,z],1)
  }
 }
 store('rover');
 return meshes
}
