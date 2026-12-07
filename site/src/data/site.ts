// Shared by every page: contact details and the dial's menu.
export const PHONE = '+91 88016 07288';
export const WA = 'https://wa.me/918801607288';
export const wa = (msg: string) => `${WA}?text=${encodeURIComponent(msg)}`;
export const EMAIL = 'rtproductions97@gmail.com';
export const IG = 'https://www.instagram.com/rtproductions_official/';
export const ADDRESS = 'B/36, Plot No. 25, Vittal Rao Nagar, Madhapur, Hyderabad 500081';
export const MAP = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('RT Productions, ' + ADDRESS)}`;
export const TALK = "Hi RT Productions, I'd like to talk about my brand.";

export const MENU = [
  { n: '01', name: 'Home', href: '/' },
  { n: '02', name: 'Studio', href: '/studio' },
  { n: '03', name: 'Founder', href: '/founder' },
  { n: '04', name: 'Process', href: '/process' },
  { n: '05', name: 'Services', href: '/services' },
  { n: '06', name: 'Contact', href: '/contact' },
];

// The spiral's cards: each client's own logo, nothing else (user, 2026-12-07); dark: the logo reads best on a black card.
// Details per client (what RT did, year) come later from the user.
export const reels = [
  { client: 'ANUTEX', logo: '/clients/anutex.webp', dark: false },
  { client: 'Daily Rituals', logo: '/clients/daily-rituals.webp', dark: false },
  { client: 'MNK Constructions', logo: '/clients/mnk.webp', dark: true },
  { client: 'The Grandeur Fort', logo: '/clients/grandeur-fort.webp', dark: true },
  { client: 'Anvaya Icon City', logo: '/clients/anvaya.webp', dark: false },
];

export const steps = [
  { n: '01', name: 'Think', text: 'Research, strategy and the idea behind every reel.' },
  { n: '02', name: 'Shoot', text: 'Production on set and on location, with our own crew.' },
  { n: '03', name: 'Post', text: 'Edit, motion, sound and design.' },
  { n: '04', name: 'Grow', text: 'Publishing, ads, and reading what the numbers say.' },
];

export const services = [
  { name: 'Brand building', what: 'Positioning, voice and a look people remember.' },
  { name: 'Content strategy', what: 'What to post, when, and why it should work.' },
  { name: 'Social media marketing', what: 'Instagram growth, ads and community.' },
  { name: 'Video production', what: 'Reels, shoots and campaign films, in-house.' },
  { name: 'Creative campaigns', what: 'Ideas built to be talked about.' },
];
// one AI-generated stand-in photo per service (Recraft, Dec 2026); swap for real RT shoots when they're ready
export const servicePhoto = (name: string) => `/services/${name.toLowerCase().replace(/ /g, '-')}.webp`;
