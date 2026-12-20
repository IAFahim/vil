import * as T from '../vendor/three-0.180.0/build/three.module.min.js';
import {unionShapes} from './union-court-surface.mjs';
export const dressUnits={
 ...unionShapes,
 box:new T.BoxGeometry(1,1,1),
 pole:new T.CylinderGeometry(.5,.58,1,7),
 tuft:new T.IcosahedronGeometry(1,1)
};
