/* ==========================================================
   templates.js – ready-made layouts for common Pakistani plots.
   Coordinates in feet; (0,0) = back-left, road at the bottom.
   These are starting points for ideas, not approved drawings.
   ========================================================== */
import { createPlan, createFloor, makeRoom, makeDoor, makeWindow, makeFurniture } from './model.js';
import { FURNITURE } from './furniture.js';

const R = (x, y, w, h, name, type) => makeRoom(x, y, w, h, name, type);
const D = (x, y, rot, w = 3) => makeDoor(x, y, rot, w);
const W = (x, y, rot, w = 4) => makeWindow(x, y, rot, w);
const F = (type, x, y, rot = 0, w, h) => makeFurniture(type, x, y, w ?? FURNITURE[type].w, h ?? FURNITURE[type].h, rot);

function plan(name, w, h, floors) {
  const p = createPlan({ name, w, h });
  p.floors = floors.map(([fname, items]) => createFloor(fname, items));
  return p;
}

/* ---------- 3 Marla (20 × 34) ---------- */
function marla3() {
  return plan('3 Marla house', 20, 34, [[
    'Ground floor', [
      R(0, 0, 12, 12, 'Bedroom', 'bedroom'), R(12, 0, 4, 7, 'Bath', 'bath'), R(16, 0, 4, 12, 'Stairs', 'stairs'),
      R(12, 7, 4, 5, 'Store', 'store'), R(0, 12, 12, 12, 'Lounge', 'lounge'), R(12, 12, 8, 8, 'Kitchen', 'kitchen'),
      R(12, 20, 3, 6, 'Passage', 'passage'), R(15, 20, 5, 6, 'Bath', 'bath'), R(0, 24, 12, 10, 'Bedroom 2', 'bedroom'),
      R(12, 26, 8, 8, 'Porch', 'porch'),
      D(9, 12, 0), D(12, 4.5, 90, 2.5), D(14, 12, 0, 2.5), D(12, 16, 90), D(15, 23, 90, 2.5),
      D(4, 24, 180), D(12, 22, 270, 2.5), D(13.5, 26, 0, 2.5),
      W(6, 0, 0), W(0, 18, 90), W(0, 29, 90), W(6, 34, 0),
      F('bedDouble', 6, 3.8), F('wardrobe', 1.4, 8, 90), F('tvUnit', 6, 13.2), F('coffeeTable', 6, 18.5), F('sofa3', 6, 22.2, 180),
      F('counter', 16, 13.4, 0, 7.4, 2), F('stove', 14.3, 13.4), F('kitchenSink', 17.8, 13.4), F('fridge', 18.5, 18.5),
      F('toilet', 14, 1.6), F('toilet', 18.4, 21.6), F('basin', 18.4, 25, 180),
      F('stairsUp', 18, 6, 0, 3.5, 11.4), F('bedDouble', 6, 30.4), F('motorbike', 16, 30), F('gate', 16, 34, 0, 7, 1),
    ],
  ]]);
}

