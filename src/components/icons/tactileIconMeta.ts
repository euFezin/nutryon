export type TactileIconName =
  | 'daily-summary'
  | 'scores'
  | 'nutrition-goals'
  | 'settings'
  | 'backup'
  | 'advanced-options'
  | 'logout';

export function getTactileIconSrc(name: TactileIconName): string {
  return `/assets/icons/${name}.png`;
}
