import {rise} from './bitraf-plan.mjs'

// U runs along the mural towards the river. V faces out into the lane.
export const angle=Math.atan2(5.9,7.7)
const c=Math.cos(angle),s=Math.sin(angle)
export const approach=(u,v)=>({x:-414.8+c*u-s*v,z:432.1+s*u+c*v,yaw:angle+Math.PI/2})
export const flights=[
 {start:-7.75,end:-3.6,v:5.35,base:0},
 {start:2.4,end:8.8,v:3,base:rise}
]
// Follow Brenneriveien from the bend beside the foot of the stairs.
// Keep the rear bumpers north of the pedestrian approach.
export function bitrafParking(player=0){
 const yaw=Math.atan2(21.3,33.3)
 const along=4.15,across=player===0?2.95:-.15
 return {
  x:-427.5+along*Math.sin(yaw)+across*Math.cos(yaw),
  z:429.9-along*Math.cos(yaw)+across*Math.sin(yaw),
  yaw
 }
}

export function landing(floor){
 const upper=floor===3
 return {...(upper?approach(9.8,1.5):approach(-1.45,-1.4)),
  yaw:upper?angle+Math.PI:angle-Math.PI/2,height:upper?2*rise:rise}
}
export function outside(x,z){
 const u=c*(x+414.8)+s*(z-432.1),v=-s*(x+414.8)+c*(z-432.1)
 const ramp=flights.find(f=>u>=f.start&&u<f.end&&Math.abs(v-f.v)<.84)
 const bridge=u>=-3.6&&u<=-1.6&&v> -2.26&&v<6.18
 const street=u> -1.6&&u<-.27&&Math.abs(v+1.4)<.86
 const branch=u> -1.6&&u<2.4&&Math.abs(v-3)<.84
 const upper=u>=8.8&&u<10.67&&v>.27&&v<3.85
 const height=ramp?ramp.base+rise*(u-ramp.start)/(ramp.end-ramp.start):
  upper?2*rise:bridge||street||branch?rise:0
 const door=street&&u> -1.3?2:upper&&v<1.3?3:0
 return {height,door,ramp:!!ramp,enter:door===2?u>-.8:door===3&&v<.8}
}