/* ---------- 5 Marla (25 × 45), double storey ---------- */
function marla5() {
  return plan('5 Marla double storey', 25, 45, [
    ['Ground floor', [
      R(0, 0, 14, 13, 'Bedroom 1', 'bedroom'), R(14, 0, 6, 8, 'Bath', 'bath'), R(20, 0, 5, 13, 'Stairs', 'stairs'),
      R(14, 8, 6, 5, 'Store', 'store'), R(0, 13, 15, 14, 'TV Lounge', 'lounge'), R(15, 13, 10, 9, 'Kitchen', 'kitchen'),
      R(15, 22, 4, 5, 'Store', 'store'), R(19, 22, 6, 5, 'Bath', 'bath'), R(0, 27, 12, 13, 'Bedroom 2', 'bedroom'),
      R(12, 27, 13, 6, 'Passage', 'passage'), R(12, 33, 13, 12, 'Car porch', 'porch'), R(0, 40, 12, 5, 'Lawn', 'lawn'),
      D(11, 13, 0), D(14, 5.5, 90, 2.5), D(16.8, 13, 0, 2.5), D(15, 17.5, 90), D(22, 27, 0, 2.5), D(17, 27, 0, 2.5),
      D(4, 27, 180), D(13.6, 27, 0, 2.5), D(18.5, 33, 0, 3.5),
      W(7, 0, 0), W(0, 33, 90), W(0, 20, 90, 5), W(25, 17.5, 90, 3), W(6, 40, 0),
      F('bedDouble', 7, 3.8), F('sideTable', 2.8, 1.4), F('sideTable', 11.2, 1.4), F('wardrobe', 1.4, 9, 90),
      F('toilet', 18.6, 1.6), F('basin', 17, 7, 180),
      F('stairsUp', 22.5, 6.5, 0, 4, 12), F('tvUnit', 7.5, 14.2), F('coffeeTable', 7.5, 20), F('sofa3', 7.5, 24.8, 180), F('sofa1', 2, 20, 90),
      F('counter', 20, 14.4), F('stove', 18, 14.4), F('kitchenSink', 22.4, 14.4), F('fridge', 23.4, 20.4), F('toilet', 22, 23.6),
      F('bedDouble', 6, 31), F('car', 18.5, 39, 0, 5.6, 11.4), F('plant', 2, 42.5), F('plant', 10, 42.5), F('gate', 18.5, 45, 0, 11, 1),
    ]],
    ['First floor', [
      R(0, 0, 14, 13, 'Bedroom 3', 'bedroom'), R(14, 0, 6, 8, 'Bath', 'bath'), R(20, 0, 5, 13, 'Stairs', 'stairs'),
      R(14, 8, 6, 5, 'Laundry', 'laundry'), R(0, 13, 15, 14, 'Family lounge', 'lounge'), R(15, 13, 10, 12, 'Bedroom 4', 'bedroom'),
      R(15, 25, 4, 8, 'Passage', 'passage'), R(19, 25, 6, 8, 'Bath', 'bath'), R(0, 27, 15, 13, 'Bedroom 5', 'bedroom'),
      R(15, 33, 10, 12, 'Terrace', 'terrace'), R(0, 40, 15, 5, 'Balcony', 'terrace'),
      D(11, 13, 0), D(14, 5.5, 90, 2.5), D(16.8, 13, 0, 2.5), D(15, 19, 90), D(19, 29, 90, 2.5),
      D(4, 27, 180), D(17, 33, 180, 2.5), D(7.5, 40, 180, 4),
      W(7, 0, 0), W(0, 20, 90, 5), W(25, 19, 90), W(0, 33, 90),
      F('bedDouble', 7, 3.8), F('wardrobe', 1.4, 9, 90), F('toilet', 18.6, 1.6), F('washer', 17, 11.6),
      F('floorSeating', 7.5, 20), F('tvUnit', 7.5, 14.2), F('bedDouble', 20, 17.5), F('toilet', 23.6, 29),
      F('bedDouble', 7.5, 31.2), F('desk', 3, 37.5), F('plant', 17, 43), F('waterTank', 22, 36),
    ]],
  ]);
}

/* ---------- 10 Marla (35 × 65) ---------- */
function marla10() {
  return plan('10 Marla house', 35, 65, [[
    'Ground floor', [
      R(0, 0, 14, 15, 'Master bedroom', 'bedroom'), R(14, 0, 7, 8, 'Bath', 'bath'), R(14, 8, 7, 7, 'Dressing', 'dress'),
      R(21, 0, 14, 15, 'Bedroom 2', 'bedroom'), R(0, 15, 19, 16, 'TV Lounge', 'lounge'), R(19, 15, 10, 10, 'Kitchen', 'kitchen'),
      R(29, 15, 6, 8, 'Bath', 'bath'), R(29, 23, 6, 8, 'Laundry', 'laundry'), R(19, 25, 10, 6, 'Passage', 'passage'),
      R(0, 31, 17, 15, 'Drawing room', 'drawing'), R(17, 31, 5, 14, 'Stairs', 'stairs'), R(22, 31, 13, 14, 'Guest bedroom', 'bedroom'),
      R(18, 45, 10, 7, 'Entrance', 'passage'), R(28, 45, 7, 7, 'Guest bath', 'bath'), R(0, 46, 18, 19, 'Car porch', 'porch'),
      R(18, 52, 17, 13, 'Lawn', 'lawn'),
      D(10, 15, 0), D(14, 4, 90, 2.5), D(14, 11.5, 90, 2.5), D(25, 15, 0), D(19, 20, 90), D(29, 19, 90, 2.5), D(29, 27, 90, 2.5),
      D(10, 31, 180, 3.5), D(26, 31, 0), D(26, 45, 0), D(28, 48.5, 90, 2.5), D(23, 52, 0, 4), D(18, 49, 270, 3),
      W(7, 0, 0, 5), W(28, 0, 0, 5), W(0, 22, 90, 5), W(0, 38, 90, 5), W(35, 38, 90), W(35, 19, 90, 3),
      F('bedDouble', 7, 3.8), F('wardrobe', 1.4, 10, 90), F('sideTable', 2.6, 1.4), F('sideTable', 11.4, 1.4),
      F('toilet', 19, 1.6), F('shower', 15.8, 1.8), F('bedDouble', 28, 3.8), F('wardrobe', 33.6, 10, 270),
      F('tvUnit', 9.5, 16.2), F('sofa3', 9.5, 28.3, 180), F('sofa1', 2, 22.5, 90), F('coffeeTable', 9.5, 24),
      F('counter', 24, 16.4), F('stove', 21.5, 16.4), F('kitchenSink', 26.5, 16.4), F('fridge', 27.5, 23.4), F('dining4', 23, 21.3),
      F('toilet', 32, 16.6), F('washer', 32, 29.6),
      F('sofa3', 8.5, 32.9), F('sofa1', 2.2, 38.5, 90), F('sofa1', 14.8, 38.5, 270), F('coffeeTable', 8.5, 38.5),
      F('stairsUp', 19.5, 38, 0, 4, 13), F('bedDouble', 28.5, 35), F('toilet', 33, 47.5, 270),
      F('car', 4.8, 54.8), F('car', 13.2, 54.8), F('tree', 29, 59), F('plant', 21, 62), F('gate', 9, 65, 0, 16, 1),
    ],
  ]]);
}

