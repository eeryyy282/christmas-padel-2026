export interface OfficialSponsor {
  readonly id: number;
  readonly name: string;
  readonly logoSrc: string;
}

export const OFFICIAL_SPONSORS: readonly OfficialSponsor[] = [
  { id: 1, name: 'Fresh Baked x Su-Ka', logoSrc: '/images/sponsors/1.webp' },
  { id: 2, name: 'Lain Hati', logoSrc: '/images/sponsors/2.webp' },
  { id: 3, name: 'BYD BIPO', logoSrc: '/images/sponsors/3.webp' },
  { id: 4, name: 'Kopi Jambi', logoSrc: '/images/sponsors/4.webp' },
  { id: 5, name: 'Chery', logoSrc: '/images/sponsors/5.webp' },
  { id: 6, name: 'MO', logoSrc: '/images/sponsors/6.webp' },
  { id: 7, name: 'Kopitiam Kabeh', logoSrc: '/images/sponsors/7.webp' },
  { id: 8, name: 'Sweets by Woon', logoSrc: '/images/sponsors/8.webp' },
  { id: 9, name: 'PT. Lintas Timur Mandiri', logoSrc: '/images/sponsors/9.webp' },
  { id: 10, name: 'Basic Padel Academy', logoSrc: '/images/sponsors/10.webp' },
  { id: 11, name: 'Zenith Padel By Angga', logoSrc: '/images/sponsors/11.webp' },
  { id: 12, name: "Juna's Bakehouse", logoSrc: '/images/sponsors/12.webp' },
  { id: 13, name: 'San Vin', logoSrc: '/images/sponsors/13.webp' },
  { id: 14, name: 'Brewster', logoSrc: '/images/sponsors/14.webp' },
  { id: 15, name: 'Amadeus', logoSrc: '/images/sponsors/15.webp' },
  { id: 16, name: 'Vractal Interior', logoSrc: '/images/sponsors/16.webp' },
  { id: 17, name: 'Odua Weston Jambi', logoSrc: '/images/sponsors/17.webp' },
  { id: 18, name: 'Jamtos', logoSrc: '/images/sponsors/18.webp' },
  { id: 19, name: 'Padel Reserve', logoSrc: '/images/sponsors/19.webp' },
  { id: 20, name: 'Gofone', logoSrc: '/images/sponsors/20.webp' },
  { id: 21, name: 'Korean Softlens', logoSrc: '/images/sponsors/21.webp' },
] as const;
