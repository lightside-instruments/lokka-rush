import * as THREE from 'three'
import {rise} from '../bitraf-plan.mjs'

// Inner wall faces in BV9 drawing units. The host owns placement and circulation.
const placements = {
  217: {level: 0, left: 280, top: 109, right: 477, bottom: 227, preview: {x: 455, z: 212, yaw: -0.85}}
}

export function roomBounds(number) {
  const {left,top,right,bottom,level}=placements[number]
  return {left,top,right,bottom,level}
}

export function roomPreview(number) {
  const room = placements[number]
  return room?.preview && {...room.preview, level: room.level}
}

// Red starts near the entrance, Blue in the aisle by the workbench.
export function roomStart(player, multiplayer) {
  const red = roomPreview(217)
  if (!multiplayer) return red
  const blue = {level: red.level, x: 373, z: 186}
  const [here, other] = player ? [blue, red] : [red, blue]
  return {...here, yaw: Math.atan2(other.x - here.x, here.z - other.z)}
}

export function inRoom(number,position) {
  const room = placements[number]
  return !!room && position?.level === room.level &&
    position.x >= room.left && position.x <= room.right &&
    position.z >= room.top && position.z <= room.bottom
}

export function mountRooms(parent, modules, switches = []) {
  const obstacles = [[], []]
  for (const [number, room] of Object.entries(placements)) {
    const model = modules[`./bitraf/${number}/index.mjs`]
    if (!model) continue // A checkout without this module keeps the empty room.
    const {level, left, top, right, bottom} = room
    const {width, depth, height} = model.size
    if (width !== (right-left)/32 || depth !== (bottom-top)/32 || !Number.isFinite(height) || height <= 0 || height > rise) {
      throw new RangeError(`Bitraf ${number} does not fit its floor plan`)
    }
    const group = new THREE.Group()
    group.name = `Bitraf ${number}`
    group.position.set(left/32, level*rise, top/32)
    function block(x0, z0, x1, z1) {
      if (![x0,z0,x1,z1].every(Number.isFinite) ||
          x0 < 0 || x1 > width || z0 < 0 || z1 > depth || x0 >= x1 || z0 >= z1) {
        throw new RangeError(`Invalid obstacle in Bitraf ${number}`)
      }
      obstacles[level].push([left+x0*32, top+z0*32, left+x1*32, top+z1*32])
    }
    const light = model.build({THREE, group, block})
    if (light?.setLight) {
      switches.push({
        number, group, size: model.size, setLight: light.setLight,
        reachable(position) {
          return inRoom(number, position) && Math.hypot(
            (position.x-room.left)/32-light.x, (position.z-room.top)/32-light.z
          ) <= 1.15
        }
      })
    }
    parent.add(group)
  }
  return obstacles
}