/* ---------- 1 Kanal (50 × 90) ---------- */
function kanal1() {
  return plan('1 Kanal house', 50, 90, [[
    'Ground floor', [
      R(0, 0, 17, 18, 'Master bedroom', 'bedroom'), R(17, 0, 8, 9, 'Bath', 'bath'), R(17, 9, 8, 9, 'Dressing', 'dress'),
      R(25, 0, 16, 18, 'Bedroom 2', 'bedroom'), R(41, 0, 9, 9, 'Bath', 'bath'), R(41, 9, 9, 9, 'Dressing', 'dress'),
      R(0, 18, 24, 22, 'Family lounge', 'lounge'), R(24, 18, 14, 14, 'Kitchen', 'kitchen'), R(38, 18, 6, 8, 'Store', 'store'),
      R(44, 18, 6, 8, 'Laundry', 'laundry'), R(38, 26, 12, 14, 'Servant quarter', 'servant'), R(24, 32, 14, 12, 'Dining', 'dining'),
      R(0, 40, 22, 18, 'Drawing room', 'drawing'), R(22, 44, 5, 14, 'Stairs', 'stairs'), R(27, 44, 9, 14, 'Entrance hall', 'passage'),
      R(36, 44, 14, 14, 'Guest bedroom', 'bedroom'), R(36, 58, 8, 8, 'Guest bath', 'bath'), R(0, 58, 24, 22, 'Car porch', 'porch'),
      R(24, 66, 26, 24, 'Front lawn', 'lawn'), R(0, 80, 24, 10, 'Green belt', 'lawn'),
      D(12, 18, 0, 3.5), D(17, 5, 90, 2.5), D(17, 13, 90, 2.5), D(30, 18, 0, 3.5), D(41, 5, 90, 2.5), D(41, 13, 90, 2.5),
      D(24, 24, 90), D(40.5, 26, 0, 2.5), D(46.5, 26, 0, 2.5), D(38, 34, 270), D(31, 32, 180, 4), D(31, 44, 0, 5),
      D(11, 40, 180, 4), D(36, 50, 90), D(40, 58, 0, 2.5), D(31.5, 58, 0, 4.5), D(27, 51, 270, 3.5),
      W(8, 0, 0, 6), W(33, 0, 0, 6), W(0, 29, 90, 6), W(0, 49, 90, 6), W(50, 50, 90, 5), W(50, 33, 90, 4), W(11, 58, 0, 6),
      F('bedDouble', 8.5, 4), F('sideTable', 4.3, 1.4), F('sideTable', 12.7, 1.4), F('wardrobe', 8.5, 16.6, 180), F('sofa1', 14.5, 11, 270),
      F('bathtub', 21, 1.9), F('toilet', 23.6, 6.5, 270), F('bedDouble', 33, 4), F('wardrobe', 33, 16.6, 180),
      F('toilet', 45, 1.6), F('shower', 47.8, 6.3),
      F('tvUnit', 12, 19.2), F('sofa3', 12, 30, 180), F('sofa1', 3, 25, 90), F('sofa1', 21, 25, 270), F('coffeeTable', 12, 25.5), F('prayerMat', 2.5, 36),
      F('counter', 31, 19.4, 0, 12, 2), F('stove', 28, 19.4), F('kitchenSink', 33.5, 19.4), F('fridge', 36.2, 30.2),
      F('washer', 47, 20.6), F('charpai', 44, 33, 90), F('dining6', 31, 38),
      F('sofa3', 11, 42.2), F('sofa3', 11, 55.8, 180), F('sofa1', 2.3, 49, 90), F('coffeeTable', 11, 49), F('plant', 20, 42.3),
      F('stairsUp', 24.5, 51, 0, 4, 13.4), F('bedDouble', 43, 48.5), F('toilet', 40, 64.5, 180),
      F('car', 6.5, 69), F('car', 17.5, 69), F('tree', 32, 76), F('tree', 43, 82), F('plant', 6, 85), F('plant', 18, 85),
      F('gate', 12, 90, 0, 20, 1),
    ],
  ]]);
}

