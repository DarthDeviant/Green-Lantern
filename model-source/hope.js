// Build with esbuild like gardner.js. Use ?origin=2011 for the movie-inspired
// pair and ?model=battery for the lantern. window.ready resolves to GLB base64.
import * as T from 'three';
import { fresnel, shadeLens } from './fresnel.js';

// All dimensions in mm. +Z points towards the viewer.
const pi = Math.PI;
function part(parent,g,m,x=0,y=0,z=0){
  const a=new T.Mesh(g,m);
  a.position.set(x,y,z);
  parent.add(a);
  return a;
}
function material(name,color,metalness,roughness,emissive=0){
  return new T.MeshStandardMaterial({name,color,metalness,roughness,emissive,side:T.DoubleSide});
}
function turn(parent,m,profile,front=true,y=0,z=0){
  const obj=part(parent,new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),96),m,0,y,z);
  if(front)obj.rotation.x=pi/2;
  return obj;
}
function surface(parent,m,n,k,p){
  const a=[],idx=[];
  for(let i=0;i<=n;i++)for(let j=0;j<=k;j++){
    const v=a.length/3;
    a.push(...p(i/n,j/k));
    if(i<n&&j<k)idx.push(v,v+k+1,v+1,v+1,v+k+1,v+k+2);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(a,3));
  g.setIndex(idx);g.computeVertexNormals();
  return part(parent,g,m);
}
// Stepped bevels make the four break points of the Hope glyph catch the light.
function glyph(root,m,r,z,h,royal=false){
  function arc(lo,hi,start,end){
    const w=Math.min(.012,(hi-lo)*.19);
    const prof=[[lo,0],[lo,.74],[lo+w,1],[hi-w,1],[hi,.74],[hi,0]];
    const p=(t,b)=>[r*b[0]*Math.cos(t*pi/180),r*b[0]*Math.sin(t*pi/180),z+h*b[1]];
    surface(root,m,Math.ceil((end-start)/4),5,(u,v)=>p(start+u*(end-start),prof[Math.round(v*5)]));
    if(end-start<360)for(const t of [start,end]){
      surface(root,m,1,2,(u,v)=>p(t,prof[u?5-v*2:v*2]));
    }
  }
  if(royal){
    arc(.392,.564,0,360);
    for(const a of [0,180]){
      arc(.776,1.01,a-55,a+55);
      arc(.68,.81,a+(a?41:-55),a+(a?55:-41));
      arc(.532,.815,a+(a?-54:38),a+(a?-38:54));
      arc(.515,.88,a+83,a+97);
      arc(.81,1.016,a+69,a+111);
    }
    return;
  }
  arc(.445,.564,0,360);
  for(const a of [0,180]){
    arc(.862,1,a-55,a+55);
    arc(.728,.88,a+(a?46:-55),a+(a?55:-46));
    arc(.532,.88,a+(a?-52:42),a+(a?-42:52));
    arc(.54,.89,a+84,a+96);
    arc(.863,1,a+69,a+111);

  }
}
function blueRing(legacy){
  const root=new T.Group();
  root.name=legacy?'2011 • Tidal blue':'Hope • sapphire mosaic';
  const silver=material('Hammered silver',legacy?0xbcb8ac:0xcccac6,.95,.265);
  const inner=material('Polished sleeve',0xb0bbc8,.96,.16);
  const midnight=material('Deep blue setting',legacy?0x102f42:0x184464,.48,.24,0x010c1d);
  const enamel=material('Malachite enamel',legacy?0x1a526c:0x238bba,.38,.21,legacy?0x00131d:0x032840);
  const crest=legacy?material('Glacier relief',0x326682,.39,.19,0x02121c):material('Warm gold',0xefbd65,.89,.24,0x3f2608);
  const lens=material('Emerald lens',legacy?0x0889bc:0x46c7f3,.36,.115,legacy?0x00415a:0x0d6688);
  const band=(t,q,d=0)=>{
    const k=.5+.5*Math.cos(t);
    const hammered=legacy ? 0 : .031*Math.sin(37*t+3*q)*Math.cos(14*q-4*t)+.023*Math.sin(79*t-16*q);
    const r=11.62+1.66*k*k-.28*q*q+d+hammered;
    const half=4.65+(legacy?4.85:5.54)*Math.pow(k,1.48);
    return [r*Math.sin(t),q*half,r*Math.cos(t)];
  };
  surface(root,silver,192,32,(a,b)=>band((2*a-1)*pi,2*b-1));
  surface(root,inner,120,3,(a,b)=>{
    const t=(2*a-1)*pi;
    return [10*Math.sin(t),band(t,2*b-1)[1],10*Math.cos(t)];
  });
  for(const s of [-1,1]){
    surface(root,silver,120,8,(u,v)=>{
      const t=(2*u-1)*pi,[x,y,z]=band(t,s),r=10+(Math.hypot(x,z)-10)*v;
      return [r*Math.sin(t),y+s*.19*Math.sin(v*pi),r*Math.cos(t)];
    });
    const side=(u,v,d,w=0)=>band(s*(.395+u*(1.29-.065*v**6)),v*(.675-.075*u+w),d);
    surface(root,legacy?midnight:crest,48,12,(u,v)=>side(u,v*2-1,.115,.08));
    if(legacy){
      surface(root,enamel,50,12,(u,v)=>side(u,v*2-1,.2,.05));
      for(let j=0;j<5;j++)surface(root,silver,42,8,(u,v)=>
        side(.12+.866*u,((j+v*.96)/5-.5)*2,.31+.16*Math.sin(pi*v)));
      for(let j=0;j<4;j++)surface(root,silver,24,7,(u,v)=>{
        const theta=(s<0?pi:0)+(.5-u)*.995,r=9.69+j*.532+v*.519;
        return [r*Math.cos(theta),r*Math.sin(theta),13.83+.17*Math.sin(pi*v)-j*.46];
      });
    }else{
      surface(root,enamel,52,14,(u,v)=>side(u,v*2-1,.175,.008));
      gems(22,13,(u,v,d)=>side(u,v*2-1,.224+d));
      for(const a of [-1,1])surface(root,crest,48,4,(u,v)=>side(u,a*(1.05+.07*v),.24+.08*Math.sin(pi*v)));
    }
  }
  // Cut each tiny sapphire with four planes and a slightly raised table.
  function gems(nx,ny,p){
    let seed=276;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    const points=[],colors=[];
    function tri(a,b,c,v){
      points.push(...a,...b,...c);
      for(let k=0;k<3;k++)colors.push(Math.min(1,v*.86),Math.min(1,v),Math.min(1,.45+v*.63));
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const val=.25+.72*random();
      const pt=(x,y,d)=>p((i+x)/nx,(j+y)/ny,d);
      // Irregular shared edges avoid a tiled, opaque appearance.
      const jitter=(a,b)=>Math.sin(a*35.41+b*91.37)*.235;
      const corners=[[0,0],[1,0],[1,1],[0,1]].map(([x,y])=>{
        const a=x+i,b=y+j;
        return [x+(a>0&&a<nx?jitter(a,b):0),y+(b>0&&b<ny?jitter(b,a+34):0)];
      });
      const ring=corners.map(([x,y])=>pt(x,y,0));
      const height=.049+.086*random();
      const table=corners.map(([x,y])=>pt(.32+x*.36,.32+y*.36,height));
      for(let k=0;k<4;k++){
        const n=(k+1)%4,v=val*(.51+random()*.76);
        tri(ring[k],ring[n],table[n],v);
        tri(ring[k],table[n],table[k],v);
      }
      tri(table[0],table[1],table[2],val);tri(table[0],table[2],table[3],val);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
    const gem=material('Sky sapphire crystal',0x63dcff,.09,.104,0x0a3246);gem.vertexColors=true;gem.transparent=true;gem.opacity=.62;gem.depthWrite=false;
    part(root,g,gem);
  }
  if(legacy){
    turn(root,midnight,[[0,10.35],[8.9,10.35],[9.28,12.36],[9.32,13.5],[9.1,13.95],[0,13.95]]);
    turn(root,enamel,[[0,13.88],[8.85,13.88],[8.72,14.07],[0,14.07]]);
    for(const r of [3.75,4.19,5.62,6.17,6.62,7.27])part(root,new T.TorusGeometry(r,.105,9,88),crest,0,0,14.16);
    glyph(root,midnight,9.83,12.32,1.94,true);
    glyph(root,crest,9.83,14.19,.96,true);
    part(root,new T.TorusGeometry(4.26,.13,12,96),enamel,0,0,15.13);
    part(root,new T.TorusGeometry(5.12,.10,12,96),enamel,0,0,15.14);
    const orb=part(root,new T.SphereGeometry(3.91,48,28),lens,0,0,14.57);
    orb.scale.z=.486;
  }else{
    turn(root,crest,[[0,10.44],[8.05,9.04],[9.76,11.65],[10.08,13.14],[10.14,13.64],[9.96,13.9],[9.72,13.94],[9.57,13.74],[0,13.74]]);
    for(const s of [-1,1])surface(root,crest,64,6,(u,v)=>{
      const t=(.172+.656*u)*pi,r=9.73+.45*v;
      return [r*Math.cos(t),s*r*Math.sin(t),13.95+.13*Math.sin(pi*v)];
    });
    turn(root,midnight,[[0,13.63],[9.79,13.63],[9.75,13.95],[0,13.95]]);
    turn(root,enamel,[[0,13.91],[9.6,13.91],[9.52,14.02],[0,14.02]]);
    gems(64,8,(u,v,d)=>[(3.87+5.7*v)*Math.cos(2*pi*u),(3.87+5.7*v)*Math.sin(2*pi*u),14.04+d]);
    glyph(root,crest,8.84,14.035,.643);
    part(root,new T.TorusGeometry(9.68,.161,10,112),crest,0,0,13.99);
    part(root,new T.TorusGeometry(3.84,.089,10,96),crest,0,0,14.56);
    const optic=fresnel(3.78,14.05,14.59,.407,10);
    lens.vertexColors=true;
    const iris=turn(root,lens,optic.points);
    shadeLens(iris.geometry,optic.transmission,T);
  }
  return root;
}

function blueLantern(legacy){
  const group=new T.Group();
  group.name=legacy?'Hope 2011 • ocean glass':'Hope • silver crest';
  const silver=material('Brushed aluminium',0xe1e6ed,.89,.32);
  const navy=material('Satin gunmetal',0x202d3c,.72,.34);
  const body=material('Cerulean vessel',legacy?0x309ebf:0x339edc,.4,.21,legacy?0x126786:0x135999);
  const glass=material('Aperture glass',legacy?0x50cbee:0x52bdfb,.37,.14,legacy?0x2b99b8:0x228fc5);
  const light=material('Inner reflector',0x62b2dd,.31,.16,0x5bcfff);
  const white=material('Silver insignia',0xe3f4ff,.48,.23,0x477193);
  const lathe=(m,...p)=>turn(group,m,p,false);
  function hoop(m,r,w,y,z=0,vertical=false){
    const o=part(group,new T.TorusGeometry(r,w,12,84),m,0,y,z);
    if(!vertical)o.rotation.x=pi/2;
    return o;
  }
  lathe(navy,[0,-141],[55,-141],[57,-136],[56,-124],[44,-98],[38,-92],[0,-92]);
  lathe(silver,[56,-140],[57.2,-139],[57.2,-134],[56,-133],[55,-132]);
  lathe(silver,[54,-121],[55,-120],[45,-103],[43,-102]);
  hoop(silver,42,1.65,-95);
  lathe(body,[0,-95],[39,-95],[43,-92],[48,-76],[53,-48],[54,-24],[51,0],[41,26],[38,44],[0,44]);
  lathe(navy,[0,42],[39,42],[40,50],[39,53],[41,56],[41,78],[0,78]);
  for(const y of [44,54,77])hoop(silver,y===44?39:41,2.25,y);
  lathe(silver,[0,77],[21,77],[17,85],[11,99],[6,104],[0,104]);
  const handle=hoop(silver,37.5,4.9,113,0,true);handle.scale.y=.773;
  if(legacy)handle.rotation.x=.29;
  for(let i=0;i<7;i++)hoop(glass,39+.137*i*i,1.48,40-i*4.55);
  for(const s of [-1,1]){
    function strut(points,r,m=silver){
      const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(s*x,y,z)));
      part(group,new T.TubeGeometry(curve,36,r,12),m);
    }
    if(legacy){
      for(const d of [-1,1])strut([[32,-34+d*32,55],[50,-34+d*36,41],[69,-34+d*42,8],[58,-34+d*36,-28],[33,-34+d*30,-49]],3.6);
      for(const z of [-3,12]){
        strut([[68,-76,z],[74,-60,z],[78,-34,z],[75,-10,z],[68,8,z]],3.48);
      }
      strut([[31,-66,55],[41,-53,54],[45,-34,54],[41,-15,54],[31,-2,55]],3.2);
    }else{
      strut([[36,-104,0],[66,-70,0],[73,-26,0],[58,21,0],[34,55,0]],5.1);
      for(const y of [-48,-20])hoop(silver,58,2.6,y);
      strut([[43,-73,0],[65,-44,4],[82,-10,0]],4.6,navy);
    }
  }
  const mount=new T.Group();
  mount.position.y=-34;
  group.add(mount);
  turn(mount,body,[[0,30],[37,30],[44,43],[44,50],[42,56],[31,65],[20,68],[0,68]]);
  for(let n=0;n<4;n++)hoop(n%2?glass:body,24+n*5,1.65,-34,67.8-n*3.5,true);
  turn(mount,navy,[[0,66],[20,66],[20,69.1],[0,69.1]]);
  hoop(silver,20,1.28,-34,69.65,true);
  hoop(white,17.15,.98,-34,70.65,true);
  glyph(mount,white,14.05,69.08,2.7);
  turn(mount,glass,[[0,69],[6,69],[5.85,71.6],[0,71.9]]);
  hoop(light,5.6,.35,-34,71.65,true);
  return group;
}

