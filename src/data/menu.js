/**
 * The Terrace - menu. Prices in INR, the way the restaurant prints them:
 * small plates, tandoor, mains, rice and breads, desserts, bar.
 * `veg` drives the little green/red square on the menu card.
 */
export const MENU = [
  {
    id: 'small',
    title: 'Small plates',
    note: 'To start, with the sunset',
    items: [
      { name: 'Rava fried prawns', desc: 'semolina crust, curry leaf, lime', price: 720, veg: false },
      { name: 'Kokum cured fish', desc: 'kokum, coconut, green chilli', price: 680, veg: false },
      { name: 'Burnt garlic mushrooms', desc: 'butter, thyme, sourdough toast', price: 520, veg: true },
      { name: 'Goan chorizo pao', desc: 'spiced sausage, warm pao, onion', price: 590, veg: false },
      { name: 'Beetroot and chèvre salad', desc: 'walnut, honey, rocket', price: 480, veg: true },
    ],
  },
  {
    id: 'tandoor',
    title: 'From the tandoor',
    note: 'Charcoal, served with mint chutney',
    items: [
      { name: 'Murgh malai tikka', desc: 'cream, cardamom, green chilli', price: 760, veg: false },
      { name: 'Paneer tikka kalimirch', desc: 'black pepper, hung curd', price: 690, veg: true },
      { name: 'Prawn koliwada', desc: 'semolina, ajwain, lime', price: 820, veg: false },
      { name: 'Tandoori cauliflower', desc: 'yoghurt, kasundi, coriander', price: 610, veg: true },
    ],
  },
  {
    id: 'mains',
    title: 'Mains',
    note: 'From the kitchen, all day',
    items: [
      { name: 'Coastal fish curry', desc: 'coconut, kokum, steamed rice', price: 1180, veg: false },
      { name: 'Prawn balchão', desc: 'vinegar, chilli, pao', price: 1240, veg: false },
      { name: 'Butter chicken', desc: 'tomato, cashew, fenugreek', price: 980, veg: false },
      { name: 'Dal makhani', desc: 'slow cooked overnight, cream', price: 720, veg: true },
      { name: 'Wild mushroom risotto', desc: 'parmesan, truffle oil', price: 890, veg: true },
      { name: 'Grilled pomfret', desc: 'whole fish, lemon butter, greens', price: 1420, veg: false },
    ],
  },
  {
    id: 'rice',
    title: 'Rice and breads',
    note: 'To share',
    items: [
      { name: 'Steamed rice', desc: 'jeera or plain', price: 280, veg: true },
      { name: 'Prawn pulao', desc: 'basmati, saffron, fried onion', price: 780, veg: false },
      { name: 'Butter naan', desc: 'tandoor, white butter', price: 120, veg: true },
      { name: 'Laccha paratha', desc: 'layered, whole wheat', price: 140, veg: true },
    ],
  },
  {
    id: 'desserts',
    title: 'Desserts',
    note: 'From the pastry section',
    items: [
      { name: 'Bebinca', desc: 'Goan layer cake, nutmeg ice cream', price: 420, veg: true },
      { name: 'Dark chocolate fondant', desc: 'sea salt, vanilla', price: 450, veg: true },
      { name: 'Tender coconut payasam', desc: 'jaggery, cardamom', price: 390, veg: true },
    ],
  },
  {
    id: 'bar',
    title: 'Bar',
    note: 'Cocktails, beer, wine by the glass',
    items: [
      { name: 'Terrace sunset', desc: 'gin, kokum, lime, soda', price: 640, veg: true },
      { name: 'Feni sour', desc: 'cashew feni, lime, bitters', price: 590, veg: true },
      { name: 'Old fashioned', desc: 'bourbon, jaggery, orange', price: 720, veg: true },
      { name: 'Kingfisher pint', desc: 'draught lager', price: 380, veg: true },
      { name: 'Sula sauvignon blanc', desc: 'by the glass, 150 ml', price: 690, veg: true },
    ],
  },
];

export const inrMenu = (n) => '₹' + n.toLocaleString('en-IN');

/** A short card version for the menu stand on each table. */
export const MENU_CARD = {
  title: 'The Terrace',
  lines: [
    ['Rava fried prawns', 720],
    ['Coastal fish curry', 1180],
    ['Butter chicken', 980],
    ['Terrace sunset', 640],
  ],
};
