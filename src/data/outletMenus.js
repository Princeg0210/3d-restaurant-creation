/**
 * Menus for the three outlets on the road. These are close approximations of
 * each chain's usual board and Indian pricing, written for a demo - not scraped
 * live menus. Brand names and marks belong to their owners.
 */
export const OUTLETS = [
  {
    id: 'mcdonalds',
    name: "McDonald's",
    tagline: 'Golden arches · burgers, fries and coffee',
    accent: '#c8102e',
    accent2: '#ffc72c',
    wall: '#f2efe6',
    floor: '#dcd6c8',
    counter: '#8a8f93',
    menu: [
      { id: 'mcaloo', title: 'McAloo Tikki', note: 'potato patty, peas, tomato', price: 65, veg: true },
      { id: 'mahara', title: 'Maharaja Mac', note: 'chicken, cheese, jalapeno', price: 219, veg: false },
      { id: 'mcpuff', title: 'Veg Pizza McPuff', note: 'puff pastry, cheese', price: 65, veg: true },
      { id: 'fries', title: 'French Fries (large)', note: 'salted, crisp', price: 119, veg: true },
      { id: 'mcnug', title: 'McNuggets (6 pc)', note: 'with two dips', price: 199, veg: false },
      { id: 'coke', title: 'Coca-Cola (medium)', note: 'chilled, 400 ml', price: 89, veg: true },
      { id: 'mcflurry', title: 'McFlurry Oreo', note: 'soft serve, cookie crumb', price: 139, veg: true },
      { id: 'mccafe', title: 'McCafé cappuccino', note: 'regular, 200 ml', price: 129, veg: true },
      { id: 'mcspicy', title: 'McSpicy Chicken', note: 'crisp fillet, pepper mayo', price: 189, veg: false },
      { id: 'shake', title: 'Chocolate shake', note: 'thick, cold', price: 149, veg: true },
    ],
  },
  {
    id: 'burgerking',
    name: 'Burger King',
    tagline: 'Flame grilled · whoppers and shakes',
    accent: '#d62300',
    accent2: '#f28b1e',
    wall: '#f6ecdc',
    floor: '#cfc6b6',
    counter: '#7d6a58',
    menu: [
      { id: 'whopper', title: 'Whopper', note: 'flame grilled patty, tomato', price: 209, veg: false },
      { id: 'vegwhopper', title: 'Veg Whopper', note: 'grilled veg patty', price: 179, veg: true },
      { id: 'chickennug', title: 'Chicken Nuggets (8 pc)', note: 'with dip', price: 189, veg: false },
      { id: 'bkfries', title: 'Classic Fries (large)', note: 'salted', price: 119, veg: true },
      { id: 'cheeseburger', title: 'Cheese Burger', note: 'cheese slice, pickles', price: 99, veg: false },
      { id: 'vegcheese', title: 'Veg Cheese Burger', note: 'cheese, onion, ketchup', price: 89, veg: true },
      { id: 'chickenfries', title: 'Chicken Fries', note: 'crisp strips', price: 179, veg: false },
      { id: 'bkshake', title: 'Chocolate Shake', note: 'thick, 300 ml', price: 159, veg: true },
      { id: 'pepsi', title: 'Pepsi (medium)', note: 'chilled', price: 89, veg: true },
      { id: 'bksundae', title: 'Hot Fudge Sundae', note: 'vanilla, fudge', price: 129, veg: true },
    ],
  },
  {
    id: 'dominos',
    name: "Domino's",
    tagline: 'Hand tossed · 30 minute pizza',
    accent: '#0b6bb2',
    accent2: '#e31837',
    wall: '#eef1f4',
    floor: '#cfd4d8',
    counter: '#5d6b74',
    menu: [
      { id: 'margherita', title: 'Margherita (medium)', note: 'cheese, tomato, herbs', price: 239, veg: true },
      { id: 'farmhouse', title: 'Farmhouse (medium)', note: 'onion, capsicum, mushroom', price: 349, veg: true },
      { id: 'peppypaneer', title: 'Peppy Paneer (medium)', note: 'paneer, capsicum, red paprika', price: 359, veg: true },
      { id: 'chickendominator', title: 'Chicken Dominator', note: 'loaded, peri peri', price: 449, veg: false },
      { id: 'pepperbarbecue', title: 'Pepper Barbecue Chicken', note: 'barbecue, onion', price: 389, veg: false },
      { id: 'garlicbread', title: 'Garlic Breadsticks', note: 'with dip', price: 129, veg: true },
      { id: 'pastapasta', title: 'Pasta Italiano', note: 'creamy, herb', price: 189, veg: true },
      { id: 'chickennug2', title: 'Chicken Parcel', note: 'spiced, baked', price: 219, veg: false },
      { id: 'chocochunk', title: 'Choco Mousse Cake', note: 'slice', price: 139, veg: true },
      { id: 'dominocoke', title: 'Coca-Cola (475 ml)', note: 'chilled', price: 85, veg: true },
    ],
  },
];

export const outletById = (id) => OUTLETS.find((o) => o.id === id) || null;

/** The outlet menu in the same section shape the restaurant menu uses. */
export const outletSections = (outlet) => [
  {
    id: outlet.id,
    title: 'Menu',
    note: outlet.tagline,
    items: outlet.menu.map((m) => ({ name: m.title, desc: m.note, price: m.price, veg: m.veg })),
  },
];

/** Order totals for an outlet order: same shape as the restaurant cart. */
export const outletTax = (subtotal, rate = 0.05) => Math.round(subtotal * rate);