function glb(root){
  const doc={asset:{version:'2.0'},buffers:[{}],bufferViews:[],accessors:[],materials:[],meshes:[],nodes:[],scenes:[{nodes:[]}],scene:0};
  const blocks=[],mats=new Map();
  let length=0;
  function view(a,size=3,position=false){
    const type=a instanceof Float32Array?5126:5125;
    if(type===5125)a=new Uint32Array(a);
    const accessor={bufferView:doc.bufferViews.length,componentType:type,type:size===3?'VEC3':'SCALAR',count:a.length/size};
    doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:a.byteLength});
    length+=a.byteLength;blocks.push(new Uint8Array(a.buffer,a.byteOffset,a.byteLength));
    if(position){
      const min=[Infinity,Infinity,Infinity],max=min.map(v=>-v);
      a.forEach((v,i)=>{min[i%3]=Math.min(v,min[i%3]);max[i%3]=Math.max(v,max[i%3])});
      accessor.min=min;accessor.max=max;
    }
    return doc.accessors.push(accessor)-1;
  }
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(!mats.has(m))mats.set(m,doc.materials.push({name:m.name,doubleSided:true,alphaMode:m.transparent?'BLEND':'OPAQUE',emissiveFactor:m.emissive.toArray(),pbrMetallicRoughness:{baseColorFactor:[...m.color.toArray(),m.opacity],roughnessFactor:m.roughness,metallicFactor:m.metalness}})-1);
    const g=o.geometry.clone().applyMatrix4(o.matrixWorld).scale(.001,.001,.001);
    const a=g.attributes;
    const attributes={POSITION:view(a.position.array,3,true),NORMAL:view(a.normal.array)};
    if(a.color)attributes.COLOR_0=view(a.color.array);
    const prim={attributes,material:mats.get(m)};
    if(g.index)prim.indices=view(g.index.array,1);
    doc.scenes[0].nodes.push(doc.nodes.push({mesh:doc.meshes.push({primitives:[prim]})-1})-1);
  });
  doc.buffers[0].byteLength=length;
  const json=JSON.stringify(doc),n=(json.length+3)&~3;
  const out=new Uint8Array(28+n+length),v=new Uint32Array(out.buffer);
  v.set([0x46546c67,2,out.length,n,0x4e4f534a]);
  out.fill(32,20,20+n);
  for(let i=0;i<json.length;i++)out[i+20]=json.charCodeAt(i);
  v.set([length,0x004e4942],5+n/4);
  let offset=28+n;
  for(const chunk of blocks){out.set(chunk,offset);offset+=chunk.length}
  return out;
}


const options = new URLSearchParams(location.search);
const build = options.get('model') === 'battery' ? blueLantern : blueRing;
const bytes = glb(build(options.get('origin') === '2011'));
const chunks = [];
for (let i = 0; i < bytes.length; i += 24576)
  chunks.push(btoa(String.fromCharCode(...bytes.subarray(i, i + 24576))));
window.ready = Promise.resolve(chunks.join(''));
