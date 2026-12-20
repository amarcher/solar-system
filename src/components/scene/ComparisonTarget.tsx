import { useFrame, useThree } from '@react-three/fiber';
import { useLayoutEffect, useRef } from 'react';
import type { Mesh } from 'three';
import type { DiameterDisplay, DiameterPair } from '../../voice/diameterPair';
import type { DistanceFrame } from './moonDistance';

export type ComparisonAction = {
  display: DiameterDisplay;
  select: (body: DiameterPair['a']) => void;
};

type Props = ComparisonAction & {frame: DistanceFrame; index:number};

// Screen portraits are orthographic, so a perspective ray through the orbit
// camera would miss them. Project the buttons with the same fit as the shader.
export function ScreenTarget({frame,index,display,select}:Props) {
  const gl=useThree(s=>s.gl);
  const target=useRef<HTMLButtonElement>(null);
  const last=useRef({diameter:0,x:0,y:0,opening:0});
  const action=useRef(select);
  const body=frame.items[index].body;
  useLayoutEffect(()=>{action.current=select;},[select]);
  useLayoutEffect(()=>{
    const root=gl.domElement.closest('[data-solar-canvas]');
    if(!root)return;
    const button=document.createElement('button');
    target.current=button;
    last.current.diameter=0;
    button.className='comparison-target';
    const item=frame.items[index];
    if (item.extent>item.radius) {
      const band=document.createElement('span');
      band.style.cssText='position:absolute;left:50%;top:50%;border-radius:50%;';
      button.append(band);
    }
    button.setAttribute('aria-label','Focus '+body.name+' in orbit');
    const aim=(e:PointerEvent)=>display.pointers.aim(e.pointerId,body.id,5000);
    button.onpointerenter=aim;
    button.onpointerleave=e=>display.pointers.leave(e.pointerId,body.id);
    let press: {pointer:number;x:number;y:number;last:number;lastY:number;dragged:boolean}|undefined;
    button.onpointerdown=e=>{
      if (!e.isPrimary || e.button!==0) return;
      press={pointer:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,lastY:e.clientY,dragged:false};
      button.setPointerCapture(e.pointerId);
    };
    button.onpointermove=e=>{
      aim(e);
      if (!press || press.pointer!==e.pointerId || !button.hasPointerCapture(e.pointerId))return;
      if (!press.dragged && Math.hypot(e.clientX-press.x,e.clientY-press.y)<7)return;
      press.dragged=true;
      display.turn(body.id,(press.last-e.clientX)/(Math.PI*Math.max(96,frame.scale*frame.items[index].radius)));
      display.tip(body.id,2*(e.clientY-press.lastY)/Math.max(96,frame.scale*frame.items[index].radius));
      press.lastY=e.clientY;
      press.last=e.clientX;
    };
    button.onpointercancel=()=>{press=undefined;};
    button.onclick=e=>{
      if (!e.detail || (press && !press.dragged)) action.current(body);
      press=undefined;
    };
    root.append(button);
    return ()=>{button.remove();target.current=null;};
  },[body,display,frame,gl,index]);
  useFrame(()=>{
    const button=target.current;
    if(!button)return;
    const item=frame.items[index];
    const diameter=Math.max(44,item.radius*frame.scale);
    const offset=item.x*frame.scale/2;
    const x=offset*Math.cos(frame.angle), y=-offset*Math.sin(frame.angle);
    const prev=last.current;
    const opening=display.opening(body.id);
    if (diameter===prev.diameter && x===prev.x && y===prev.y && opening===prev.opening) return;
    const band=button.firstElementChild as HTMLElement | null;
    if (band) {
      band.style.width=item.extent*frame.scale+'px';
      band.style.height=Math.max(12,item.extent*frame.scale*Math.abs(Math.sin(opening)))+'px';
      band.style.transform='translate(-50%,-50%)';
    }
    prev.opening=opening;
    prev.x=x;
    prev.y=y;
    prev.diameter=diameter;
    button.style.width=diameter+'px';
    button.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%)';
  });
  return null;
}

// The touch volume follows the actual 3D sphere even during a pullback.
// At extreme scale the Moon would otherwise be smaller than the aiming dot.
export function RoomTarget({frame,index,display,select}:Props) {
  const ref=useRef<Mesh>(null);
  const ring=useRef<Mesh>(null);
  const body=frame.items[index].body;
  useFrame(()=>{
    const mesh=ref.current;
    if(!mesh?.parent || !ring.current)return;
    const {x,radius}=frame.items[index];
    const size=Math.max(radius,.024/mesh.parent.scale.x);
    mesh.position.x=x;
    mesh.scale.setScalar(size);
    ring.current.position.x=x;
    ring.current.scale.setScalar(size*1.045);
  });
  return <>
    <mesh ref={ref} name={'Compare target '+body.id}
      onPointerMove={e=>{
        e.stopPropagation();
        display.pointers.aim(e.pointerId,body.id);
        if (ring.current) ring.current.visible=true;
      }}
      onPointerOut={e=>{
        display.pointers.leave(e.pointerId,body.id);
        if (ring.current) ring.current.visible=false;
      }}
      onPointerDown={e=>{e.stopPropagation();select(body);}}>
      <sphereGeometry args={[1,32,20]}/>
      <meshBasicMaterial colorWrite={false} depthWrite={false}/>
    </mesh>
    <mesh ref={ring} visible={false} raycast={()=>{}}>
      <ringGeometry args={[.98,1,96]}/>
      <meshBasicMaterial color="#ffda96" toneMapped={false}/>
    </mesh>
  </>;
}