/* ---------- 2-bed apartment ---------- */
function apartment() {
  return plan('2 Bed apartment', 32, 35, [[
    'Apartment', [
      R(0, 0, 13, 13, 'Bedroom 1', 'bedroom'), R(13, 0, 7, 7, 'Bath', 'bath'), R(13, 7, 7, 6, 'Bath', 'bath'),
      R(20, 0, 12, 13, 'Bedroom 2', 'bedroom'), R(0, 13, 18, 16, 'Lounge', 'lounge'), R(18, 13, 14, 9, 'Kitchen', 'kitchen'),
      R(18, 22, 14, 9, 'Dining', 'dining'), R(0, 29, 18, 6, 'Balcony', 'terrace'), R(18, 31, 14, 4, 'Entry', 'passage'),
      D(9, 13, 0), D(13, 3.5, 90, 2.5), D(20, 10, 270, 2.5), D(24, 13, 0), D(18, 26, 90, 4), D(9, 29, 180, 5), D(25, 35, 0, 3.5),
      W(6.5, 0, 0), W(26, 0, 0), W(0, 21, 90, 5), W(32, 17, 90, 3), W(32, 26, 90),
      F('bedDouble', 6.5, 3.8), F('wardrobe', 1.4, 8.5, 90), F('toilet', 16.5, 1.6), F('toilet', 16.5, 11.4, 180),
      F('bedDouble', 26, 3.8), F('desk', 29.5, 10.5, 270), F('tvUnit', 9, 14.2), F('sofa3', 9, 26.5, 180), F('coffeeTable', 9, 21.5),
      F('counter', 25, 14.4, 0, 12, 2), F('stove', 22, 14.4), F('kitchenSink', 27.5, 14.4), F('fridge', 30.5, 20.3),
      F('dining6', 25, 26.5), F('plant', 2, 32), F('plant', 16, 32),
    ],
  ]]);
}

/* ---------- Shop + office (20 × 50) ---------- */
function shopOffice() {
  return plan('Shop with office', 20, 50, [[
    'Ground floor', [
      R(0, 0, 20, 10, 'Back store', 'store'), R(0, 10, 12, 15, 'Office', 'office'), R(12, 10, 8, 10, 'Pantry', 'kitchen'),
      R(12, 20, 8, 5, 'Washroom', 'bath'), R(0, 25, 20, 25, 'Shop floor', 'shop'),
      D(6, 10, 180), D(12, 15, 90, 2.5), D(16, 25, 0, 2.5), D(6, 25, 0), D(10, 50, 0, 8),
      W(0, 17, 90), W(20, 35, 90, 5),
      F('bookshelf', 6, 1.2), F('bookshelf', 14, 1.2), F('desk', 6, 14.5, 180), F('sofa1', 2.4, 21.4, 90), F('sofa1', 9.6, 21.4, 270),
      F('counter', 16, 11.4, 0, 7.4, 2), F('fridge', 18.4, 18.4), F('toilet', 18.6, 22.5, 270), F('basin', 13.2, 22.5, 90),
      F('counter', 10, 30, 0, 14, 2), F('bookshelf', 1, 40, 90, 8, 1.2), F('bookshelf', 19, 40, 270, 8, 1.2), F('plant', 3, 47.5), F('plant', 17, 47.5),
    ],
  ]]);
}

/* ---------- Blank plots ---------- */
export const TEMPLATES = [
  { id: 'm3', name: '3 Marla house', desc: '20 × 34 ft · 2 bed · single storey', build: marla3 },
  { id: 'm5', name: '5 Marla double storey', desc: '25 × 45 ft · 5 bed · 2 floors', build: marla5 },
  { id: 'm10', name: '10 Marla house', desc: '35 × 65 ft · 3 bed · drawing room · 2 cars', build: marla10 },
  { id: 'k1', name: '1 Kanal house', desc: '50 × 90 ft · 3 bed · servant quarter', build: kanal1 },
  { id: 'apt', name: '2 Bed apartment', desc: '32 × 35 ft · flat with balcony', build: apartment },
  { id: 'shop', name: 'Shop with office', desc: '20 × 50 ft · commercial', build: shopOffice },
];
