import { useColorScheme } from 'react-native';

/**
 * Stillwane design tokens: aged paper, dark brown ink, real film photos.
 * `colors` is for things printed on paper (cards, sheets) and never changes.
 * `useGround()` is for text and lines that sit straight on the page, which
 * goes dark brown when the phone is in dark mode.
 */
export const colors = {
  card: '#F7EEDA', // paper
  ink: '#2B1A10',
  sub: '#664D39',
  line: '#CDB98F', // thin rules between settings
  edge: '#8D7459', // outlines of buttons and boxes
  trackOff: '#8D7A62',
  knobOff: '#FFFDF6',
  amber: '#F4BD4F', // "on"
  onInk: '#F7EEDA',
};

const light = { dark: false, bg: '#E8DBC0', ink: '#2B1A10', sub: '#664D39', line: '#C4B18E', edge: '#8D7459' };
const dark = { dark: true, bg: '#1C130D', ink: '#F3E6CC', sub: '#BFA88A', line: '#46342A', edge: '#8D7459' };

export const useGround = () => (useColorScheme() === 'dark' ? dark : light);

export const fonts = {
  display: 'IMFellDWPica_400Regular', // headings
  typed: 'CourierPrime_400Regular', // counts and other values
  typedBold: 'CourierPrime_700Bold',
  regular: 'HostGrotesk_400Regular',
  medium: 'HostGrotesk_500Medium',
  semibold: 'HostGrotesk_600SemiBold',
};

/** Paper has small corners. */
export const radius = 3;

export const photos = {
  sunset: { source: require('../../assets/photos/phone-lm3.webp'), ratio: 1000 / 1186 },
  grain: require('../../assets/photos/grain.webp'),
};

/** Rough minutes of scrolling each block saves. A deliberate, modest guess. */
export const MINUTES_PER_BLOCK = 1.5;
